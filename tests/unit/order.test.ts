import { describe, expect, it } from 'vitest';
import { demoShopData } from '~/data/demo';
import { demoRules, demoWalls } from '~/data/demo/shop';
import type { ShopData } from '~/data/shop-data';
import { rupees } from '~/domain/money';
import { whatsappLink, whatsappShareLink, writeOrderMessage } from '~/domain/order-message';
import { quoteBag, type BagLine, type Handover } from '~/domain/pricing';
import { createReference } from '~/domain/reference';
import { EMPTY_WALL, slotSizes } from '~/domain/walls';
import { bagSchema, readBag, type BagItem } from '~/lib/bag';
import { readWallLink, startingWall, wallLink } from '~/lib/wall-link';
import { prepareOrder } from '~/orders/prepare.server';

const pitLane = demoWalls[0]!;
const miniGridWall = demoWalls.find(({ slug }) => slug === 'mini-grid')!;
const products = await demoShopData.products();
const wallLine = (template = pitLane): BagLine => ({
  kind: 'wall',
  template,
  sizes: slotSizes(template),
  quantity: 1,
});

describe('order reference', () => {
  it('looks like PP-7K2M9Q and does not repeat', () => {
    const references = Array.from({ length: 500 }, createReference);
    for (const reference of references) expect(reference).toMatch(/^PP-[2-9A-HJKMNP-Z]{6}$/);
    expect(new Set(references).size).toBe(500);
  });
});

describe('WhatsApp message', () => {
  const write = (lines: BagLine[], handover: Handover = 'delivery') =>
    writeOrderMessage({
      reference: 'PP-7K2M9Q',
      lines,
      quote: quoteBag(lines, handover, demoRules),
      handover,
      ...(handover === 'delivery' && { pin: '600001' }),
    });

  it('matches the example in the contract', () => {
    expect(write([wallLine(), { kind: 'cardAddOn', quantity: 1 }])).toBe(
      "Hi Pro Posters! I'd like Pit Lane and 4 photo prints, reference PP-7K2M9Q. ₹347 with delivery. Delivery PIN 600001. Could you confirm the final amount and date?",
    );
  });

  it('names what is on a wall the customer arranged', () => {
    const own: BagLine = { kind: 'wall', template: pitLane, sizes: ['a3', 'a4'], quantity: 1, free: true };
    expect(write([wallLine(), own])).toContain("I'd like Pit Lane and a wall of 1 A3 and 1 A4 prints, reference");
  });

  it('has no PIN code for stall pickup', () => {
    expect(write([wallLine()], 'pickup')).toBe(
      "Hi Pro Posters! I'd like Pit Lane, reference PP-7K2M9Q. ₹249, stall pickup. Could you confirm the final amount and date?",
    );
  });

  it('says when a quote is still needed', () => {
    expect(write([wallLine(), { kind: 'designRequest' }])).toContain(
      "I'd like Pit Lane and a custom design, reference PP-7K2M9Q. ₹298 with delivery, before the design quote.",
    );
    const onlyDesign = write([{ kind: 'designRequest' }], 'pickup');
    expect(onlyDesign).toContain('I need a quote for the design.');
    expect(onlyDesign).not.toContain('₹0');
  });

  it('only counts pieces in a long order', () => {
    const message = write([
      wallLine(),
      wallLine(miniGridWall),
      { kind: 'poster', size: 'a4', quantity: 2 },
      { kind: 'strip', quantity: 3 },
    ]);
    expect(message).toContain("I'd like 2 walls, 2 prints and 3 photo strips, reference PP-7K2M9Q.");
    expect(message).not.toContain('Pit Lane');
  });

  it('shares with the customer without any number', () => {
    expect(whatsappShareLink('My wall: https://x.test/wall/a?b=1&c=2')).toBe(
      'https://wa.me/?text=My%20wall%3A%20https%3A%2F%2Fx.test%2Fwall%2Fa%3Fb%3D1%26c%3D2',
    );
  });

  it('builds a link only with a real number', () => {
    expect(whatsappLink('919876543210', "I'd like ₹249 & more")).toBe(
      "https://wa.me/919876543210?text=I'd%20like%20%E2%82%B9249%20%26%20more",
    );
    for (const wrong of ['', '+91 98765 43210', '09876543210', '98765']) {
      expect(() => whatsappLink(wrong, 'Hi')).toThrow('country code');
    }
  });
});

describe('wall link', () => {
  const read = (search: string) => readWallLink(search, pitLane, products);

  it('reads back what it wrote', () => {
    const wall = { ...startingWall(pitLane), designs: ['kratos', 'smoke', 'dhanush'], gap: 6000 as const, selected: 2 };
    const link = wallLink(pitLane, wall, { edit: 'abc' });
    expect(link).toBe('/wall/pit-lane?prints=kratos.smoke.dhanush&gap=6&selected=3&edit=abc');
    expect(read(new URL(link, 'https://x.test').search)).toEqual({ ...wall, missing: 0, editing: 'abc', draft: null });
  });

  it('opens the wall as designed when the link says nothing or nonsense', () => {
    const asDesigned = { ...startingWall(pitLane), missing: 0, editing: null, draft: null };
    expect(asDesigned.selected).toBe(1);
    expect(read('')).toEqual(asDesigned);
    expect(read('?gap=5&selected=9')).toEqual(asDesigned);
  });

  it('replaces a design that is no longer sold, and counts it', () => {
    expect(read('?prints=kratos.retired.dhanush')).toMatchObject({
      designs: ['kratos', 'porsche-racing', 'dhanush'],
      missing: 1,
    });
  });
});

describe('link of a free wall', () => {
  const free = [
    { design: 'kratos', size: 'a4' as const, x: 1000, y: 2000 },
    { design: 'smoke', size: 'a3' as const, x: 30000, y: 2050 },
  ];
  const state = {
    ...startingWall(EMPTY_WALL),
    free,
    designs: ['kratos', 'smoke'],
    selected: 1,
    tidy: false,
    space: { over: 'sofa' as const, width: 180000, height: 95050 },
  };
  const read = (query: string) => readWallLink(query, EMPTY_WALL, products);

  it('keeps every print where it hangs', () => {
    const link = wallLink(EMPTY_WALL, state);
    expect(link).toBe('/wall/empty?free=a4_1000_2000_kratos.a3_30000_2050_smoke&selected=2&space=sofa_180000_95050');
    expect(read(link.split('?')[1]!)).toEqual({ ...state, missing: 0, editing: null, draft: null });
  });

  it('keeps an arranged ready wall apart from the ready one, also with nothing left on it', () => {
    const none = { ...startingWall(pitLane), free: [], designs: [], selected: -1 };
    expect(readWallLink(wallLink(pitLane, none).split('?')[1]!, pitLane, products)).toMatchObject({ free: [], designs: [] });
  });

  it('leaves out prints that are gone, covered or nonsense, and counts them', () => {
    expect(read('free=a4_0_0_kratos.a4_100_100_smoke.a4_90000_0_retired.a9_1_1_smoke.a4_-5_0_smoke&selected=1&space=bed_1_1')).toMatchObject({
      designs: ['kratos'],
      selected: -1,
      missing: 4,
      space: { over: 'desk' },
    });
  });
});

describe('bag', () => {
  const item: BagItem = { id: 'a', kind: 'wall', wall: 'pit-lane', gap: 4000, designs: ['dhanush', 'smoke', 'kratos'] };

  it('refuses saved data it does not recognise', () => {
    expect(bagSchema.safeParse([item]).success).toBe(true);
    expect(bagSchema.safeParse([{ ...item, gap: 5000 }]).success).toBe(false);
  });

  it('prices a free wall by its prints, and refuses one that cannot hang', () => {
    const free = [
      { design: 'dhanush', size: 'a4' as const, x: 0, y: 0 },
      { design: 'smoke', size: 'a3' as const, x: 25000, y: 0 },
    ];
    const own: BagItem = { ...item, wall: 'empty', designs: ['dhanush', 'smoke'], free };
    expect(bagSchema.safeParse([own]).success).toBe(true);
    const { groups } = readBag([own], demoWalls, products, []);
    expect(quoteBag(groups.map(({ line }) => line), 'pickup', demoRules).prints).toBe(rupees(178));
    const wrong: BagItem[] = [
      { ...own, free: [free[0]!, { ...free[1]!, x: 20000 }] },
      { ...own, designs: ['smoke', 'dhanush'] },
      { ...own, free: [] },
    ];
    expect(readBag(wrong, demoWalls, products, []).gone).toHaveLength(3);
    const outside = { ...own, free: [{ ...free[0]!, x: -1 }, free[1]!] };
    expect(bagSchema.safeParse([outside]).success).toBe(false);
  });

  it('sets aside walls and designs that are gone', () => {
    const items = [item, { ...item, designs: ['dhanush', 'gone', 'kratos'] }, { ...item, wall: 'gone' }];
    const { groups, gone } = readBag(items, demoWalls, products, []);
    expect(groups.map((group) => (group.kind === 'wall' ? group.prints.map(({ slug }) => slug) : null))).toEqual([item.designs]);
    expect(gone).toHaveLength(2);
  });
});

describe('preparing an order on the server', () => {
  const request = {
    items: [{ id: 'a', kind: 'wall', wall: 'pit-lane', gap: 4000, designs: ['dhanush', 'smoke', 'kratos'] }],
    handover: 'delivery',
    firstName: 'Kavya',
    address: ' 12 Sample Street, George Town ',
    town: 'Chennai',
    pin: '600 001',
    shownTotal: rupees(298),
  };
  const prepare = (changes = {}, shop: ShopData = demoShopData) =>
    prepareOrder({ ...request, ...changes }, shop);

  it('writes the message, without the customer’s name and address', async () => {
    const result = await prepare();
    if (result.status !== 'ready') throw new Error(result.status);
    expect(result.order.message).toBe(
      `Hi Pro Posters! I'd like Pit Lane, reference ${result.order.reference}. ₹298 with delivery. Delivery PIN 600001. Could you confirm the final amount and date?`,
    );
    expect(result.order.whatsappUrl).toContain('https://wa.me/917603824404?text=Hi');
    expect(decodeURIComponent(result.order.whatsappUrl!)).not.toMatch(/Kavya|Sample Street|Chennai/);
  });

  it('has no link without a number, and uses the one of the shop', async () => {
    expect(await prepare({}, { ...demoShopData, whatsappNumber: async () => null })).toMatchObject({ order: { whatsappUrl: null } });
    const result = await prepare({}, { ...demoShopData, whatsappNumber: async () => '919876543210' });
    if (result.status !== 'ready') throw new Error(result.status);
    const url = new URL(result.order.whatsappUrl!);
    expect(url.origin + url.pathname).toBe('https://wa.me/919876543210');
    expect(url.searchParams.get('text')).toBe(result.order.message);
  });

  it('stops when the price changed, or the browser sent a wrong one', async () => {
    const dearer = { ...demoShopData, rules: async () => ({ ...demoRules, poster: { ...demoRules.poster, a3: rupees(109) } }) };
    expect(await prepare({}, dearer)).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(308) } });
    expect(await prepare({ shownTotal: rupees(1) })).toMatchObject({ status: 'priceChanged' });
    expect(await prepare({ shownTotal: rupees(308) }, dearer)).toMatchObject({ status: 'ready' });
  });

  it('asks for the name, the address and a Tamil Nadu PIN code', async () => {
    expect(await prepare({ firstName: '  ', address: ' ', town: '', pin: '605001' })).toMatchObject({
      status: 'fieldErrors',
      errors: { firstName: expect.any(String), address: expect.any(String), town: expect.any(String), pin: expect.stringContaining('Puducherry') },
    });
    expect(await prepare({ handover: 'pickup', address: '', town: '', pin: '', shownTotal: rupees(249) })).toMatchObject({ status: 'ready' });
  });

  it('refuses a small delivery, a retired design and a broken bag', async () => {
    const designs = miniGridWall.defaultDesigns;
    const miniGrid = { items: [{ ...request.items[0], wall: 'mini-grid', designs }], shownTotal: rupees(169) };
    expect(await prepare(miniGrid)).toEqual({
      status: 'refused',
      message: 'Add ₹79 more for delivery, or choose stall pickup.',
    });
    expect(await prepare({ items: [{ ...request.items[0], designs: ['dhanush', 'gone', 'kratos'] }] })).toMatchObject({ status: 'refused' });
    expect(await prepare({ items: [] })).toMatchObject({ status: 'refused' });
    expect(await prepareOrder('nonsense', demoShopData)).toMatchObject({ status: 'refused' });
  });
});
