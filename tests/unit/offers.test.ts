import { describe, expect, it } from 'vitest';
import { offerTexts } from '~/components/offers';
import { demoShopData } from '~/data/demo';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { lighter, type Product } from '~/domain/catalogue';
import { pickGifts } from '~/domain/gifts';
import { rupees } from '~/domain/money';
import { writeOrderMessage } from '~/domain/order-message';
import { pricedSingly, quoteBag, type BagLine, type Offers } from '~/domain/pricing';
import { countA6, readBag, type BagItem } from '~/lib/bag';
import { prepareOrder } from '~/orders/prepare.server';

const a4 = (quantity: number): BagLine => ({ kind: 'poster', size: 'a4', quantity });
const a6 = (quantity: number, price?: number): BagLine => ({ kind: 'poster', size: 'a6', quantity, ...(price && { design: { prices: { a6: rupees(price) } } }) });
const four: BagLine = { kind: 'cardAddOn', quantity: 1 };
const quote = (...lines: BagLine[]) => quoteBag(lines, 'delivery', demoRules);
const withOffers = (offers: Partial<Offers>) => ({ ...demoRules, offers: { ...demoRules.offers, ...offers } });

describe('offers in the bag', () => {
  it('gives each gift from its amount on, and says how far the next one is', () => {
    // ₹316, ₹395, ₹790 and ₹1,027
    expect([4, 5, 10, 13].map((many) => quote(a4(many)).free)).toEqual([
      { a6: 0, photos: 0, cards: 0, posters: 0 },
      { a6: 0, photos: 0, cards: 5, posters: 0 },
      { a6: 0, photos: 0, cards: 5, posters: 2 },
      { a6: 0, photos: 0, cards: 5, posters: 2 },
    ]);
    expect(quote(a4(4)).steps).toEqual([
      { offer: 'delivery', from: rupees(349), addMore: rupees(33) },
      { offer: 'cards', from: rupees(349), addMore: rupees(33) },
      { offer: 'posters', from: rupees(749), addMore: rupees(433) },
      { offer: 'photos', from: rupees(999), addMore: rupees(683) },
    ]);
    expect(quote(a4(13)).steps.every(({ addMore }) => addMore === 0)).toBe(true);
    // Nobody pays delivery for a pickup, and photos need a poster beside them
    expect(quoteBag([{ kind: 'strip', quantity: 40 }], 'pickup', demoRules).steps.map(({ offer }) => offer)).toEqual(['cards', 'posters']);
    expect(quote().steps).toEqual([]);
    expect(quote({ kind: 'designRequest' })).toMatchObject({ steps: [], free: { cards: 0, posters: 0 } });
  });

  it('makes the four photos free, but never lets them earn themselves', () => {
    expect(quote(a4(13), four)).toMatchObject({ prints: rupees(1027), saved: { a6: 0, photos: rupees(49) }, free: { photos: 4 } });
    // ₹948 of posters and ₹49 of photos are ₹997, and with one more print the posters are still under ₹999
    const near = quote(a4(12), { kind: 'strip', quantity: 1 }, four);
    expect(near).toMatchObject({ prints: rupees(948 + 33 + 49), saved: { photos: 0 }, free: { photos: 0 } });
    expect(near.steps.at(-1)).toEqual({ offer: 'photos', from: rupees(999), addMore: rupees(18) });
    // One set of four, not two
    expect(quote(a4(13), four, four).prints).toBe(rupees(1027 + 49));
  });

  it('gives 2 of 12 A6 posters for free, the cheapest ones', () => {
    expect([11, 12, 23, 24].map((many) => quote(a6(many)).prints)).toEqual([220, 200, 420, 400].map(rupees));
    expect(quote(a6(10, 30), a6(2))).toMatchObject({ prints: rupees(300), saved: { a6: rupees(40) }, free: { a6: 2 } });
    // Those on a wall and in a set have their own saving
    const wall = demoWalls.find(({ slug }) => slug === 'thalapathy-wall')!;
    const sizes = Array.from({ length: 14 }, () => 'a6' as const);
    expect(quote({ kind: 'wall', template: wall, sizes, quantity: 1, free: true }).saved.a6).toBe(0);
    // The saving comes first: 21 cost ₹380 after it, and 20 would cost ₹360
    expect(quote(a6(19))).toMatchObject({ prints: rupees(340), free: { cards: 0 } });
  });

  it('switches off what the owner leaves empty', () => {
    const off = withOffers({ cards: { from: null, count: 5 }, posters: { from: null, count: 2 }, photos: { from: null }, a6: { of: 12, free: 0 }, wallPhoto: { off: null, from: 0 } });
    expect(quoteBag([a4(13), a6(12), four], 'delivery', off)).toMatchObject({
      prints: rupees(1027 + 240 + 49), saved: { a6: 0, photos: 0 }, free: { a6: 0, photos: 0, cards: 0, posters: 0 }, steps: [{ offer: 'delivery' }],
    });
    expect(offerTexts(off).map(({ line }) => line)).toEqual(['From ₹349: Free delivery']);
  });

  it('crosses out only what single posters really cost, and only for a real saving', () => {
    const ultimate = { sheets: { a3: 2, a4: 14, a6: 6 }, price: rupees(999) };
    expect(pricedSingly(ultimate, demoRules)).toBe(rupees(2 * 99 + 14 * 79 + 6 * 20));
    expect(pricedSingly({ ...ultimate, price: rupees(1374) }, demoRules)).toBe(rupees(1424));
    expect(pricedSingly({ ...ultimate, price: rupees(1375) }, demoRules)).toBeNull();
    expect(pricedSingly({ sheets: { a3: 0, a4: 4, a6: 2 }, price: rupees(329) }, demoRules)).toBeNull();
  });

  it('tells the shop in the message what is free, and not which designs', () => {
    const say = (...lines: BagLine[]) => writeOrderMessage({ reference: 'PP-7K2M9Q', lines, quote: quoteBag(lines, 'pickup', demoRules), handover: 'pickup' });
    expect(say(a4(13), a6(12), four)).toContain('2 of the A6 prints are free. 4 photo prints are free. My free gifts: 5 surprise Polaroid-style prints and 2 mystery posters. Could you');
    expect(say(a4(2))).not.toContain('free');
  });

  it('puts every offer into words', () => {
    expect(offerTexts(demoRules).map(({ line }) => line)).toEqual([
      'From ₹349: Free delivery and 5 surprise Polaroid-style prints',
      'From ₹749: Also 2 mystery A4 posters',
      'From ₹999: Also 4 prints of your own photos',
      'A6 posters: take 12, pay for 10. Mix any designs',
      '₹50 off your next order from ₹349, when you send us a photo of your wall',
    ]);
  });

  it('is checked by the server like any price', async () => {
    const order = (shownTotal: number) =>
      prepareOrder({ items: [{ id: 'a', kind: 'poster', design: 'smoke', size: 'a3', quantity: 4 }, { id: 'b', kind: 'poster', design: 'hulk', size: 'a6', quantity: 12 }], handover: 'pickup', firstName: 'Kavya', pin: '', shownTotal: rupees(shownTotal) }, demoShopData);
    expect(await order(396 + 240)).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(396 + 200) } });
    expect(await order(396 + 200)).toMatchObject({ status: 'ready' });
  });
});

describe('the gifts of an order', () => {
  const poster = (slug: string, collection: string, more: Partial<Product> = {}): Product => ({
    slug, sku: slug, title: slug, collections: [collection], sizes: ['a4', 'a6'], description: slug, searchWords: [], image: '', imageSmall: '', shareImage: null, ...more,
  });
  const many = (collection: string) => Array.from({ length: 12 }, (_, at) => poster(`${collection}-${at}`, collection));
  const shop = [
    ...many('cars'), ...many('anime'), ...many('devotional'),
    poster('wide-car', 'cars', { wide: true }), poster('sheet', 'cars', { sheet: true }), poster('soft', 'cars', { enlarged: ['a4'] }), poster('small', 'cars', { sizes: ['a6'] }),
  ];
  const all = shop.map(({ slug }) => slug);
  const slugs = (gifts: ReturnType<typeof pickGifts>) => [...gifts.posters, ...gifts.cards].map(({ slug }) => slug);

  it('are different designs that were not ordered, from what the customer likes', () => {
    for (let run = 0; run < 30; run += 1) {
      const gifts = pickGifts(shop, { cards: 5, posters: 2 }, { bought: ['cars-0', 'cars-1'], liked: ['cars'], printable: all });
      const given = slugs(gifts);
      expect([gifts.posters.length, gifts.cards.length, new Set(given).size]).toEqual([2, 5, 7]);
      for (const slug of given) expect(slug).toMatch(/car/);
      for (const no of ['cars-0', 'cars-1', 'sheet', 'soft', 'small']) expect(given).not.toContain(no);
      expect(gifts.cards.some(({ wide }) => wide)).toBe(false);
    }
  });

  it('can be printed, and are never a god for somebody who bought none', () => {
    const printable = ['anime-3', 'anime-4', 'devotional-1', 'devotional-2'];
    const order = { bought: [], liked: ['cars'], printable };
    expect(slugs(pickGifts(shop, { cards: 1, posters: 1 }, order)).sort()).toEqual(['anime-3', 'anime-4']);
    // When those run out it gives what it has, and the planner asks for the file
    expect(slugs(pickGifts(shop, { cards: 2, posters: 1 }, order)).filter((slug) => slug.startsWith('car'))).toHaveLength(1);
    expect(slugs(pickGifts(shop, { cards: 1, posters: 1 }, { ...order, liked: ['devotional'] })).sort()).toEqual(['devotional-1', 'devotional-2']);
    expect(pickGifts([], { cards: 5, posters: 2 }, order)).toEqual({ posters: [], cards: [] });
  });
});

describe('light lists', () => {
  it('gives the bag what it needs of a poster, and no more', async () => {
    const products = await demoShopData.products();
    const items: BagItem[] = [{ id: 'a', kind: 'poster', design: 'smoke', size: 'a3', quantity: 2 }, { id: 'b', kind: 'wall', wall: 'pit-lane', gap: 4000, designs: ['dhanush', 'smoke', 'kratos'] }];
    const lines = (list: readonly Product[]) => readBag(items, demoWalls, list, []).groups.map(({ line }) => line.kind === 'wall' ? line.sizes : line);
    expect(lines(products.map(lighter))).toEqual(lines(products));
    expect(JSON.stringify(products.map(lighter)).length).toBeLessThan(JSON.stringify(products).length * 0.8);
  });

  it('counts A6 posters alone and on walls', () => {
    const items: BagItem[] = [
      { id: 'a', kind: 'poster', design: 'hulk', size: 'a6', quantity: 2 }, { id: 'b', kind: 'poster', design: 'hulk', size: 'a4', quantity: 3 },
      { id: 'c', kind: 'wall', wall: 'empty', gap: 4000, designs: ['hulk'], free: [{ design: 'hulk', size: 'a6', x: 0, y: 0 }] }, { id: 'd', kind: 'set', set: 'any', quantity: 1 }, { id: 'e', kind: 'wall', wall: 'gone', gap: 4000, designs: ['hulk'] },
    ];
    expect(countA6(items, demoWalls)).toBe(3);
  });
});
