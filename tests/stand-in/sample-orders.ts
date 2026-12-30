import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { FILL } from '../../app/domain/crop';
import { rupees } from '../../app/domain/money';
import { readJpegSize } from '../../app/domain/photo-file';
import type { CheckoutRequest, CheckoutResult } from '../../app/orders/order';
import type { Claims, Database } from './database';

/** Made-up orders for looking at the portal, through the shop's own order page. Nobody in them is real. */
const PHOTO_FILES = ['dog', 'graduation', 'sunset', 'shore'];
const photos = PHOTO_FILES.map((name) => {
  const file = readFileSync(`tests/stand-in/photos/${name}.jpg`);
  const { width, height } = readJpegSize(file)!;
  return { file, facts: { photo: name, bytes: file.length, width, height } };
});

type Order = Pick<CheckoutRequest, 'items' | 'firstName' | 'handover' | 'shownTotal'> & Partial<CheckoutRequest>;
const pitLane = { id: 'a', kind: 'wall' as const, wall: 'pit-lane', gap: 4000 as const, designs: ['dhanush', 'smoke', 'kratos'] };
const poster = (design: string, size: 'a3' | 'a4' | 'a6', quantity = 1) => ({ id: design, kind: 'poster' as const, design, size, quantity });
const card = (photo: string, caption: string, copies: number) => ({ photo, crop: { ...FILL, zoom: 130 }, caption, copies });
const shot = (photo: string) => ({ photo, crop: FILL });

interface Sample {
  order: Order;
  /** Hours since it was saved. */
  age: number;
  /** What the owner did with it since. */
  stage?: string;
  paid?: true;
  printed?: true;
}
const SAMPLES: Sample[] = [
  { age: 0.4, order: { items: [pitLane], firstName: 'Kavya', handover: 'delivery', shownTotal: rupees(298) } },
  { age: 5, stage: 'received', order: { items: [{ id: 'r', kind: 'request', format: 'A3 poster', style: 'Retro', text: 'Amma & Appa, 25 years', colours: 'Warm, no blue', notes: 'For their anniversary on 20 January', photos: ['shore'] }], firstName: 'Priya', handover: 'pickup', shownTotal: 0 } },
  { age: 7, stage: 'quoted', order: { items: [poster('discipline', 'a4', 2), poster('smoke', 'a3')], firstName: 'Arun', handover: 'delivery', shownTotal: rupees(306) } },
  {
    age: 26, paid: true,
    order: {
      items: [pitLane, { id: 'b', kind: 'cards', cards: [card('dog', 'Bruno', 4), card('graduation', 'Batch of 2026', 4), card('sunset', '', 4)] }],
      firstName: 'Meena', handover: 'delivery', shownTotal: rupees(249 + 180),
    },
  },
  {
    age: 30, paid: true,
    order: {
      items: [{ id: 's', kind: 'strip', shots: ['dog', 'sunset', 'shore', 'graduation'].map(shot), caption: 'Goa', quantity: 3 }, poster('photo-c1', 'a4'), poster('kratos', 'a6', 6)],
      cuts: [{ id: 'c1', wide: false, photo: 'graduation', crop: FILL }], firstName: 'Farhan', handover: 'pickup', shownTotal: rupees(99 + 79 + 120),
    },
  },
  { age: 50, paid: true, order: { items: [{ ...pitLane, id: 'c' }, { id: 'd', kind: 'addOn', cards: ['dog', 'dog', 'sunset', 'shore'].map((name) => ({ ...card(name, '', 1), copies: 1 as const })) }], photosLater: true, firstName: 'Divya', handover: 'delivery', shownTotal: rupees(347) } },
  { age: 74, paid: true, printed: true, order: { items: [poster('smoke', 'a3', 2), poster('kratos', 'a4', 2)], firstName: 'Vignesh', handover: 'delivery', shownTotal: rupees(356) } },
];

export async function addSampleOrders(site: string, { db, call }: Database, owner: Claims): Promise<number> {
  const post = async (path: string, body: object) => {
    const answer = await fetch(site + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    return (await answer.json()) as CheckoutResult;
  };
  const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);
  for (const { order, age, stage, paid, printed } of SAMPLES) {
    const request: CheckoutRequest = {
      checkout: randomUUID(), replaces: null, cuts: [], photosLater: false, mayPrint: true, robotToken: 'XXXX.DUMMY.TOKEN.XXXX',
      ...(order.handover === 'delivery' ? { address: '12 Sample Street, George Town', town: 'Chennai', pin: '600001' } : { address: '', town: '', pin: '' }), photos: order.photosLater ? [] : photos.map(({ facts }) => facts), ...order,
    };
    let result = await post('/api/orders', request);
    if (result.status === 'upload') {
      for (const { photo, url } of result.uploads) {
        await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: photos.find(({ facts }) => facts.photo === photo)!.file });
      }
      result = await post('/api/orders/finish', { checkout: request.checkout });
    }
    if (result.status !== 'ready') throw new Error(`The sample order of ${order.firstName} was not saved: ${JSON.stringify(result)}`);
    const { rows: [saved] } = await db.query<{ id: string; total: number }>(
      `update public.orders set created_at = now() - make_interval(mins => $2) where reference = $1 returning id, total`, [result.order.reference, Math.round(age * 60)],
    );
    const act = (name: string, args: Record<string, unknown>) => call('authenticated', name, { p_order: saved!.id, ...args }, owner);
    if (stage) await act('move_order', { p_from: 'awaiting_message', p_to: stage });
    if (paid) await act('record_payment', { p_id: randomUUID(), p_kind: 'payment', p_amount: saved!.total, p_method: 'upi', p_received_on: today, p_note: '' });
    if (printed) await call('authenticated', 'save_print_run', { p_run: randomUUID(), p_orders: [saved!.id], p_sheets: JSON.stringify([{ template: 'a3', pieces: [] }, { template: 'a3', pieces: [] }, { template: 'a4', pieces: [] }]) }, owner);
  }
  return SAMPLES.length;
}
