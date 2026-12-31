import type { Product } from '~/domain/catalogue';
import { priceWall, type ShopRules, type WallPrice } from '~/domain/pricing';
import { POSTER_SIZES, type PosterSize } from '~/domain/sizes';
import { tidyWalls } from '~/domain/tidy';
import { slotSizes, type WallTemplate } from '~/domain/walls';
import type { WallItem } from './bag';
import { startingWall, type WallState } from './wall-link';

/** The designs of a ready wall, in its own order. */
export const printsOf = (wall: WallTemplate, products: readonly Product[]): Product[] =>
  wall.defaultDesigns.flatMap((slug) => products.find((product) => product.slug === slug) ?? []);

/** One picture over all its sheets. These have a page of their own, and are left out of the combo packs. */
export const isSplit = (wall: WallTemplate, products: readonly Product[]): boolean =>
  wall.pack === true && printsOf(wall, products).every(({ sheet }) => sheet);

export interface PackChoice {
  /** Every poster in this size. Null for the pack as it was made. */
  size: PosterSize | null;
  price: WallPrice;
}

/** The pack as made, and in each other size that all its designs come in and the shop sells so few of. */
export function packChoices(pack: WallTemplate, prints: readonly Product[], rules: ShopRules): PackChoice[] {
  const made = slotSizes(pack);
  const others = POSTER_SIZES.filter(
    (size) =>
      made.some((other) => other !== size) &&
      prints.every((product) => product.sizes.includes(size)) &&
      (size !== 'a6' || prints.length >= rules.minimumPieces.a6),
  );
  return [
    { size: null, price: priceWall(pack, made, rules, prints) },
    ...others.map((size) => ({ size, price: priceWall(pack, made.map(() => size), rules, prints) })),
  ];
}

/** The pack on a wall, as the studio opens it. In another size it is arranged again. */
export function packWall(pack: WallTemplate, size: PosterSize | null): WallState {
  const start = startingWall(pack);
  if (size === null) return start;
  const [look] = tidyWalls(pack.defaultDesigns.map((design) => ({ design, size })), start.gap, start.space);
  return look ? { ...start, selected: -1, free: look.prints, space: look.space } : start;
}

/** A wall as the bag stores it. */
export const toBagItem = (wall: WallTemplate, { designs, gap, free, space, tidy }: WallState): Omit<WallItem, 'id'> => ({
  kind: 'wall',
  wall: wall.slug,
  ...(wall.version && { version: wall.version }),
  gap,
  designs: [...designs],
  space,
  ...(free && { free: [...free], ...(tidy && { tidy: true as const }) }),
});
