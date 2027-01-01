import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { hangs, isListed, type Product } from '~/domain/catalogue';
import { countCopies } from '~/domain/photo-prints';
import type { BagLine } from '~/domain/pricing';
import type { SetCard } from '~/domain/sets';
import type { PosterSize } from '~/domain/sizes';
import { hangsWell, MOST_PRINTS, sizesOf } from '~/domain/arrange';
import { isSpaceLength, LARGEST_SPACE, SPACES, type Over } from '~/domain/space';
import { findWall, GAPS, type WallTemplate } from '~/domain/walls';
import { newId } from './new-id';
import { cutOf, findDesign } from './own-photos';
import {
  addOnItemSchema,
  calendarItemSchema,
  cardsItemSchema,
  MOST_OF_ONE,
  photoLine,
  photosOf,
  requestItemSchema,
  stripItemSchema,
  type NewPhotoItem,
  type PhotoItem,
} from './photo-items';

export { MOST_OF_ONE };

const id = z.string().min(1).max(40);
const slug = z.string().max(80);

const place = z.int().min(0).max(LARGEST_SPACE);
const freePrintSchema = z.object({ design: slug, size: z.enum(['a3', 'a4', 'a6']), x: place, y: place });
const spaceSchema = z.object({
  over: z.enum(Object.keys(SPACES) as [Over, ...Over[]]),
  width: z.int().refine(isSpaceLength),
  height: z.int().refine(isSpaceLength),
  fixed: z.literal(true).optional(),
});

/** What the bag remembers. There is no price here, so a changed one can never be missed. */
const wallItemSchema = z.object({
  id,
  kind: z.literal('wall'),
  wall: slug,
  /** The version it was made from. Left out for the first one. */
  version: z.int().min(2).max(100_000).optional(),
  gap: z.literal([...GAPS]),
  designs: z.array(slug).min(1).max(40),
  /** Where each print hangs, once the customer arranged them. In the order of `designs`. */
  free: z.array(freePrintSchema).max(MOST_PRINTS).optional(),
  space: spaceSchema.optional(),
  /** The posters line up by themselves when this wall is edited again. */
  tidy: z.literal(true).optional(),
});
const posterItemSchema = z.object({
  id,
  kind: z.literal('poster'),
  design: slug,
  size: z.enum(['a3', 'a4', 'a6']),
  quantity: z.int().min(1).max(MOST_OF_ONE),
});
/** A split poster or a wall collection. */
const setItemSchema = z.object({ id, kind: z.literal('set'), set: slug, quantity: z.int().min(1).max(MOST_OF_ONE) });
export const bagItemSchema = z.discriminatedUnion('kind', [
  wallItemSchema,
  posterItemSchema,
  setItemSchema,
  cardsItemSchema,
  addOnItemSchema,
  stripItemSchema,
  calendarItemSchema,
  requestItemSchema,
]);
export const bagSchema = z.array(bagItemSchema).max(50);

export type BagItem = z.infer<typeof bagItemSchema>;
export type WallItem = z.infer<typeof wallItemSchema>;
export type PosterItem = z.infer<typeof posterItemSchema>;
export type SetItem = z.infer<typeof setItemSchema>;
type NewItem = Omit<WallItem, 'id'> | Omit<PosterItem, 'id'> | Omit<SetItem, 'id'> | NewPhotoItem;

interface Bag {
  items: BagItem[];
  add: (item: NewItem) => void;
  /** Adds prints of one design. The same design in the same size becomes a higher quantity. */
  addPoster: (design: string, size: PosterSize, quantity?: number) => void;
  /** Adds a set once more. */
  addSet: (set: string) => void;
  setQuantity: (id: string, quantity: number) => void;
  /** Keeps the item's place in the bag. Adds it if it was removed meanwhile. */
  replace: (id: string, item: NewItem) => void;
  remove: (id: string) => void;
}

const limit = (quantity: number) => Math.min(MOST_OF_ONE, Math.max(1, quantity));

export const useBag = create<Bag>()(
  persist(
    (set) => ({
      items: [],
      add: (item) => set(({ items }) => ({ items: [...items, { ...item, id: newId() }] })),
      addPoster: (design, size, quantity = 1) =>
        set(({ items }) => {
          const same = (item: BagItem): item is PosterItem =>
            item.kind === 'poster' && item.design === design && item.size === size;
          return {
            items: items.some(same)
              ? items.map((item) =>
                  same(item) ? { ...item, quantity: limit(item.quantity + quantity) } : item,
                )
              : [...items, { id: newId(), kind: 'poster', design, size, quantity: limit(quantity) }],
          };
        }),
      addSet: (slug) =>
        set(({ items }) => {
          const same = (item: BagItem): item is SetItem => item.kind === 'set' && item.set === slug;
          return {
            items: items.some(same)
              ? items.map((item) => (same(item) ? { ...item, quantity: limit(item.quantity + 1) } : item))
              : [...items, { id: newId(), kind: 'set', set: slug, quantity: 1 }],
          };
        }),
      setQuantity: (id, quantity) =>
        set(({ items }) => ({
          items: items.map((item) =>
            item.id === id && 'quantity' in item ? { ...item, quantity: limit(quantity) } : item,
          ),
        })),
      replace: (id, item) =>
        set(({ items }) => ({
          items: items.some((old) => old.id === id)
            ? items.map((old) => (old.id === id ? { ...item, id } : old))
            : [...items, { ...item, id }],
        })),
      remove: (id) => set(({ items }) => ({ items: items.filter((item) => item.id !== id) })),
    }),
    {
      name: 'pp-bag',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ items }) => ({ items }),
      merge: (saved, current) => {
        const items = bagSchema.safeParse((saved as { items?: unknown } | undefined)?.items);
        return { ...current, items: items.success ? items.data : [] };
      },
    },
  ),
);

/** Pieces of paper, where a wall counts as one thing. */
export const countBag = (items: readonly BagItem[]) =>
  items.reduce((total, item) => {
    if (item.kind === 'cards' || item.kind === 'addOn') return total + countCopies(item.cards);
    return total + ('quantity' in item ? item.quantity : 1);
  }, 0);

export interface WallGroup {
  kind: 'wall';
  item: WallItem;
  template: WallTemplate;
  prints: Product[];
  line: BagLine;
}
export interface PosterGroup {
  kind: 'poster';
  item: PosterItem;
  product: Product;
  line: BagLine;
}
export interface SetGroup {
  kind: 'set';
  item: SetItem;
  set: SetCard;
  line: BagLine;
}
export interface PhotoGroup {
  kind: 'photos';
  item: PhotoItem;
  line: BagLine;
}
export type BagGroup = WallGroup | PosterGroup | SetGroup | PhotoGroup;

/**
 * Matches the bag to the catalogue. A wall or design that has gone puts the item in `gone`, and so
 * does a free wall that cannot hang: the server reads bags with this too. `walls` holds the older versions
 * as well.
 */
export function readBag(
  items: readonly BagItem[],
  walls: readonly WallTemplate[],
  products: readonly Product[],
  sets: readonly SetCard[],
): { groups: BagGroup[]; gone: BagItem[] } {
  const groups: BagGroup[] = [];
  const gone: BagItem[] = [];
  const findPrint = (design: string | undefined, size: PosterSize) => {
    const product = findDesign(design, products);
    return product?.sizes.includes(size) ? product : undefined;
  };

  for (const item of items) {
    if (item.kind === 'poster') {
      const { size, quantity } = item;
      const product = findPrint(item.design, size);
      if (product && isListed(product)) groups.push({ kind: 'poster', item, product, line: { kind: 'poster', size, quantity, ...(product.prices && { design: product }) } });
      else gone.push(item);
      continue;
    }
    if (item.kind === 'set') {
      const set = sets.find(({ slug }) => slug === item.set);
      if (set) groups.push({ kind: 'set', item, set, line: { kind: 'set', set, quantity: item.quantity } });
      else gone.push(item);
      continue;
    }
    if (item.kind !== 'wall') {
      groups.push({ kind: 'photos', item, line: photoLine(item) });
      continue;
    }
    const { free } = item;
    const template = findWall(item.wall, walls, item.version ?? 1);
    const sizes = template ? sizesOf(template, free) : [];
    const sound =
      !free ||
      (free.every(({ design }, slot) => design === item.designs[slot]) &&
        hangsWell(free, { width: LARGEST_SPACE, height: LARGEST_SPACE }));
    const prints = sizes.flatMap((size, slot) => findPrint(item.designs[slot], size) ?? []).filter(hangs);
    if (!template || !sound || prints.length !== sizes.length || item.designs.length !== sizes.length) {
      gone.push(item);
    } else {
      groups.push({
        kind: 'wall',
        item,
        template,
        prints,
        line: { kind: 'wall', template, sizes, designs: prints, quantity: 1, ...(free && { free: true }) },
      });
    }
  }
  return { groups, gone };
}

/** A6 posters in the bag, alone and on walls. They start at a few pieces. Those in sets do not count for that. */
export const countA6 = (items: readonly BagItem[], walls: readonly WallTemplate[]): number =>
  items.reduce((total, item) => {
    if (item.kind === 'poster') return total + (item.size === 'a6' ? item.quantity : 0);
    const wall = item.kind === 'wall' && findWall(item.wall, walls, item.version ?? 1);
    return wall ? total + sizesOf(wall, item.free).filter((size) => size === 'a6').length : total;
  }, 0);

/** Prints that are bigger than their file was made for. The shop checks these before printing. */
export const countEnlarged = (groups: readonly BagGroup[]): number =>
  groups.reduce((total, group) => {
    if (group.kind === 'photos' || group.kind === 'set') return total;
    if (group.kind === 'poster') {
      return total + (group.product.enlarged?.includes(group.item.size) ? group.item.quantity : 0);
    }
    const sizes = sizesOf(group.template, group.item.free);
    return total + group.prints.filter((product, slot) => product.enlarged?.includes(sizes[slot]!)).length;
  }, 0);

/** Does the bag need a photo from the customer? Then they confirm that it may be printed. */
export const hasPhotos = (items: readonly BagItem[]): boolean =>
  items.some((item) => {
    if (item.kind === 'poster') return cutOf(item.design) !== null;
    if (item.kind === 'wall') return item.designs.some((design) => cutOf(design) !== null);
    if (item.kind === 'set') return false;
    return photosOf(item).length > 0;
  });

/** The photos an item needs from the photo box. Null stands for a poster whose photo is not there. */
export function photosFor(item: BagItem, cuts: readonly { id: string; photo: string }[]): (string | null)[] {
  if (item.kind === 'set') return [];
  if (item.kind !== 'poster' && item.kind !== 'wall') return photosOf(item);
  const designs = item.kind === 'poster' ? [item.design] : item.designs;
  return designs.flatMap((design) => {
    const cut = cutOf(design);
    return cut === null ? [] : [cuts.find(({ id }) => id === cut)?.photo ?? null];
  });
}
