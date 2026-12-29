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
  /** Rows from top to bottom, each from left to right. Prints are centred in their row. */
  rows: readonly (readonly PosterSize[])[];
  defaultGap: Gap;
  /** Taken off the separate print prices while the sizes stay as designed. */
  setSaving: Paise;
  /** Product slugs in slot order. */
  defaultDesigns: readonly string[];
  /** A 1200 × 630 JPG for link previews. */
  shareImage: string | null;
}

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
    const sizes = row.map((size) => FINISHED[size]);
    return {
      row,
      width: sum(sizes.map((size) => size.width)) + gap * (row.length - 1),
      height: Math.max(...sizes.map((size) => size.height)),
    };
  });
  const width = Math.max(...measured.map((row) => row.width));
  const prints: PlacedPrint[] = [];
  let top = 0;
  for (const { row, width: rowWidth, height: rowHeight } of measured) {
    let left = Math.floor((width - rowWidth) / 2);
    for (const size of row) {
      const paper = FINISHED[size];
      prints.push({ size, ...paper, x: left, y: top + Math.floor((rowHeight - paper.height) / 2) });
      left += paper.width + gap;
    }
    top += rowHeight + gap;
  }
  return { size: { width, height: top - gap }, prints };
}

export const slotSizes = (template: WallTemplate): PosterSize[] => template.rows.flat();

/** "1 A3 and 2 A4 prints" */
export function countSizes(sizes: readonly PosterSize[]): string {
  const parts = (['a3', 'a4', 'a6'] as const).flatMap((size) => {
    const count = sizes.filter((other) => other === size).length;
    return count ? `${count} ${POSTER_LABEL[size]}` : [];
  });
  return `${parts.join(' and ')} print${sizes.length === 1 ? '' : 's'}`;
}
