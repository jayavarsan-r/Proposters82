import { beforeEach, describe, expect, it } from 'vitest';
import { demoCollections, demoProducts } from '~/data/demo/catalogue';
import { demoShopData } from '~/data/demo';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { hangs, isListed } from '~/domain/catalogue';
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
    expect(search('  ').prints).toEqual(demoProducts.filter(isListed).map(({ slug }) => slug));
    expect(search('').walls).toEqual([]);
  });

  it.each([
    ['Kratos', 'kratos'],
    ['வேல்', 'vel'],
    ['messi', 'lionel'],
    ['LUFFY', 'straw-hat'],
    ['one piece', 'straw-hat'],
    ['spiderman leap', 'spider-man-leap'],
    ['cricket hitman', 'hitman'],
    ['96', '96'],
    ['PP-A4-35', 'dhanush'],
    ['ppa435', 'dhanush'],
  ])('finds %s', (typed, slug) => {
    expect(search(typed).prints.slice(0, 12)).toContain(slug);
  });

  it('puts title matches first and needs every word', () => {
    expect(search('joker').prints).toEqual(['joker', 'knight-and-joker', 'joker-close']);
    const anime = demoProducts.filter((product) => isListed(product) && product.collections.includes('anime')).map(({ slug }) => slug);
    expect(search('anime').prints.sort()).toEqual(anime.toSorted());
    expect(search('messi ronaldo').prints).toEqual([]);
    expect(search('yellow').prints).toContain('boss');
    expect(search('zebra')).toEqual({ prints: [], walls: [] });
  });

  it('finds every poster of a star by any of their names', () => {
    const all = demoProducts.filter((product) => isListed(product) && product.collections.includes('vijay')).map(({ slug }) => slug);
    expect(all.length).toBeGreaterThan(30);
    for (const typed of ['vijay', 'Thalapathy', 'விஜய்']) expect(search(typed).prints.sort()).toEqual(all.toSorted());
  });

  it('finds walls by name and by code', () => {
    expect(search('PITLANE').walls).toEqual(['pit-lane']);
    expect(search('mini').walls).toEqual(['mini-grid']);
    expect(search('straw hats').walls).toEqual(['straw-hats']);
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
    const link = new URL(shopLink(filters, 'cinema'), 'https://x.test');
    expect(link.pathname).toBe('/collections/cinema');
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
    ['kratos', 'a4', 'pit-lane', ['kratos', 'porsche-racing', 'cr7'], 0],
    ['isai', 'a3', 'double-feature', ['isai', 'smoke'], 0],
    ['cr7', 'a4', 'pit-lane', ['with-great-responsibility', 'porsche-racing', 'cr7'], 2],
  ] as const)('hangs %s in %s', (design, size, slug, designs, selected) => {
    expect(open(design, size)).toMatchObject({ wall: { slug }, designs, selected, missing: 0 });
  });

  it('takes another wall when the design already hangs there in another size', () => {
    expect(open('porsche-racing', 'a4').wall.slug).not.toBe('pit-lane');
  });

  it('takes the smallest wall, and never hangs a design twice or in a size it is not sold in', () => {
    expect(open('hulk', 'a6').wall.slug).toBe('mini-grid');
    for (const { slug, sizes } of demoProducts.filter((product) => isListed(product) && hangs(product))) {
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
    addPoster('kratos', 'a4');
    addPoster('kratos', 'a4');
    addPoster('kratos', 'a3');
    const { items } = useBag.getState();
    expect(items).toMatchObject([
      { design: 'kratos', size: 'a4', quantity: 2 },
      { design: 'kratos', size: 'a3', quantity: 1 },
    ]);
    expect(countBag(items)).toBe(3);
    setQuantity(items[0]!.id, 1000);
    expect(useBag.getState().items[0]).toMatchObject({ quantity: MOST_OF_ONE });
    expect(bagSchema.safeParse(useBag.getState().items).success).toBe(true);
  });

  it('sets aside a design that is not sold in that size', () => {
    const poster = { id: 'a', kind: 'poster' as const, design: 'virat-kohli-amber', quantity: 1 };
    const { groups, gone } = readBag([{ ...poster, size: 'a4' }, { ...poster, size: 'a3' }], demoWalls, demoProducts, []);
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
          items: [{ id: 'a', kind: 'poster', design: 'hulk', size: 'a6', quantity }],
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
