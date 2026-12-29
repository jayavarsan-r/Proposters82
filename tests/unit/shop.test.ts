import { beforeEach, describe, expect, it } from 'vitest';
import { demoCollections, demoProducts } from '~/data/demo/catalogue';
import { demoShopData } from '~/data/demo';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { rupees } from '~/domain/money';
import { writeOrderMessage } from '~/domain/order-message';
import { quoteBag, type BagLine } from '~/domain/pricing';
import { findWallByCode, searchCatalogue } from '~/domain/search';
import { slotSizes } from '~/domain/walls';
import { bagSchema, countBag, MOST_OF_ONE, readBag, useBag } from '~/lib/bag';
import { readShopLink, shopLink } from '~/lib/shop-link';
import { readWallLink, tryOnWallLink } from '~/lib/wall-link';
import { prepareOrder } from '~/orders/prepare.server';

const search = (query: string) => {
  const { products, walls } = searchCatalogue(query, {
    products: demoProducts,
    collections: demoCollections,
    walls: demoWalls,
  });
  return { prints: products.map(({ slug }) => slug), walls: walls.map(({ slug }) => slug) };
};

describe('search', () => {
  it('shows everything in shop order when nothing is typed', () => {
    expect(search('  ').prints).toEqual(demoProducts.map(({ slug }) => slug));
    expect(search('').walls).toEqual([]);
  });

  it.each([
    ['Mayil', 'mayil'],
    ['மயில்', 'mayil'],
    ['சும்மா', 'summa'],
    ['chumma', 'summa'],
    ['vaazhai', 'vaazhai'],
    ['vazhai', 'vaazhai'],
    ['valai', 'vaazhai'],
    ['pollam', 'polaam'],
    ['KOLLAM', 'sikku'],
    ['கோலம்', 'sikku'],
    ['neela', 'kurinji'],
    ['PP-011', 'mayil'],
    ['pp011', 'mayil'],
    ['let’s go', 'polaam'],
    ['marina 5.45', 'marina-545'],
    ['nature peacock', 'mayil'],
  ])('finds %s', (typed, slug) => {
    expect(search(typed).prints).toEqual([slug]);
  });

  it('puts title matches first and needs every word', () => {
    expect(search('race').prints).toEqual(['lights-out', 'apex', 'slipstream']);
    expect(search('tamil lettering').prints).toEqual(['zha', 'summa', 'polaam']);
    expect(search('peacock coffee').prints).toEqual([]);
    expect(search('yellow').prints).toContain('apex');
    expect(search('superhero')).toEqual({ prints: [], walls: [] });
  });

  it('finds walls by name and by code', () => {
    expect(search('PITLANE').walls).toEqual(['pit-lane']);
    expect(search('mini').walls).toEqual(['mini-grid']);
    for (const typed of ['PITLANE', ' pitlane ', 'Pit Lane', 'pit-lane']) {
      expect(findWallByCode(typed, demoWalls)?.slug).toBe('pit-lane');
    }
    expect(findWallByCode('PITLAN', demoWalls)).toBeUndefined();
    expect(findWallByCode('', demoWalls)).toBeUndefined();
  });
});

describe('shop link', () => {
  it('reads back what it wrote, in Tamil too', () => {
    const filters = { query: 'கோலம் & loops', size: 'a6' as const };
    const link = new URL(shopLink(filters, 'nature'), 'https://x.test');
    expect(link.pathname).toBe('/collections/nature');
    expect(readShopLink(link.search)).toEqual(filters);
  });

  it('stays short without filters and ignores nonsense', () => {
    expect(shopLink({ query: ' ', size: null })).toBe('/shop');
    expect(readShopLink('?size=a5')).toEqual({ query: '', size: null });
    expect(readShopLink('?size=toString')).toEqual({ query: '', size: null });
  });
});

describe('try on my wall', () => {
  const open = (design: string, size: 'a3' | 'a4' | 'a6') => {
    const url = new URL(tryOnWallLink(design, size, demoWalls)!, 'https://x.test');
    const wall = demoWalls.find(({ slug }) => url.pathname === `/wall/${slug}`)!;
    return { wall, ...readWallLink(url.search, wall, demoProducts) };
  };

  it.each([
    ['mayil', 'a4', 'pit-lane', ['mayil', 'lights-out', 'slipstream'], 0],
    ['mayil', 'a3', 'pit-lane', ['apex', 'mayil', 'slipstream'], 1],
    ['slipstream', 'a4', 'pit-lane', ['apex', 'lights-out', 'slipstream'], 2],
    ['slipstream', 'a3', 'pit-lane', ['apex', 'slipstream', 'lights-out'], 1],
  ] as const)('hangs %s in %s', (design, size, slug, designs, selected) => {
    expect(open(design, size)).toMatchObject({ wall: { slug }, designs, selected, missing: 0 });
  });

  it('uses Mini Grid for A6, and never hangs a design twice or in a size it is not sold in', () => {
    for (const { slug, sizes } of demoProducts) {
      for (const size of sizes) {
        const { wall, designs, selected, missing } = open(slug, size);
        expect(designs[selected]).toBe(slug);
        expect(slotSizes(wall)[selected]).toBe(size);
        expect(new Set(designs).size).toBe(designs.length);
        expect(missing).toBe(0);
      }
    }
  });
});

describe('single prints in the bag', () => {
  beforeEach(() => useBag.setState({ items: [] }));
  const { addPoster, setQuantity } = useBag.getState();

  it('raises the quantity for the same design and size', () => {
    addPoster('mayil', 'a4');
    addPoster('mayil', 'a4');
    addPoster('mayil', 'a3');
    const { items } = useBag.getState();
    expect(items).toMatchObject([
      { design: 'mayil', size: 'a4', quantity: 2 },
      { design: 'mayil', size: 'a3', quantity: 1 },
    ]);
    expect(countBag(items)).toBe(3);
    setQuantity(items[0]!.id, 1000);
    expect(useBag.getState().items[0]).toMatchObject({ quantity: MOST_OF_ONE });
    expect(bagSchema.safeParse(useBag.getState().items).success).toBe(true);
  });

  it('sets aside a design that is not sold in that size', () => {
    const poster = { id: 'a', kind: 'poster' as const, design: 'lights-out', quantity: 1 };
    const { groups, gone } = readBag([{ ...poster, size: 'a4' }, { ...poster, size: 'a6' }], demoWalls, demoProducts);
    expect(groups).toHaveLength(1);
    expect(gone).toHaveLength(1);
  });

  it('reads as pieces in the message, not as one line per design', () => {
    const lines: BagLine[] = [
      { kind: 'poster', size: 'a4', quantity: 1 },
      { kind: 'poster', size: 'a6', quantity: 5 },
      { kind: 'poster', size: 'a4', quantity: 1 },
      { kind: 'poster', size: 'a6', quantity: 1 },
    ];
    const quote = quoteBag(lines, 'pickup', demoRules);
    expect(writeOrderMessage({ reference: 'PP-7K2M9Q', lines, quote, handover: 'pickup' })).toContain(
      "I'd like 2 A4 prints and 6 A6 prints, reference PP-7K2M9Q. ₹278, stall pickup.",
    );
  });

  it('is priced and checked on the server', async () => {
    const order = (quantity: number, shownTotal: number) =>
      prepareOrder(
        {
          items: [{ id: 'a', kind: 'poster', design: 'mayil', size: 'a6', quantity }],
          handover: 'pickup',
          firstName: 'Kavya',
          pin: '',
          shownTotal,
        },
        demoShopData,
      );
    expect(await order(5, rupees(100))).toEqual({ status: 'refused', message: 'Add 1 more A6 print.' });
    expect(await order(6, rupees(120))).toMatchObject({ status: 'ready' });
    expect(await order(-6, 0)).toMatchObject({ status: 'refused' });
  });
});
