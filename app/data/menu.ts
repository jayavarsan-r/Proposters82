import { hangs, isListed, type Product } from '../domain/catalogue';
import { priceWall, type ShopRules } from '../domain/pricing';
import type { ShopSet } from '../domain/sets';
import { slotSizes, type WallTemplate } from '../domain/walls';
import { isSplit, printsOf } from '../lib/packs';

/** The three ways to buy several prints at once. They share one place in the menu. */
export interface SetsLink {
  to: '/packs' | '/splits' | '/sets';
  name: string;
  about: string;
  count: number;
  /** The cheapest of them, in paise. */
  from: number;
  /** One picture of a whole set on a wall, or else three posters. */
  images: string[];
}

/** Leaves out what the shop has none of. */
export function setsLinks(walls: readonly WallTemplate[], sets: readonly ShopSet[], products: readonly Product[], rules: ShopRules): SetsLink[] {
  const splits = walls.filter((wall) => isSplit(wall, products));
  const packs = walls.filter((wall) => wall.pack && !splits.includes(wall));
  const priceOf = (wall: WallTemplate) => priceWall(wall, slotSizes(wall), rules, printsOf(wall, products)).total;
  const ofKind = (kind: ShopSet['kind']) => sets.filter((set) => set.kind === kind);
  const postersOf = (wall: WallTemplate | undefined) =>
    (wall?.defaultDesigns ?? []).flatMap((slug) => products.find((product) => product.slug === slug && isListed(product) && hangs(product))?.imageSmall ?? []).slice(0, 3);
  const pictureOf = (list: readonly ShopSet[]) => list.flatMap(({ pictures }) => pictures[0]?.small ?? []).slice(0, 1);
  const link = (to: SetsLink['to'], name: string, about: string, prices: readonly number[], images: string[]): SetsLink[] =>
    prices.length > 0 ? [{ to, name, about, count: prices.length, from: Math.min(...prices), images }] : [];
  const splitPicture = pictureOf(ofKind('split'));
  return [
    ...link('/packs', 'Combo packs', 'Posters that go together. Swap any of them', packs.map(priceOf), postersOf(packs[0])),
    ...link('/splits', 'Split posters', 'One big picture on several sheets', [...splits.map(priceOf), ...ofKind('split').map(({ price }) => price)], splitPicture.length > 0 ? splitPicture : postersOf(splits[0])),
    ...link('/sets', 'Wall collections', 'A whole wall at one price, with a guide', ofKind('collection').map(({ price }) => price), pictureOf(ofKind('collection'))),
  ];
}
