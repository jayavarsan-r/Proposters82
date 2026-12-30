import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { hangs, isListed, type Product } from '~/domain/catalogue';
import type { BagLine } from '~/domain/pricing';
import type { PosterSize } from '~/domain/sizes';
import { hangsWell, MOST_PRINTS, sizesOf } from '~/domain/arrange';
import { isSpaceLength, LARGEST_SPACE, SPACES, type Over } from '~/domain/space';
import { findWall, GAPS, type WallTemplate } from '~/domain/walls';
import { newId } from './new-id';

/** The most of one print in one size. Bigger orders are better agreed on WhatsApp. */
export const MOST_OF_ONE = 99;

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
export const bagItemSchema = z.discriminatedUnion('kind', [wallItemSchema, posterItemSchema]);
export const bagSchema = z.array(bagItemSchema).max(50);

export type BagItem = z.infer<typeof bagItemSchema>;
export type WallItem = z.infer<typeof wallItemSchema>;
export type PosterItem = z.infer<typeof posterItemSchema>;
type NewWall = Omit<WallItem, 'id'>;

interface Bag {
  items: BagItem[];
  add: (item: NewWall) => void;
  /** Adds one print. The same design in the same size becomes a higher quantity. */
  addPoster: (design: string, size: PosterSize) => void;
  setQuantity: (id: string, quantity: number) => void;
  /** Keeps the item's place in the bag. Adds it if it was removed meanwhile. */
  replace: (id: string, item: NewWall) => void;
  remove: (id: string) => void;
}

const limit = (quantity: number) => Math.min(MOST_OF_ONE, Math.max(1, quantity));

export const useBag = create<Bag>()(
  persist(
    (set) => ({
      items: [],
      add: (item) => set(({ items }) => ({ items: [...items, { ...item, id: newId() }] })),
      addPoster: (design, size) =>
        set(({ items }) => {
          const same = (item: BagItem): item is PosterItem =>
            item.kind === 'poster' && item.design === design && item.size === size;
          return {
            items: items.some(same)
              ? items.map((item) =>
                  same(item) ? { ...item, quantity: limit(item.quantity + 1) } : item,
                )
              : [...items, { id: newId(), kind: 'poster', design, size, quantity: 1 }],
          };
        }),
      setQuantity: (id, quantity) =>
        set(({ items }) => ({
          items: items.map((item) =>
            item.id === id && item.kind === 'poster' ? { ...item, quantity: limit(quantity) } : item,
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

export const countBag = (items: readonly BagItem[]) =>
  items.reduce((total, item) => total + (item.kind === 'poster' ? item.quantity : 1), 0);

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
export type BagGroup = WallGroup | PosterGroup;

/**
 * Matches the bag to the catalogue. A wall or design that has gone puts the item in `gone`, and so
 * does a free wall that cannot hang: the server reads bags with this too.
 */
export function readBag(
  items: readonly BagItem[],
  walls: readonly WallTemplate[],
  products: readonly Product[],
): { groups: BagGroup[]; gone: BagItem[] } {
  const groups: BagGroup[] = [];
  const gone: BagItem[] = [];
  const findPrint = (design: string | undefined, size: PosterSize) =>
    products.find((product) => product.slug === design && product.sizes.includes(size));

  for (const item of items) {
    if (item.kind === 'poster') {
      const { size, quantity } = item;
      const product = findPrint(item.design, size);
      if (product && isListed(product)) groups.push({ kind: 'poster', item, product, line: { kind: 'poster', size, quantity } });
      else gone.push(item);
      continue;
    }
    const { free } = item;
    const template = findWall(item.wall, walls);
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
        line: { kind: 'wall', template, sizes, quantity: 1, ...(free && { free: true }) },
      });
    }
  }
  return { groups, gone };
}

/** Prints that are bigger than their file was made for. The shop checks these before printing. */
export const countEnlarged = (groups: readonly BagGroup[]): number =>
  groups.reduce((total, group) => {
    if (group.kind === 'poster') {
      return total + (group.product.enlarged?.includes(group.item.size) ? group.item.quantity : 0);
    }
    const sizes = sizesOf(group.template, group.item.free);
    return total + group.prints.filter((product, slot) => product.enlarged?.includes(sizes[slot]!)).length;
  }, 0);
