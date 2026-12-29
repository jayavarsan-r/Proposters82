import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Product } from '~/domain/catalogue';
import type { BagLine } from '~/domain/pricing';
import { GAPS, slotSizes, type WallTemplate } from '~/domain/walls';

/** What the bag remembers. There is no price here, so a changed one can never be missed. */
export const bagItemSchema = z.object({
  id: z.string().min(1).max(40),
  kind: z.literal('wall'),
  wall: z.string().max(80),
  gap: z.literal([...GAPS]),
  designs: z.array(z.string().max(80)).min(1).max(40),
});
export const bagSchema = z.array(bagItemSchema).max(50);

export type BagItem = z.infer<typeof bagItemSchema>;
type NewItem = Omit<BagItem, 'id'>;

interface Bag {
  items: BagItem[];
  add: (item: NewItem) => void;
  /** Keeps the item's place in the bag. Adds it if it was removed meanwhile. */
  replace: (id: string, item: NewItem) => void;
  remove: (id: string) => void;
}

/** crypto.randomUUID needs HTTPS, which a phone on the shop's Wi-Fi test address does not have. */
const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('');

export const useBag = create<Bag>()(
  persist(
    (set) => ({
      items: [],
      add: (item) => set(({ items }) => ({ items: [...items, { ...item, id: newId() }] })),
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

export interface BagGroup {
  item: BagItem;
  template: WallTemplate;
  prints: Product[];
  line: BagLine;
}

/** Matches the bag to the catalogue. A wall or design that has gone puts the item in `gone`. */
export function readBag(
  items: readonly BagItem[],
  walls: readonly WallTemplate[],
  products: readonly Product[],
): { groups: BagGroup[]; gone: BagItem[] } {
  const groups: BagGroup[] = [];
  const gone: BagItem[] = [];
  for (const item of items) {
    const template = walls.find(({ slug }) => slug === item.wall);
    const sizes = template ? slotSizes(template) : [];
    const prints = sizes.flatMap(
      (size, slot) =>
        products.find(({ slug, sizes: sold }) => slug === item.designs[slot] && sold.includes(size)) ?? [],
    );
    if (!template || prints.length !== sizes.length || item.designs.length !== sizes.length) {
      gone.push(item);
    } else {
      groups.push({ item, template, prints, line: { kind: 'wall', template, sizes, quantity: 1 } });
    }
  }
  return { groups, gone };
}
