import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { liveShopData } from '~/data/live';
import { publicPages } from '~/data/public-pages';
import { rupees } from '~/domain/money';
import { ORDER_STAGES, stageProblem, type OrderState } from '~/domain/order-stage';
import { bundleSchema } from '~/data/bundles';
import { runDailyJob, saveBackup } from '~/owner/daily.server';
import type { Claims } from '../stand-in/database';
import { catalogue, FOUR, openShop, photo, request, withFour, type Shop } from './help';

let shop: Shop;
let owner: Claims;
let second: Claims;
const as = (who: Claims) => (name: string, args: Record<string, unknown> = {}) => shop.database.call('authenticated', name, args, who);
const portal = (name: string, args: Record<string, unknown> = {}) => as(owner)(name, args);
const today = new Date(Date.now() + 5.5 * 3_600_000).toISOString().slice(0, 10);

beforeAll(async () => {
  shop = await openShop();
  await shop.supabase.asServer('add_catalogue', { p_catalogue: catalogue });
  owner = await shop.addLogin('owner@example.com', true);
  second = await shop.addLogin('second@example.com', true);
}, 60_000);
afterAll(() => shop.standIn.close());

beforeEach(async () => {
  await shop.database.db.exec(`
    truncate public.orders, public.checkout_sessions, public.assets, public.pin_codes, public.print_sheets, public.job_runs, storage.objects cascade;
    insert into public.pin_codes values ('600001', 'Tamil Nadu');
    update public.settings set whatsapp_number = '919876543210';
  `);
  shop.standIn.files.clear();
});

interface Item { id: string; kind: string; photos: { id: string; file: { id: string } | null; deleted: boolean }[]; proofs: { id: string; version: number; approvedAt: string | null }[] }
interface Order {
  address: string | null;
  id: string; stage: string; payment: string; total: number; quote: number | null; closedAt: string | null; photoMissing: boolean; proofOpen: boolean; quoteMissing: boolean;
  items: Item[]; events: { who: string; event: string; details: Record<string, unknown> | null }[]; payments: { id: string; voided: boolean }[];
}
const read = async (reference: string) => (await portal('read_order', { p_reference: reference })) as Order;
const pay = (order: string, amount: number, kind = 'payment', id = randomUUID()) =>
  portal('record_payment', { p_id: id, p_order: order, p_kind: kind, p_amount: amount, p_method: 'upi', p_received_on: today, p_note: '' });
const move = (order: string, from: string, to: string, reason?: string) => portal('move_order', { p_order: order, p_from: from, p_to: to, ...(reason && { p_reason: reason }) });
const wish = { id: 'r', kind: 'request' as const, format: 'A3 poster' as const, style: 'Retro' as const, text: 'Amma', colours: '', notes: '', photos: [] };

describe('an order in the portal', () => {
  it('knows the same steps as the page', async () => {
    const order = await read(await shop.order(request()));
    const wrong: string[] = [];
    for (const handover of ['delivery', 'pickup'] as const) {
      for (const payment of ['paid', 'unpaid'] as const) {
        for (const stage of ORDER_STAGES) {
          for (const to of ORDER_STAGES) {
            await shop.rows('update public.orders set stage = $1, payment = $2, handover = $3 where id = $4', [stage, payment, handover, order.id]);
            const state: OrderState = { stage, payment, handover, quoteMissing: false, photoMissing: false, proofOpen: false };
            const answer = await move(order.id, stage, to, 'x');
            if (answer !== stageProblem(state, to)) wrong.push(`${handover} ${payment}: ${stage} to ${to} gave ${String(answer)}`);
          }
        }
      }
    }
    expect(wrong).toEqual([]);
  }, 30_000);

  it('goes through its stages once, with the name of who moved it', async () => {
    const reference = await shop.order(request());
    const { id } = await read(reference);
    expect(await move(id, 'awaiting_message', 'received')).toBeNull();
    // The other owner still sees the old stage
    expect(await as(second)('move_order', { p_order: id, p_from: 'awaiting_message', p_to: 'received' })).toBe('changed');
    expect(await as(second)('move_order', { p_order: id, p_from: 'received', p_to: 'confirmed' })).toBeNull();
    expect(await move(id, 'confirmed', 'in_production')).toBe('unpaid');
    expect(await move(id, 'confirmed', 'cancelled')).toBe('reasonMissing');
    expect(await move(id, 'confirmed', 'cancelled', 'Did not answer')).toBeNull();
    const order = await read(reference);
    expect(order).toMatchObject({ stage: 'cancelled', cancelReason: 'Did not answer', closedAt: expect.any(String) });
    expect(order.events.map(({ who, event }) => `${who} ${event}`)).toEqual(['you stage', 'another owner stage', 'you stage', 'customer saved']);
    expect(await move(id, 'cancelled', 'received')).toBeNull();
    expect(await read(reference)).toMatchObject({ stage: 'received', cancelReason: null, closedAt: null });
  });

  it('counts payments and refunds, once each, and confirms a paid order', async () => {
    const reference = await shop.order(request());
    const { id, total } = await read(reference);
    const first = randomUUID();
    expect(await pay(id, 10_000, 'payment', first)).toBeNull();
    expect(await pay(id, 10_000, 'payment', first)).toBeNull();
    expect(await read(reference)).toMatchObject({ payment: 'unpaid', payments: [{ id: first }] });
    expect(await pay(id, total - 10_000)).toBeNull();
    expect(await read(reference)).toMatchObject({ payment: 'paid', stage: 'confirmed' });
    expect(await pay(id, total + 1, 'refund')).toBe('tooMuch');
    expect(await pay(id, 5_000, 'refund')).toBeNull();
    expect((await read(reference)).payment).toBe('paid');
    expect(await portal('void_payment', { p_id: first })).toBeNull();
    expect((await read(reference)).payment).toBe('unpaid');
    expect(await portal('void_payment', { p_id: first })).toBe('gone');
    expect(await portal('record_payment', { p_id: randomUUID(), p_order: id, p_kind: 'payment', p_amount: 1, p_method: 'upi', p_received_on: '2999-01-01' })).toBe('future');
  });

  it('adds up quote, delivery and discount, and asks for the rest after a higher price', async () => {
    const reference = await shop.order(request({ items: [...request().items, wish] }));
    const { id } = await read(reference);
    const price = (quote: number | null, delivery: number | null, discount = 0) =>
      portal('price_order', { p_order: id, p_quote: quote, p_delivery: delivery, p_discount: discount });
    expect(await pay(id, 24_900)).toBeNull();
    // Paid what is known so far, but the design has no price yet
    expect(await read(reference)).toMatchObject({ payment: 'unpaid', quoteMissing: true });
    expect(await price(30_000, 4_900, 1_000)).toBeNull();
    expect(await read(reference)).toMatchObject({ total: 24_900 + 30_000 + 4_900 - 1_000, payment: 'unpaid', quoteMissing: false });
    expect(await price(0, 0, 99_999)).toBe('tooMuch');
    const plain = await read(await shop.order(request()));
    expect(await portal('price_order', { p_order: plain.id, p_quote: 1, p_delivery: 0, p_discount: 0 })).toBe('noRequest');
  });

  it('keeps a custom design out of production until the newest proof is approved', async () => {
    const reference = await shop.order(request({ items: [wish], handover: 'pickup', pin: '', shownTotal: rupees(0) }));
    const { id, items } = await read(reference);
    await portal('price_order', { p_order: id, p_quote: 30_000, p_delivery: 0, p_discount: 0 });
    await pay(id, 30_000);
    const file = { name: 'amma.png', bytes: 10, sha256: 'a'.repeat(64), width: 3508, height: 4961, size: 'a3', copies: 1 };
    const proof = (proofId: string) => portal('add_proof', { p_id: proofId, p_item: items[0]!.id, p_files: JSON.stringify([file]) });
    expect(await move(id, 'confirmed', 'in_production')).toBe('proofOpen');
    const [one, two] = [randomUUID(), randomUUID()];
    await proof(one);
    expect(await portal('approve_proof', { p_proof: one })).toBeNull();
    expect((await read(reference)).proofOpen).toBe(false);
    // A changed design needs a new yes
    await proof(two);
    expect(await portal('approve_proof', { p_proof: one })).toBe('changed');
    expect(await move(id, 'confirmed', 'in_production')).toBe('proofOpen');
    expect(await portal('approve_proof', { p_proof: two })).toBeNull();
    expect(await move(id, 'confirmed', 'in_production')).toBeNull();
    expect((await read(reference)).items[0]!.proofs.map(({ version }) => version)).toEqual([2, 1]);
  });

  it('is blocked while a photo is missing, and takes one from the owner', async () => {
    const reference = await shop.order(request({ items: withFour, photosLater: true, shownTotal: rupees(347) }));
    const { id, total, items } = await read(reference);
    await pay(id, total);
    expect(await read(reference)).toMatchObject({ payment: 'paid', photoMissing: true });
    expect(await move(id, 'confirmed', 'in_production')).toBe('photoMissing');
    expect(await portal('print_queue')).toMatchObject({ orders: [{ reference, photoMissing: true }] });
    for (const place of items.find(({ kind }) => kind === 'addOn')!.photos) {
      const asked = (await portal('expect_photo', { p_place: place.id, p_bytes: 400, p_width: 600, p_height: 800 })) as { id: string; path: string };
      expect(asked.path).toMatch(new RegExp(`^${id}/[0-9a-f-]{36}\\.jpg$`));
      expect(await portal('read_expected_photo', { p_asset: asked.id })).toEqual({ path: asked.path, bytes: 400, width: 600, height: 800 });
      expect(await portal('use_photo', { p_asset: asked.id, p_place: place.id })).toBeNull();
      expect(await portal('use_photo', { p_asset: asked.id, p_place: place.id })).toBe('gone');
    }
    expect(await move(id, 'confirmed', 'in_production')).toBeNull();
  });

  it('is found by reference, name, day and stage, and shows up on the first screen where it belongs', async () => {
    const waiting = await shop.order(request());
    const paid = await shop.order(request({ firstName: 'Meena 100%' }));
    const { id, total } = await read(paid);
    await pay(id, total);
    const find = async (args: Record<string, unknown>) => ((await portal('find_orders', args)) as { orders: { reference: string }[] }).orders.map(({ reference }) => reference);
    expect(await find({})).toEqual([paid, waiting]);
    expect(await find({ p_search: waiting.slice(3).toLowerCase() })).toEqual([waiting]);
    expect(await find({ p_search: 'meena 100%' })).toEqual([paid]);
    expect(await find({ p_search: '%' })).toEqual([]);
    expect(await find({ p_stage: 'confirmed', p_from: today, p_to: today })).toEqual([paid]);
    expect(await find({ p_to: '2020-01-01' })).toEqual([]);
    expect(await portal('today_board')).toMatchObject({
      reply: { count: 1, orders: [{ reference: waiting, pictures: expect.any(Array) }] }, pay: { count: 0, orders: [] },
      print: { count: 1, orders: [{ reference: paid, firstName: 'Meena 100%', pieces: 3 }] }, send: { count: 0 },
    });
  });
});

describe('printing and money', () => {
  it('records a print run once, moves its orders on and counts its cost', async () => {
    const reference = await shop.order(request());
    const { id, total } = await read(reference);
    const sheets = JSON.stringify([{ template: 'a3', pieces: [{ reference, what: 'Smoke', copies: 1 }] }, { template: 'a4', pieces: [] }]);
    const run = randomUUID();
    const print = () => portal('save_print_run', { p_run: run, p_orders: [id], p_sheets: sheets });
    expect(await print()).toBe('changed');
    await pay(id, total);
    expect(await print()).toBeNull();
    expect(await print()).toBeNull();
    expect(await read(reference)).toMatchObject({ stage: 'in_production', printedAt: expect.any(String) });
    expect(await portal('print_queue')).toMatchObject({ orders: [], today: { sheets: 2, cost: 4900 } });
    await portal('note_sending', { p_order: id, p_courier_name: 'ST', p_courier_number: '12', p_courier_cost: 4500, p_packing_cost: 800 });
    await pay(id, 1000, 'refund');
    // Somebody who never paid is no income
    await shop.order(request());
    expect(await portal('money_report')).toEqual([
      { month: today.slice(0, 7), received: total, refunded: 1000, printing: 4900, packing: 800, courier: 4500, orders: 1, sheets: 2 },
    ]);
    expect(await portal('print_again', { p_order: id })).toBeNull();
    expect(await portal('print_queue')).toMatchObject({ orders: [{ reference }] });
  });
});

describe('the shop in the portal', () => {
  const design = (changes: object = {}) => ({
    id: randomUUID(), sku: `PP-T-${randomUUID().slice(0, 6)}`, title: 'Night Market', title_tamil: '', description: 'A market at night', search_words: ['night'],
    collections: ['cars'], picture: `${randomUUID()}.webp`, wide: false, sizes: [{ size: 'a4', price: null, cost: 900 }, { size: 'a6', price: 2500 }], ...changes,
  });
  const save = (one: object) => portal('save_design', { p_design: JSON.stringify(one) });
  const live = () => liveShopData(shop.supabase, 0);

  it('adds a design, publishes it after a look at the cut, and keeps old orders when it goes', async () => {
    const one = design();
    expect(await save(one)).toBeNull();
    expect((await live().products()).some(({ slug }) => slug === 'night-market')).toBe(false);
    expect(await portal('set_design_status', { p_ids: [one.id], p_status: 'published' })).toEqual({ problem: 'cutUnchecked', titles: ['Night Market'] });
    expect(await save({ ...one, cutChecked: true })).toBeNull();
    expect(await portal('set_design_status', { p_ids: [one.id], p_status: 'published' })).toBeNull();
    const [sold] = await live().products();
    expect(sold).toMatchObject({ slug: 'night-market', prices: { a6: 2500 }, imageSmall: expect.stringMatching(/^\/pictures\/[0-9a-f-]{36}\/400\/night-market-poster\.webp$/) });
    expect(sold).not.toHaveProperty('cost');
    expect(await save({ ...design(), sku: one.sku })).toBe('skuTaken');
    expect(await save({ ...one, sizes: [] })).toBe('noSize');

    // Its own price counts, on the server too
    const items = [{ id: 'x', kind: 'poster' as const, design: 'night-market', size: 'a6' as const, quantity: 6 }];
    const reference = await shop.order(request({ items, handover: 'pickup', pin: '', shownTotal: rupees(150) }));
    expect(await portal('set_design_status', { p_ids: [one.id], p_status: 'archived' })).toBeNull();
    expect((await live().products()).some(({ slug }) => slug === 'night-market')).toBe(false);
    expect(await read(reference)).toMatchObject({ items: [{ title: 'Night Market', picture: one.picture }] });
    // The address of a published design stays when its title changes
    await save({ ...one, title: 'Day Market' });
    expect(await portal('read_design', { p_id: one.id })).toMatchObject({ slug: 'night-market', title: 'Day Market' });
    expect(await portal('delete_design', { p_id: one.id })).toBeNull();
  });

  // The first posters came from `npm run fill-database`, which puts them in the shop at once
  it('never calls a poster in the shop a draft, however it got there', async () => {
    const [filled] = await shop.rows<{ id: string; slug: string; sku: string; picture: string }>(
      `select id, slug, sku, picture from public.products p where status = 'published'
         and not exists (select 1 from public.wall_versions where p.slug = any (default_designs)) order by place limit 1`);
    expect(await portal('read_design', { p_id: filled!.id })).toMatchObject({ status: 'published', everPublished: true });
    expect(await portal('delete_design', { p_id: filled!.id })).toBeNull();
    expect(await live().products()).toContainEqual(expect.objectContaining({ slug: filled!.slug }));
    // Bags, walls and search engines know its address
    expect(await save(design({ id: filled!.id, sku: filled!.sku, picture: filled!.picture, title: 'Another Name' }))).toBeNull();
    expect(await portal('read_design', { p_id: filled!.id })).toMatchObject({ slug: filled!.slug, title: 'Another Name' });
    expect(await shop.rows(`select slug from public.products where status = 'published' and published_at is null`)).toEqual([]);
  });

  it('does not take down what hangs on a published wall', async () => {
    const [smoke] = await shop.rows<{ id: string; sku: string }>(`select id, sku from public.products where slug = 'smoke'`);
    expect(await portal('set_design_status', { p_ids: [smoke!.id], p_status: 'archived' })).toMatchObject({ problem: 'onWall', titles: [expect.stringMatching(/^Smoke \(/)] });
    expect(await save(design({ id: smoke!.id, sku: smoke!.sku }))).toBe('onWall');
  });

  it('publishes a wall as a new version and keeps the older one', async () => {
    const id = randomUUID();
    const draft = { name: 'Night Shift', rows: [['a4', 'a3', 'a4']], defaultGap: 4000, setSaving: 500, defaultDesigns: ['dhanush', 'smoke', 'kratos'], theme: null, pack: false };
    const saveWall = (code: string, changes: object = {}) => portal('save_wall', { p_id: id, p_code: code, p_draft: JSON.stringify({ ...draft, ...changes }) });
    expect(await saveWall('PITLANE')).toBe('codeTaken');
    expect(await saveWall('NIGHT3')).toBeNull();
    expect((await live().walls()).some(({ code }) => code === 'NIGHT3')).toBe(false);
    expect(await portal('publish_wall', { p_id: id })).toBeNull();
    expect((await live().walls())[0]).toMatchObject({ slug: 'night-shift', code: 'NIGHT3', name: 'Night Shift' });
    expect((await live().walls())[0]).not.toHaveProperty('version');

    expect(await saveWall('OTHER')).toBe('codeFixed');
    await saveWall('NIGHT3', { rows: [['a3', 'a3']], defaultDesigns: ['smoke', 'nothing'] });
    expect(await portal('publish_wall', { p_id: id })).toMatchObject({ problem: 'notSold', titles: ['nothing'] });
    await saveWall('NIGHT3', { rows: [['a4', 'a4']], defaultDesigns: ['dhanush', 'kratos'] });
    expect(await portal('publish_wall', { p_id: id })).toBeNull();
    expect((await live().walls())[0]).toMatchObject({ version: 2, defaultDesigns: ['dhanush', 'kratos'] });
    expect(await live().olderWalls()).toMatchObject([{ slug: 'night-shift', defaultDesigns: ['dhanush', 'smoke', 'kratos'] }]);

    // A bag from the day of the first version still gets that wall, at its price
    const item = { id: 'w', kind: 'wall' as const, wall: 'night-shift', gap: 4000 as const, designs: ['dhanush', 'smoke', 'kratos'] };
    const reference = await shop.order(request({ items: [item], handover: 'pickup', pin: '', shownTotal: rupees(99 + 79 * 2 - 5) }));
    expect(await read(reference)).toMatchObject({ walls: [{ name: 'Night Shift', saving: 500 }] });

    await portal('archive_wall', { p_id: id });
    expect(await live().olderWalls()).toEqual([]);
    expect(await portal('publish_wall', { p_id: id })).toBeNull();
    expect((await live().walls())[0]).toMatchObject({ slug: 'night-shift', version: 2 });
    await portal('archive_wall', { p_id: id });
  });

  it('changes only the settings it is given, and knows whether the shop needs a build', async () => {
    const before = (await portal('all_settings')) as { rules: Record<string, unknown>; shopChangedAt: string };
    await portal('save_settings', { p_settings: JSON.stringify({ sheetMargin: 500, templates: [{ slug: 'a3Short', on: true }] }) });
    expect(await portal('all_settings')).toMatchObject({ shopChangedAt: before.shopChangedAt, sheetMargin: 500 });
    await portal('save_settings', { p_settings: JSON.stringify({ rules: { card: 1600 }, policies: { privacy: 'We keep little.' } }) });
    const after = (await portal('all_settings')) as typeof before;
    expect(after).toMatchObject({ rules: { ...before.rules, card: 1600 }, policies: { privacy: 'We keep little.' }, whatsappNumber: '919876543210' });
    expect(after.shopChangedAt > before.shopChangedAt).toBe(true);
    await portal('save_settings', { p_settings: JSON.stringify({ rules: { card: 1500 }, sheetMargin: 400, templates: [{ slug: 'a3Short', on: false }] }) });
  });

  it('gives the help pages the texts of the owner, and says which ones are missing', async () => {
    const missing = async () => ((await shop.supabase.asServer('setup_state')) as { textsMissing: string[] }).textsMissing.sort();
    expect(await missing()).toEqual(['grievance', 'returns', 'seller', 'shipping']);
    await portal('save_settings', { p_settings: JSON.stringify({ policies: { returns: 'We print it again.', seller: '', privacy: 'We keep little.' } }) });
    expect(await missing()).toEqual(['grievance', 'seller', 'shipping']);
    expect(await live().policies()).toEqual({ returns: 'We print it again.', seller: '', privacy: 'We keep little.' });
  });

  it('forgets the print file that a new picture replaced', async () => {
    const file = (madeFor: string, name: string) => ({ madeFor, name, bytes: 5, sha256: 'c'.repeat(64), width: 3508, height: 4961 });
    const one = design();
    const files = async () => ((await portal('read_design', { p_id: one.id })) as { files: { name: string }[] }).files.map(({ name }) => name);
    await save({ ...one, files: [file('a3', 'old.png')] });
    expect(await files()).toEqual(['old.png']);
    await save({ ...one, title: 'Without a word about files' });
    expect(await files()).toEqual(['old.png']);
    await save({ ...one, files: [file('a4', 'new.png')] });
    expect(await files()).toEqual(['new.png']);
    expect(await portal('delete_design', { p_id: one.id })).toBe(one.picture);
  });

  it('registers print files by the name of the design', async () => {
    const file = { madeFor: 'a3', name: 'smoke.a3.png', bytes: 5, sha256: 'b'.repeat(64), width: 3508, height: 4961 };
    expect(await portal('save_print_files', { p_files: JSON.stringify([{ slug: 'smoke', ...file }, { slug: 'nobody', ...file }]) })).toBe(1);
    const reference = await shop.order(request());
    const { id, total } = await read(reference);
    await pay(id, total);
    expect(await portal('print_queue')).toMatchObject({ files: [{ slug: 'smoke', sha256: file.sha256 }] });
  });
});

describe('what is counted', () => {
  interface Report { totals: Record<string, number>; walls: { name: string; opened: number; added: number }[] }
  const report = async () => (await portal('wall_report')) as Report;
  const seen = (event: string, wall = '') => shop.supabase.asServer('count_event', { p_event: event, p_wall: wall });

  it('adds up by day and wall, and keeps nothing about the visitor', async () => {
    await seen('wallOpened', 'pit-lane');
    await seen('wallOpened', 'pit-lane');
    await seen('wallOpened', 'empty');
    await seen('wallAdded', 'pit-lane');
    await seen('whatsappOpened');
    await seen('wallOpened', 'no-such-wall');
    await expect(seen('nameTyped')).rejects.toThrow();
    await shop.order(request());
    expect(await report()).toEqual({
      totals: { wallOpened: 3, firstEdit: 0, wallAdded: 1, orderSaved: 1, whatsappOpened: 1 },
      walls: [{ name: 'Pit Lane', opened: 2, added: 1 }, { name: 'Empty wall', opened: 1, added: 0 }],
    });
    expect((await shop.rows('select * from public.event_counts order by event, wall')).map((row) => Object.keys(row))).toContainEqual(['day', 'event', 'wall', 'times']);
  });
  it('is not for visitors to cause or to read', async () => {
    for (const role of ['anon', 'authenticated'] as const) {
      await expect(shop.database.call(role, 'count_event', { p_event: 'wallOpened', p_wall: 'pit-lane' }, role === 'anon' ? undefined : owner)).rejects.toThrow('permission denied');
    }
  });
  it('leaves out what is older than the days asked for, and is deleted after 400 days', async () => {
    await shop.rows(`insert into public.event_counts values (current_date - 40, 'wallOpened', 'pit-lane', 50), (current_date - 402, 'wallOpened', 'pit-lane', 70)`);
    expect((await report()).totals.wallOpened).toBe(3);
    await shop.supabase.asServer('tidy_up');
    expect(await shop.rows('select times from public.event_counts where times >= 50')).toEqual([{ times: 50 }]);
  });
});

describe('the daily job', () => {
  const due = async () => ((await shop.supabase.asServer('photos_to_delete')) as string[]).length;
  const age = (table: string, column: string, days: number) => shop.rows(`update public.${table} set ${column} = now() - make_interval(hours => $1)`, [Math.round(days * 24)]);

  it('deletes photos when their time has come, and never those of a confirmed order', async () => {
    const reference = await shop.order(request({ items: withFour, photos: FOUR, shownTotal: rupees(347) }));
    const { id, total } = await read(reference);
    await age('assets', 'created_at', 30);
    expect(await due()).toBe(0);
    await age('orders', 'created_at', 6.9);
    expect(await due()).toBe(0);
    await age('orders', 'created_at', 7.2);
    expect(await due()).toBe(4);
    await pay(id, total);
    expect(await due()).toBe(0);
    await move(id, 'confirmed', 'cancelled', 'No answer');
    expect(await due()).toBe(0);
    await age('orders', 'closed_at', 14.1);
    const paths = (await shop.supabase.asServer('photos_to_delete')) as string[];
    expect(paths).toHaveLength(4);
    // Twice is fine
    for (let time = 0; time < 2; time += 1) await shop.supabase.asServer('note_deleted', { p_paths: paths });
    const order = await read(reference);
    expect(order.events.filter(({ who }) => who === 'daily job')).toEqual([expect.objectContaining({ event: 'photosDeleted', details: { photos: 4 } })]);
    expect(order).toMatchObject({ photoMissing: true, items: expect.arrayContaining([expect.objectContaining({ kind: 'addOn', photos: expect.arrayContaining([expect.objectContaining({ file: null, deleted: true })]) })]) });
  });

  it('deletes addresses at the same times, and nothing else of the order', async () => {
    const reference = await shop.order(request());
    const { id, total } = await read(reference);
    const addressAfter = async () => {
      await shop.supabase.asServer('tidy_up');
      return (await read(reference)).address;
    };
    await age('orders', 'created_at', 6.9);
    expect(await addressAfter()).toBe('12 Sample Street, George Town\nChennai');
    await pay(id, total);
    await age('orders', 'created_at', 60);
    expect(await addressAfter()).not.toBeNull();
    await move(id, 'confirmed', 'cancelled', 'No answer');
    expect(await addressAfter()).not.toBeNull();
    await age('orders', 'closed_at', 14.1);
    expect(await addressAfter()).toBeNull();
    expect(await read(reference)).toMatchObject({ firstName: 'Kavya', pin: '600001', total });

    const silent = await shop.order(request());
    await age('orders', 'created_at', 7.2);
    await shop.supabase.asServer('tidy_up');
    expect((await read(silent)).address).toBeNull();
  });

  it('deletes the photos of an order that was never finished, and files nobody knows', async () => {
    await shop.start(request({ items: withFour, photos: [...FOUR.slice(1), photo('p1')], shownTotal: rupees(347) }));
    await shop.rows(`insert into storage.objects (bucket_id, name, created_at) values ('customer-photos', 'lost.jpg', now() - interval '25 hours'), ('customer-photos', 'new.jpg', now()), ('design-pictures', 'old.webp', now() - interval '9 days')`);
    expect(await shop.supabase.asServer('photos_to_delete')).toEqual(['lost.jpg']);
    await age('assets', 'created_at', 1.1);
    const paths = (await shop.supabase.asServer('photos_to_delete')) as string[];
    expect(paths).toHaveLength(5);
    await shop.supabase.asServer('note_deleted', { p_paths: paths });
    expect(await shop.rows('select id from public.assets')).toEqual([]);
    await age('checkout_sessions', 'updated_at', 1.1);
    await shop.supabase.asServer('tidy_up');
    expect(await shop.rows('select id from public.checkout_sessions')).toEqual([]);
  });

  it('takes drafts from the catalogue, and shows them to owners only', async () => {
    const [design, taken, split] = [randomUUID(), randomUUID(), randomUUID()];
    const words = { description: 'A red sun', searchWords: ['Japan'] };
    const picture = `${randomUUID()}.webp`;
    const drafts = {
      collections: [{ slug: 'japanese-art', name: 'Japanese Art' }],
      designs: [
        { ...words, id: design, slug: 'crimson-sunrise', sku: 'IND-A4-001', title: 'Crimson Sunrise', collections: ['japanese-art'], picture, wide: false, sizes: ['a4', 'a6'] },
        { ...words, id: taken, slug: catalogue.products[0]!.slug, sku: 'IND-A4-002', title: 'Taken', collections: ['japanese-art'], picture, wide: false, sizes: ['a4'] },
      ],
      bundles: [{ ...words, id: split, kind: 'split', slug: 'crimson-sunrise-split-4-a3', sku: 'SPL-A3x4-001', title: 'Crimson Sunrise - 4 Sheet Split Poster (A3)', category: 'Japanese Art', tier: null,
        configuration: '4 sheets (2 x 2)', width: 59400, height: 84000, a3: 4, a4: 0, a6: 0, pictures: [{ picture, alt: 'Crimson Sunrise' }] }],
    };
    const before = await liveShopData(shop.supabase, 0).products();
    // One whose address is taken is left out, and said so
    expect(await shop.supabase.asServer('add_drafts', { p_drafts: drafts })).toEqual({ designs: [design], bundles: [split] });
    expect(await shop.supabase.asServer('add_drafts', { p_drafts: drafts })).toEqual({ designs: [], bundles: [] });
    expect(await portal('read_design', { p_id: design })).toMatchObject({ status: 'draft', everPublished: false, sizes: [{ size: 'a4', price: null, enlarged: false }, { size: 'a6' }] });
    expect(z.array(bundleSchema).parse(await portal('all_bundles'))).toMatchObject([{ id: split, status: 'draft', price: null, width: 59400, sheets: { a3: 4, a4: 0, a6: 0 } }]);
    expect(await liveShopData(shop.supabase, 0).products()).toEqual(before);
    // The page of an empty collection would answer 404, and that stops a build
    expect(await publicPages(liveShopData(shop.supabase, 0))).not.toContain('/collections/japanese-art');
    // The guide came later. It goes to drafts only
    const pictures = [...drafts.bundles[0]!.pictures, { picture, alt: 'Crimson Sunrise, how to place it' }];
    expect(await shop.supabase.asServer('set_bundle_pictures', { p_bundles: [{ id: split, pictures }, { id: taken, pictures }] })).toEqual([split]);
    expect(z.array(bundleSchema).parse(await portal('all_bundles'))[0]!.pictures).toEqual(pictures);
    await shop.rows(`update public.bundles set status = 'archived'`);
    expect(await shop.supabase.asServer('set_bundle_pictures', { p_bundles: [{ id: split, pictures: pictures.slice(0, 1) }] })).toEqual([]);
    await expect(shop.rows(`update public.bundles set status = 'published'`)).rejects.toThrow('check constraint');
    expect(await shop.supabase.asServer('make_backup')).toMatchObject({ tables: { bundles: [{ id: split }] } });
    await shop.rows('delete from public.bundles');
  });

  it('sells a set at its price, from the portal to the printer', async () => {
    const [split, wall] = [randomUUID(), randomUUID()];
    const picture = `${randomUUID()}.webp`;
    const words = { description: 'Boats at night', searchWords: ['boats'], category: 'Travel', configuration: '', width: 42000, height: 59400, pictures: [{ picture, alt: 'Boats' }] };
    await shop.supabase.asServer('add_drafts', { p_drafts: { bundles: [
      { ...words, id: split, kind: 'split', slug: 'boats-split', sku: 'SPL-1', title: 'Boats', tier: null, a3: 0, a4: 2, a6: 0 },
      { ...words, id: wall, kind: 'collection', slug: 'boats-wall', sku: 'COL-1', title: 'Harbour', tier: 'mini', a3: 0, a4: 4, a6: 2 },
    ] } });
    const inShop = () => liveShopData(shop.supabase, 0).sets();
    const publish = (ids: string[], status = 'published') => portal('set_bundle_status', { p_ids: ids, p_status: status });

    // Nothing without a price, and all or none
    expect(await portal('price_bundles', { p_ids: [split], p_price: 14900 })).toBeNull();
    expect(await publish([split, wall])).toBe('noPrice');
    expect(await inShop()).toEqual([]);
    expect(await publish([split])).toBeNull();
    expect(await inShop()).toMatchObject([{ slug: 'boats-split', price: 14900, sheets: { a3: 0, a4: 2, a6: 0 }, pictures: [{ alt: 'Boats', small: expect.stringMatching(/\/400\/boats\.webp$/) }] }]);
    expect(await publicPages(liveShopData(shop.supabase, 0))).toContain('/sets/boats-split');
    expect(await portal('price_bundles', { p_ids: [split], p_price: null })).toBe('inShop');
    // An owner who looks at the shop sees no draft in it
    expect(await portal('shop_bundles')).toHaveLength(1);

    const file = (place: number, size: string) => ({ place, size, title: `Sheet ${place}`, name: `Boats/0${place}.png`, bytes: 10 * place, sha256: String(place).repeat(64), width: 2480, height: 3508 });
    const files = { id: split, files: [file(1, 'a4'), file(2, 'a4')] };
    expect(await shop.supabase.asServer('set_bundle_files', { p_bundles: [{ id: split, files: [file(9, 'a3')] }] })).toEqual([split]);
    expect(await shop.supabase.asServer('set_bundle_files', { p_bundles: [files, { id: randomUUID(), files: [file(1, 'a4')] }] })).toEqual([split]);
    expect(z.array(bundleSchema).parse(await portal('all_bundles')).map(({ sku, printFiles }) => [sku, printFiles])).toEqual([['SPL-1', 2], ['COL-1', 0]]);

    const two = { id: 's', kind: 'set' as const, set: 'boats-split', quantity: 2 };
    expect(await shop.start(request({ items: [two], shownTotal: 1 }))).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(298 + 49) } });
    expect(await shop.start(request({ items: [{ ...two, set: 'boats-wall' }], shownTotal: 1 }))).toMatchObject({ status: 'refused' });
    const reference = await shop.order(request({ items: [two], shownTotal: rupees(298 + 49) }));
    // The order keeps its price and its sheets when the shop changes
    await portal('price_bundles', { p_ids: [split], p_price: 19900 });
    const { id, total, items } = await read(reference);
    expect(items).toMatchObject([{ kind: 'set', sku: 'SPL-1', title: 'Boats', quantity: 2, price: 29800, picture, details: { slug: 'boats-split', a4: 2, width: 42000 } }]);
    expect(await portal('find_orders', { p_search: reference })).toMatchObject({ orders: [{ pieces: 4, pictures: [picture] }] });

    expect(await portal('print_queue')).toMatchObject({ orders: [], setFiles: [] });
    await pay(id, total);
    expect(await portal('print_queue')).toMatchObject({ orders: [{ reference }], files: [], setFiles: [{ sku: 'SPL-1', place: 1, size: 'a4', name: 'Boats/01.png' }, { place: 2 }] });

    // A wrong name is put right everywhere but in the address and in old orders. Words of a picture that do not start with it stay
    await shop.rows(`update public.bundles set pictures = pictures || '[{"picture": "${picture}", "alt": "Boats, wall preview"}, {"picture": "${picture}", "alt": "Old Boats"}]' where id = $1`, [split]);
    expect(await portal('save_bundle_words', { p_id: split, p_title: 'Ships (Night)', p_description: 'Ships at night', p_search_words: ['ships', 'கப்பல்'] })).toBeNull();
    expect(await inShop()).toMatchObject([{ slug: 'boats-split', title: 'Ships (Night)', description: 'Ships at night', price: 19900, pictures: [{ alt: 'Ships (Night)' }, { alt: 'Ships (Night), wall preview' }, { alt: 'Old Boats' }] }]);
    expect((await read(reference)).items).toMatchObject([{ title: 'Boats' }]);
    expect(await portal('save_bundle_words', { p_id: randomUUID(), p_title: 'A', p_description: 'B', p_search_words: [] })).toBe('gone');

    expect(await publish([split], 'archived')).toBeNull();
    expect(await inShop()).toEqual([]);
    expect(await shop.supabase.asServer('make_backup')).toMatchObject({ tables: { bundle_files: [{ place: 1 }, { place: 2 }] } });
    await shop.rows('delete from public.bundles');
  });

  it('makes a backup that an empty shop can take back', async () => {
    const reference = await shop.order(request({ items: withFour, photos: FOUR, shownTotal: rupees(347) }));
    const { id, total } = await read(reference);
    await pay(id, total);
    const backup = await shop.supabase.asServer('make_backup');
    const before = await read(reference);

    await expect(shop.supabase.asServer('restore_backup', { p_backup: backup })).rejects.toThrow('P0001');
    const other = await openShop();
    try {
      const again = await other.addLogin('owner@example.com', true);
      await other.supabase.asServer('add_catalogue', { p_catalogue: { ...catalogue, products: catalogue.products.slice(0, 3), walls: [] } });
      expect(await other.supabase.asServer('restore_backup', { p_backup: backup })).toMatchObject({ orders: 1, payments: 1, products: expect.any(Number) });
      const restored = (await other.database.call('authenticated', 'read_order', { p_reference: reference }, again)) as Order;
      const nameless = (order: Order) => ({ ...order, events: order.events.map(({ event, details }) => ({ event, details })) });
      expect(nameless(restored)).toEqual(nameless(before));
      expect(await liveShopData(other.supabase, 0).walls()).toEqual(await liveShopData(shop.supabase, 0).walls());
      // The next event gets a number of its own
      expect(await other.database.call('authenticated', 'write_note', { p_order: id, p_note: 'Back' }, again)).toBeNull();
    } finally {
      await other.standIn.close();
    }
  }, 60_000);

  const later = new Date(Date.now() + 3_600_000).toISOString();
  /** With a shop that was built after every change. */
  const daily = (builtAt = later) => runDailyJob(shop.supabase, { builtAt, rebuildUrl: `${shop.standIn.url}/stand-in/build` });

  it('deletes the files, makes one backup, and does no harm when it runs again', async () => {
    const reference = await shop.order(request({ items: withFour, photos: FOUR, shownTotal: rupees(347) }));
    const before = shop.standIn.files.size;
    expect(before).toBeGreaterThan(0);
    await age('orders', 'created_at', 8);
    const first = await daily();
    expect(first).toEqual({ photosDeleted: before, backup: expect.stringMatching(/^pro-posters-\d{4}-\d{2}-\d{2}\.json$/), built: false, problems: [] });
    expect([...shop.standIn.files.keys()]).toEqual([`backups/${first.backup}`]);
    expect((await read(reference)).events.map(({ event }) => event)).toContain('photosDeleted');
    expect(await daily()).toEqual({ photosDeleted: 0, backup: null, built: false, problems: [] });
    // The backup is no customer photo, and stays
    expect(shop.standIn.files.size).toBe(1);
  });

  it('writes down what failed, and does the rest', async () => {
    await shop.order(request({ items: withFour, photos: FOUR, shownTotal: rupees(347) }));
    await age('orders', 'created_at', 8);
    await shop.database.db.exec('alter function public.note_deleted(text[]) rename to note_deleted_away');
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const broken = await daily();
    quiet.mockRestore();
    await shop.database.db.exec('alter function public.note_deleted_away(text[]) rename to note_deleted');
    expect(broken).toMatchObject({ photosDeleted: 0, backup: expect.any(String), problems: ['Some photos could not be deleted.'] });
    expect(await portal('portal_state')).toMatchObject({ lastJob: { finished: true, problems: broken.problems } });
    expect((await daily()).problems).toEqual([]);
    expect(await due()).toBe(0);
  });

  it('updates the shop when the owner changed it and did not ask', async () => {
    expect(await daily('2020-01-01T00:00:00Z')).toMatchObject({ built: true, problems: [] });
    const state = (await portal('portal_state')) as { shopChangedAt: string; buildAskedAt: string };
    expect(state.buildAskedAt > state.shopChangedAt).toBe(true);
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const alone = await runDailyJob(shop.supabase, { builtAt: '2020-01-01T00:00:00Z', rebuildUrl: 'http://127.0.0.1:9/secret-address' });
    expect(alone).toMatchObject({ built: false, problems: ['The shop could not be updated.'] });
    expect(JSON.stringify(quiet.mock.calls.map((call) => call.map(String)))).not.toContain('secret-address');
    quiet.mockRestore();
    expect(await runDailyJob(shop.supabase, { builtAt: '2020-01-01T00:00:00Z', rebuildUrl: undefined })).toMatchObject({ built: false, problems: [] });
  });

  it('keeps the last four weekly copies, and one from the button', async () => {
    for (const day of ['2026-01-05', '2026-01-12', '2026-01-19', '2026-01-26', '2026-02-02']) await shop.supabase.backups.save(`pro-posters-${day}.json`, {});
    await shop.supabase.backups.save('pro-posters-2026-02-03-by-hand.json', {});
    const weekly = await saveBackup(shop.supabase, 'weekly');
    const byHand = await saveBackup(shop.supabase, 'byHand');
    expect(await shop.supabase.backups.list()).toEqual(expect.arrayContaining([weekly, byHand, 'pro-posters-2026-02-02.json', 'pro-posters-2026-01-26.json', 'pro-posters-2026-01-19.json']));
    expect(await shop.supabase.backups.list()).toHaveLength(5);
  });

  it('asks for a backup once a week', async () => {
    const run = async () => (await shop.supabase.asServer('start_job')) as { run: number; backupDue: boolean };
    const first = await run();
    expect(first.backupDue).toBe(true);
    await shop.supabase.asServer('finish_job', { p_run: first.run, p_photos: 3, p_backup: 'weekly.json', p_problems: ['One file'] });
    expect((await run()).backupDue).toBe(false);
    expect(await portal('portal_state')).toMatchObject({ lastJob: { finished: false }, lastBackup: expect.any(String), whatsapp: true });
    await shop.rows(`update public.job_runs set started_at = now() - interval '7 days'`);
    expect((await run()).backupDue).toBe(true);
  });
});
