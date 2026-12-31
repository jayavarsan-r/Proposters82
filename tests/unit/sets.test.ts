import { describe, expect, it } from 'vitest';
import { demoShopData } from '~/data/demo';
import { publicPages } from '~/data/public-pages';
import { rupees } from '~/domain/money';
import { writeOrderMessage } from '~/domain/order-message';
import { quoteBag, type BagLine } from '~/domain/pricing';
import { searchCatalogue } from '~/domain/search';
import { fullTitle, partsOf, pictureName, setsLike, sheetsText, shortTitle, toCard } from '~/domain/sets';
import { bagSchema, countBag, hasPhotos, photosFor, readBag, type BagItem } from '~/lib/bag';
import { photoUses } from '~/lib/photo-uses';
import { prepareOrder } from '~/orders/prepare.server';

const sets = await demoShopData.sets();
const rules = await demoShopData.rules();
const cards = sets.map(toCard);
const garage = sets.find(({ slug }) => slug === 'sample-garage-wall')!;
const peak = sets.find(({ slug }) => slug === 'sample-peak-split-2-a3')!;
const item = (set: string, quantity = 1): BagItem => ({ id: set, kind: 'set', set, quantity });
const line = (set: typeof garage, quantity = 1): BagLine => ({ kind: 'set', set, quantity });

describe('split posters and wall collections in the shop', () => {
  it('says what is in one', () => {
    expect(sheetsText(garage)).toBe('4 A4 and 2 A6 prints');
    expect(partsOf(garage)).toEqual({ centre: { size: 'a4', sheets: 2 }, around: { a3: 0, a4: 2, a6: 2 } });
    expect([shortTitle(peak), fullTitle(peak), fullTitle(garage)]).toEqual(['Sample Peak', 'Sample Peak - 2 Sheet Split Poster (A3)', 'Sample Garage wall collection']);
    expect(garage.pictures.map(({ alt }) => pictureName(alt, garage.title))).toEqual(['The whole set', 'On a wall', 'How to place it']);
    // In a list it hangs on a wall
    expect(toCard(garage).image.small).toBe(garage.pictures[1]!.small);
    expect(setsLike(garage, sets).map(({ slug }) => slug)).toEqual(['sample-racer-split-4-a4', 'sample-cinema-wall']);
  });

  it('has one price, whatever is in it, and is never too few A6 prints', () => {
    expect(quoteBag([line(garage, 2)], 'delivery', rules)).toMatchObject({ prints: rupees(658), delivery: 0, blockers: [], canAddPhotos: true });
    expect(quoteBag([line(garage)], 'delivery', rules)).toMatchObject({ knownTotal: rupees(329 + 49), blockers: [] });
    expect(quoteBag([line(peak)], 'delivery', rules).blockers).toEqual([{ reason: 'belowMinimumOrder', addMore: rupees(10) }]);
    expect(quoteBag([line(peak)], 'pickup', rules).blockers).toEqual([]);
    // Its A6 prints do not make up for single ones either
    expect(quoteBag([line(garage), { kind: 'poster', size: 'a6', quantity: 4 }], 'pickup', rules).blockers).toEqual([{ reason: 'piecesShort', item: 'a6', addMore: 2 }]);
  });

  it('lives in the bag as its address and a number', () => {
    const items = bagSchema.parse([item(garage.slug, 2), item('gone')]);
    expect(countBag(items)).toBe(3);
    const { groups, gone } = readBag(items, [], [], cards);
    expect(groups).toMatchObject([{ kind: 'set', set: { title: 'Sample Garage' }, line: { quantity: 2 } }]);
    expect(gone).toEqual([item('gone')]);
    expect([hasPhotos(items), photosFor(items[0]!, []), photoUses(groups, [], []).size]).toEqual([false, [], 0]);
  });

  it('is named in the message, and counted when there is much else', () => {
    const say = (lines: BagLine[]) => writeOrderMessage({ reference: 'PP-7K2M9Q', lines, quote: quoteBag(lines, 'pickup', rules), handover: 'pickup' });
    expect(say([line(garage), line(peak), line(garage)])).toContain(`I'd like 2 × Sample Garage wall collection and Sample Peak - 2 Sheet Split Poster (A3), reference PP-7K2M9Q.`);
    expect(say([line(garage), line(peak), { kind: 'poster', size: 'a4', quantity: 1 }, { kind: 'strip', quantity: 3 }])).toContain(`I'd like 2 sets, 1 print and 3 photo strips, `);
  });

  it('can be ordered at the price of the shop only', async () => {
    const order = (shownTotal: number, set = garage.slug) =>
      prepareOrder({ items: [item(set)], handover: 'pickup', firstName: 'Kavya', pin: '', shownTotal: rupees(shownTotal) }, demoShopData);
    expect(await order(329)).toMatchObject({ status: 'ready' });
    expect(await order(1)).toMatchObject({ status: 'priceChanged', quote: { knownTotal: rupees(329) } });
    expect(await order(329, 'gone')).toMatchObject({ status: 'refused' });
  });

  it('is found by its name, theme, kind and code, and has a page', async () => {
    const find = (query: string) => searchCatalogue(query, { products: [], collections: [], walls: [], sets: cards }).sets.map(({ slug }) => slug);
    expect(find('garage')).toEqual(['sample-garage-wall']);
    expect(find('cars split')).toEqual(['sample-racer-split-4-a4']);
    expect(find('col-demo-2')).toEqual(['sample-cinema-wall']);
    expect(find('')).toEqual([]);
    expect(await publicPages(demoShopData)).toEqual(expect.arrayContaining(['/sets', '/sets/sample-garage-wall', '/sets/sample-peak-split-2-a3']));
  });
});
