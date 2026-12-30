import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { demoShopData } from '~/data/demo';
import { demoCollections, demoDesigns } from '~/data/demo/catalogue';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { liveShopData } from '~/data/live';
import { FILL } from '~/domain/crop';
import { rupees } from '~/domain/money';
import { STORE_FULL } from '~/domain/photo-upload';
import { finishCheckout, startCheckout } from '~/orders/checkout.server';
import type { CheckoutRequest, CheckoutResult } from '~/orders/order';
import { connectSupabase, type Supabase } from '~/supabase/client.server';
import { openDatabase, type Database } from '../stand-in/database';
import { KEYS, startStandIn } from '../stand-in/server';

let database: Database;
let standIn: Awaited<ReturnType<typeof startStandIn>>;
let supabase: Supabase;

beforeAll(async () => {
  database = await openDatabase();
  standIn = await startStandIn(database);
  supabase = connectSupabase({ SUPABASE_URL: standIn.url, SUPABASE_PUBLISHABLE_KEY: KEYS.publishable, SUPABASE_SECRET_KEY: KEYS.secret });
}, 60_000);
afterAll(() => standIn.close());

const catalogue = { collections: demoCollections, products: demoDesigns, walls: demoWalls, rules: demoRules };
const rows = async <Row = Record<string, unknown>>(sql: string, params: unknown[] = []) => (await database.db.query<Row>(sql, params)).rows;

describe('live shop data', () => {
  it('says what to do while the database is empty', async () => {
    await expect(liveShopData(supabase, 0).rules()).rejects.toThrow('npm run fill-database');
  });

  it('gives back exactly what the demo shop shows', async () => {
    expect(await supabase.asServer('add_catalogue', { p_catalogue: catalogue })).toEqual({ products: demoDesigns.length, walls: demoWalls.length });
    const live = liveShopData(supabase, 60_000);
    const inOrder = await live.products();
    expect(inOrder.map(({ slug }) => slug)).toEqual(demoDesigns.map(({ slug }) => slug));
    const bySize = <Item extends { sizes: readonly string[] }>(products: readonly Item[]) =>
      products.map((product) => ({ ...product, sizes: [...product.sizes].sort() }));
    expect(bySize(inOrder)).toEqual(bySize(await demoShopData.products()));
    expect(await live.collections()).toEqual(await demoShopData.collections());
    expect(await live.walls()).toEqual(await demoShopData.walls());
    expect(await live.rules()).toEqual(demoRules);
    expect(await live.whatsappNumber()).toBeNull();
  });

  it('adds nothing twice, and leaves what the owner changed alone', async () => {
    await rows(`update public.products set title = 'New name' where slug = 'discipline'`);
    expect(await supabase.asServer('add_catalogue', { p_catalogue: catalogue })).toEqual({ products: 0, walls: 0 });
    expect(await rows(`select title from public.products where slug = 'discipline'`)).toEqual([{ title: 'New name' }]);
    await rows(`update public.products set title = 'Discipline' where slug = 'discipline'`);
  });
});

/** The smallest file that says "I am a JPEG of this size", filled up to `bytes`. */
function jpeg(width: number, height: number, bytes = 400): Uint8Array<ArrayBuffer> {
  const head = [0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255];
  const file = new Uint8Array(bytes);
  file.set(head);
  return file;
}
const send = (url: string, file: Uint8Array<ArrayBuffer>, type = 'image/jpeg') => fetch(url, { method: 'PUT', body: file, headers: { 'Content-Type': type } });

describe('live orders', () => {
  const pitLane = { id: 'a', kind: 'wall' as const, wall: 'pit-lane', gap: 4000 as const, designs: ['dhanush', 'smoke', 'kratos'] };
  const photo = (id: string, width = 600, height = 800, bytes = 400) => ({ photo: id, bytes, width, height });
  const card = (id: string, caption = '') => ({ photo: id, crop: FILL, caption, copies: 1 as const });
  const withFour = [pitLane, { id: 'b', kind: 'addOn' as const, cards: ['p1', 'p2', 'p3', 'p4'].map((id) => card(id, `For ${id}`)) }];
  const FOUR = ['p1', 'p2', 'p3', 'p4'].map((id) => photo(id));
  const request = (changes: Partial<CheckoutRequest> = {}): CheckoutRequest => ({
    checkout: randomUUID(), replaces: null, items: [pitLane], cuts: [], photos: [], photosLater: false,
    handover: 'delivery', firstName: 'Kavya', pin: '600001', mayPrint: true, shownTotal: rupees(298), robotToken: 'human', ...changes,
  });
  const parts = () => ({ supabase, shop: liveShopData(supabase, Infinity), isHuman: async (token: string) => token === 'human' });
  const start = (order: unknown) => startCheckout(order, parts());
  const finish = (checkout: string) => finishCheckout({ checkout }, parts());
  const orders = () => rows<{ reference: string; stage: string }>('select * from public.orders order by created_at');
  const uploadsOf = (result: CheckoutResult) => {
    if (result.status !== 'upload') throw new Error(JSON.stringify(result));
    return result.uploads;
  };
  const referenceOf = (result: CheckoutResult) => {
    if (result.status !== 'ready') throw new Error(JSON.stringify(result));
    return result.order.reference;
  };

  beforeEach(async () => {
    await database.db.exec(`
      truncate public.orders, public.checkout_sessions, public.assets, public.pin_codes, storage.objects cascade;
      insert into public.pin_codes values ('600001', 'Tamil Nadu'), ('605001', 'Puducherry');
      update public.settings set whatsapp_number = '919876543210', rules = jsonb_set(rules, '{poster,a3}', '9900');
    `);
    standIn.files.clear();
  });

  it('saves an order without photos at once, with its walls, prints, places and prices', async () => {
    const result = await start(request());
    if (result.status !== 'ready') throw new Error(result.status);
    expect(result.order).toMatchObject({ saved: true, whatsappUrl: expect.stringMatching(/^https:\/\/wa\.me\/919876543210\?text=/) });
    expect(await orders()).toMatchObject([{
      reference: result.order.reference, stage: 'awaiting_message', payment: 'unpaid', first_name: 'Kavya', pin: '600001',
      prints: 24900, delivery: 4900, total: 29800, quote_needed: false, photos: 'none', message: result.order.message,
    }]);
    expect(await rows('select slug, width, height, saving, price from public.order_walls')).toEqual([
      { slug: 'pit-lane', width: 79700, height: 42000, saving: 800, price: 24900 },
    ]);
    expect(await rows('select product_slug, sku, size, x, y, price from public.order_items order by place')).toEqual([
      { product_slug: 'dhanush', sku: 'PP-A4-35', size: 'a4', x: 0, y: 6150, price: null },
      expect.objectContaining({ product_slug: 'smoke', size: 'a3', x: 25000, y: 0 }),
      expect.objectContaining({ product_slug: 'kratos', size: 'a4', x: 58700, y: 6150 }),
    ]);
    expect(await rows('select actor, event from public.order_events')).toEqual([{ actor: 'customer', event: 'saved' }]);
  });

  it('makes one order when the button is pressed twice, also at the same moment', async () => {
    const order = request();
    const [one, two] = await Promise.all([start(order), start(order)]);
    expect(referenceOf(one)).toBe(referenceOf(two));
    expect(referenceOf(await start(order))).toBe(referenceOf(one));
    expect(referenceOf(await finish(order.checkout))).toBe(referenceOf(one));
    expect(await orders()).toHaveLength(1);
  });

  it('asks again when the price changed, and never takes the browser’s total', async () => {
    await rows(`update public.settings set rules = jsonb_set(rules, '{poster,a3}', '10900')`);
    expect(await start(request())).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(308) } });
    expect(await start(request({ shownTotal: rupees(1) }))).toMatchObject({ status: 'priceChanged' });
    expect(await orders()).toEqual([]);
    expect(await start(request({ shownTotal: rupees(308) }))).toMatchObject({ status: 'ready' });
  });

  it('takes photos first, looks at each file, and then saves', async () => {
    const order = request({ items: withFour, photos: FOUR, shownTotal: rupees(347) });
    const uploads = uploadsOf(await start(order));
    expect(uploads.map(({ photo: id }) => id).sort()).toEqual(['p1', 'p2', 'p3', 'p4']);
    expect(await finish(order.checkout)).toEqual({ status: 'photosMissing', photos: ['p1', 'p2', 'p3', 'p4'] });
    expect(await orders()).toEqual([]);

    for (const { url } of uploads) expect((await send(url, jpeg(600, 800))).ok).toBe(true);
    // One address takes one file. Nobody can put another one there later.
    expect((await send(uploads[0]!.url, jpeg(600, 800))).ok).toBe(false);
    const result = await finish(order.checkout);
    if (result.status !== 'ready') throw new Error(JSON.stringify(result));
    expect(result.order.message).toContain('Pit Lane and 4 photo prints');
    expect(result.order.message).not.toMatch(/For p1|http/);
    expect(await orders()).toMatchObject([{ total: 34700, photos: 'uploaded', may_print_at: expect.any(Date) }]);
    const saved = await rows(`select c.caption, c.crop, a.photo, a.path from public.customizations c join public.assets a on a.id = c.asset_id and a.order_id = c.order_id order by c.place`);
    expect(saved).toHaveLength(4);
    expect(saved[0]).toMatchObject({ caption: 'For p1', photo: 'p1', crop: FILL });
    // The name of the file says nothing about the customer
    expect(saved[0]!.path).toMatch(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/);
  });

  it('refuses a file that is not what was announced, and gives it a new place', async () => {
    const order = request({ items: withFour, photos: FOUR, shownTotal: rupees(347) });
    const [first, second, third, fourth] = uploadsOf(await start(order));
    expect((await send(first!.url, jpeg(600, 800), 'text/html')).ok).toBe(false);
    await send(first!.url, new Uint8Array(400).fill(60));
    await send(second!.url, jpeg(6000, 8000));
    await send(third!.url, jpeg(600, 800, 500));
    await send(fourth!.url, jpeg(600, 800));
    expect(await finish(order.checkout)).toEqual({ status: 'photosMissing', photos: [first, second, third].map((upload) => upload!.photo).sort() });
    expect(standIn.files.size).toBe(1);

    const again = uploadsOf(await start(order));
    expect(again).toHaveLength(3);
    for (const { url } of again) await send(url, jpeg(600, 800));
    expect(await finish(order.checkout)).toMatchObject({ status: 'ready' });
  });

  it('checks the price once more after the photos arrived', async () => {
    const order = request({ items: withFour, photos: FOUR, shownTotal: rupees(347) });
    for (const { url } of uploadsOf(await start(order))) await send(url, jpeg(600, 800));
    await rows(`update public.settings set rules = jsonb_set(rules, '{poster,a3}', '10900')`);
    expect(await finish(order.checkout)).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(357) } });
    // Accepting the new price does not send the photos again
    expect(await start({ ...order, shownTotal: rupees(357) })).toMatchObject({ status: 'ready' });
    expect(await orders()).toMatchObject([{ total: 35700 }]);
  });

  it('keeps crops of own posters, strips and design requests', async () => {
    const crop = { fit: 'fill' as const, zoom: 150, x: 4000, y: 6000 };
    const shot = (id: string) => ({ photo: id, crop });
    const order = request({
      handover: 'pickup', pin: '', shownTotal: rupees(99 + 79 + 249),
      items: [
        { id: 's', kind: 'strip', shots: [shot('p1'), shot('p1'), shot('p2'), shot('p1')], caption: 'Goa', quantity: 3 },
        { id: 'o', kind: 'poster', design: 'photo-wide-c1', size: 'a4', quantity: 1 },
        { ...pitLane, designs: ['photo-c2', 'smoke', 'kratos'] },
        { id: 'r', kind: 'request', format: 'A3 poster', style: 'Retro', text: 'Amma', colours: '', notes: 'soft', photos: ['p2'] },
      ],
      cuts: [{ id: 'c1', wide: true, ...shot('p1') }, { id: 'c2', wide: false, ...shot('p2') }],
      photos: FOUR,
    });
    // p3 and p4 are in no print, so they stay on the phone
    for (const { url } of uploadsOf(await start(order))) await send(url, jpeg(600, 800));
    expect(standIn.files.size).toBe(2);
    expect(await finish(order.checkout)).toMatchObject({ status: 'ready' });
    const saved = await rows<{ kind: string; wall: boolean; wide: boolean; photos: string[] }>(`
      select i.kind, i.wall_id is not null as wall, i.wide, array_agg(a.photo order by c.place) as photos
      from public.order_items i join public.customizations c on c.item_id = i.id join public.assets a on a.id = c.asset_id
      group by i.id order by i.kind, wall`);
    expect(saved).toEqual([
      { kind: 'poster', wall: false, wide: true, photos: ['p1'] },
      { kind: 'poster', wall: true, wide: false, photos: ['p2'] },
      { kind: 'request', wall: false, wide: false, photos: ['p2'] },
      { kind: 'strip', wall: false, wide: false, photos: ['p1', 'p1', 'p2', 'p1'] },
    ]);
    expect(await rows(`select price, details from public.order_items where kind = 'request'`)).toEqual([
      { price: null, details: { format: 'A3 poster', style: 'Retro', text: 'Amma', colours: '', notes: 'soft' } },
    ]);
  });

  it('refuses robots, missing photos, too many megabytes and nonsense before it keeps anything', async () => {
    expect(await start(request({ robotToken: 'bot' }))).toMatchObject({ status: 'refused', message: expect.stringContaining('robot') });
    const photos = { items: withFour, shownTotal: rupees(347) };
    expect(await start(request({ ...photos, photos: FOUR.slice(1) }))).toMatchObject({ status: 'refused', message: expect.stringContaining('missing') });
    expect(await start(request({ items: [{ id: 'o', kind: 'poster', design: 'photo-zz', size: 'a3', quantity: 3 }], shownTotal: rupees(346) }))).toMatchObject({ status: 'refused' });
    const heavy = Array.from({ length: 4 }, (_, index) => photo(`p${index + 1}`, 600, 800, 10_485_760 + (index ? 0 : -1)));
    expect(uploadsOf(await start(request({ ...photos, photos: heavy })))).toHaveLength(4);
    const cards = ['p1', 'p2', 'p3', 'p4', 'p5'].map((id) => ({ ...card(id), copies: 2 }));
    const five = [...heavy, photo('p5')];
    expect(await start(request({ items: [{ id: 'c', kind: 'cards', cards }], photos: five, handover: 'pickup', shownTotal: rupees(150) }))).toMatchObject({ status: 'refused', message: expect.stringContaining('40 MB') });
    expect(await start('nonsense')).toMatchObject({ status: 'refused' });
    expect(await start(request({ checkout: 'x' }))).toMatchObject({ status: 'refused' });
    expect(await finish(randomUUID())).toMatchObject({ status: 'refused' });
    expect(await orders()).toEqual([]);
  });

  it('takes no photos at 900 MB, and saves the order with the photos to follow on WhatsApp', async () => {
    await rows(`insert into storage.objects (bucket_id, name, metadata) values ('customer-photos', 'big', $1)`, [{ size: STORE_FULL }]);
    const order = request({ items: withFour, photos: FOUR, shownTotal: rupees(347) });
    expect(await start(order)).toEqual({ status: 'storeFull' });
    const result = await start({ ...order, photosLater: true, photos: [] });
    if (result.status !== 'ready') throw new Error(result.status);
    expect(result.order.message).toContain('I will send my photos here.');
    expect(await orders()).toMatchObject([{ photos: 'whatsapp', total: 34700 }]);
    expect(await rows('select caption, asset_id from public.customizations order by place limit 1')).toEqual([{ caption: 'For p1', asset_id: null }]);
    // Orders without photos go on as always
    expect(await start(request())).toMatchObject({ status: 'ready' });
  });

  it('puts a changed order in the place of the old one, until the shop has answered', async () => {
    const old = request();
    const oldReference = referenceOf(await start(old));
    const pickup = { handover: 'pickup' as const, shownTotal: rupees(249) };
    expect(await start({ ...old, ...pickup })).toEqual({ status: 'usedUp' });
    const changed = request({ ...pickup, replaces: old.checkout });
    const reference = referenceOf(await start(changed));
    expect(await orders()).toMatchObject([
      { reference: oldReference, stage: 'cancelled', cancel_reason: `Changed by the customer. The new order is ${reference}` },
      { reference, stage: 'awaiting_message' },
    ]);
    await rows(`update public.orders set stage = 'received' where reference = $1`, [reference]);
    referenceOf(await start(request({ replaces: changed.checkout })));
    expect((await orders()).map(({ stage }) => stage)).toEqual(['cancelled', 'received', 'awaiting_message']);
  });

  it('saves all of an order or nothing', async () => {
    const order = request();
    await rows(`insert into public.checkout_sessions (id, request) values ($1, '{}')`, [order.checkout]);
    const record = {
      id: randomUUID(), reference: 'PP-7K2M9Q', handover: 'pickup', first_name: 'K', pin: null, prints: 0, delivery: 0, total: 0, quote_needed: false, photos: 'uploaded', message: 'Hi', walls: [],
      items: [{ id: randomUUID(), place: 0, kind: 'strip', quantity: 1, wide: false, enlarged: false, title: 'Strip', price: 0 }],
      customizations: [] as object[],
    };
    record.customizations = [{ item_id: record.items[0]!.id, place: 0, asset_id: null, crop: null, caption: '', copies: 1 }];
    const [someone] = await rows<{ id: string }>(`insert into public.assets (photo, path, bytes, width, height, checked_at) values ('x', 'x', 1, 1, 1, now()) returning id`);
    record.customizations = [{ ...record.customizations[0], asset_id: someone!.id }];
    // A photo from someone else's order
    await expect(supabase.asServer('save_order', { p_checkout: order.checkout, p_order: record })).rejects.toThrow('P0001');
    expect(await orders()).toEqual([]);
    expect(await rows('select * from public.order_items')).toEqual([]);
  });

  it('counts requests, and starts again after a while', async () => {
    const ask = () => supabase.asServer('allow_request', { p_key: 'order:test', p_most: 2, p_seconds: 600 });
    expect([await ask(), await ask(), await ask()]).toEqual([true, true, false]);
    await rows(`update public.request_limits set ends_at = now() - interval '1 second'`);
    expect(await ask()).toBe(true);
  });

  it('refuses a visitor everything private over the API', async () => {
    referenceOf(await start(request()));
    const visitor = (path: string, method = 'GET', body?: string) =>
      fetch(standIn.url + path, { method, headers: { apikey: KEYS.publishable, 'Content-Type': 'application/json' }, ...(body && { body }) });
    for (const table of ['orders', 'assets', 'checkout_sessions', 'settings', 'owners']) {
      expect((await visitor(`/rest/v1/${table}`)).status, table).toBe(401);
    }
    for (const name of ['newest_orders', 'save_order', 'shop_settings', 'storage_used']) await expect(supabase.asVisitor(name)).rejects.toThrow(/42501|42883/);
    await rows(`insert into storage.objects (bucket_id, name) values ('customer-photos', 'x/y.jpg')`);
    standIn.files.set('customer-photos/x/y.jpg', { bytes: Buffer.from('x'), type: 'image/jpeg' });
    expect((await visitor('/storage/v1/object/authenticated/customer-photos/x/y.jpg')).status).toBe(400);
  });
});
