import type { Paise } from './money';
import { FINISHED, POSTER_LABEL, type PosterSize } from './sizes';
import type { Hmm, Size } from './units';

export const GAPS = [2000, 4000, 6000] as const satisfies readonly Hmm[];
export type Gap = (typeof GAPS)[number];

export interface WallTemplate {
  slug: string;
  /** What a customer types in search, such as PITLANE. */
  code: string;
  name: string;
  /**
   * Rows from top to bottom, each from left to right. A list inside a row is a stack: prints hung one
   * above the other. Everything is centred in its row.
   */
  rows: readonly (readonly (PosterSize | readonly PosterSize[])[])[];
  defaultGap: Gap;
  /** Taken off the separate print prices while the sizes stay as designed. */
  setSaving: Paise;
  /** Product slugs in slot order. */
  defaultDesigns: readonly string[];
  /** A 1200 × 630 JPG for link previews. */
  shareImage: string | null;
  /** The collection it belongs to, and whose page shows it. */
  theme?: string;
  /** A small set for one theme at a set price, sold as a combo pack. */
  pack?: true;
  /** Counts up each time the owner publishes a change. Left out for the first one. */
  version?: number;
}

/** A wall that starts with nothing on it. It is not in the shop's list, and only holds free prints. */
export const EMPTY_WALL: WallTemplate = {
  slug: 'empty',
  code: '',
  name: 'Your wall',
  rows: [],
  defaultGap: 4000,
  setSaving: 0,
  defaultDesigns: [],
  shareImage: null,
};

/** The wall as it is sold now, or one certain version of it. */
export const findWall = (slug: string, walls: readonly WallTemplate[], version?: number): WallTemplate | undefined =>
  slug === EMPTY_WALL.slug
    ? EMPTY_WALL
    : walls.find((wall) => wall.slug === slug && (version === undefined || (wall.version ?? 1) === version));

export interface PlacedPrint {
  size: PosterSize;
  /** Measured from the top left of the set. */
  x: Hmm;
  y: Hmm;
  width: Hmm;
  height: Hmm;
}

export interface WallLayout {
  size: Size;
  prints: PlacedPrint[];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Works out where every print hangs. Positions are always derived, never stored. */
export function layoutWall(rows: WallTemplate['rows'], gap: Gap): WallLayout {
  const measured = rows.map((row) => {
    const stacks = row.map((place) => {
      const sizes = typeof place === 'string' ? [place] : place;
      return {
        sizes,
        width: Math.max(...sizes.map((size) => FINISHED[size].width)),
        height: sum(sizes.map((size) => FINISHED[size].height)) + gap * (sizes.length - 1),
      };
    });
    return {
      stacks,
      width: sum(stacks.map((stack) => stack.width)) + gap * (row.length - 1),
      height: Math.max(...stacks.map((stack) => stack.height)),
    };
  });
  const width = Math.max(...measured.map((row) => row.width));
  const prints: PlacedPrint[] = [];
  let top = 0;
  for (const { stacks, width: rowWidth, height: rowHeight } of measured) {
    let left = Math.floor((width - rowWidth) / 2);
    for (const stack of stacks) {
      let y = top + Math.floor((rowHeight - stack.height) / 2);
      for (const size of stack.sizes) {
        const paper = FINISHED[size];
        prints.push({ size, ...paper, x: left + Math.floor((stack.width - paper.width) / 2), y });
        y += paper.height + gap;
      }
      left += stack.width + gap;
    }
    top += rowHeight + gap;
  }
  return { size: { width, height: top - gap }, prints };
}

export const slotSizes = (template: WallTemplate): PosterSize[] => template.rows.flat(2);

/** "1 A3 and 2 A4 prints", "1 A3, 4 A4 and 8 A6 prints" */
export function countSizes(sizes: readonly PosterSize[]): string {
  const parts = (['a3', 'a4', 'a6'] as const).flatMap((size) => {
    const count = sizes.filter((other) => other === size).length;
    return count ? `${count} ${POSTER_LABEL[size]}` : [];
  });
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
  return `${list} print${sizes.length === 1 ? '' : 's'}`;
}

interface Design {
  slug: string;
  sizes: readonly PosterSize[];
}

/**
 * Hangs one theme on the whole wall, in shop order, and no design twice. Null when the theme has too
 * few designs in the sizes this wall needs.
 */
export function fillWall(sizes: readonly PosterSize[], theme: readonly Design[]): string[] | null {
  const used = new Set<string>();
  const designs = sizes.flatMap((size) => {
    const free = theme.filter((design) => design.sizes.includes(size) && !used.has(design.slug));
    // One that comes in this size only goes first, so one that also fits elsewhere stays free
    const next = free.find((design) => design.sizes.length === 1) ?? free[0];
    if (!next) return [];
    used.add(next.slug);
    return next.slug;
  });
  return designs.length === sizes.length ? designs : null;
}

/** The size of a ready wall with the most space between its prints. */
export const widestSet = (wall: WallTemplate): Size =>
  wall.rows.length > 0 ? layoutWall(wall.rows, GAPS[GAPS.length - 1]!).size : { width: 0, height: 0 };
