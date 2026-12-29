import { sizeMm, type Size } from './units';

/** Finished sizes from the contract, section 3. Do not change without a new sample print. */
export const FINISHED = {
  a3: sizeMm(297, 420),
  a4: sizeMm(210, 297),
  a6: sizeMm(105, 148.5),
  card: sizeMm(54.6, 77.75),
  cardPhoto: sizeMm(46.6, 62),
  stripWide: sizeMm(42.2, 140),
  stripSlim: sizeMm(25.2, 140),
  calendarCard: sizeMm(104.7, 115.9),
  sheet: sizeMm(330.2, 482.6),
} as const satisfies Record<string, Size>;

/** Poster paper sizes that can hang on a wall. */
export type PosterSize = 'a3' | 'a4' | 'a6';

export const POSTER_LABEL: Record<PosterSize, string> = { a3: 'A3', a4: 'A4', a6: 'A6' };

export const PRINT_DPI = 300;

/**
 * Pixel sizes of the print files. These are the contract's figures, kept as a table instead of
 * worked out: the card photo is 733 px tall there, while 62 mm at 300 DPI rounds to 732.
 */
export const PRINT_PIXELS: Record<keyof typeof FINISHED, readonly [number, number]> = {
  sheet: [3900, 5700],
  a3: [3508, 4961],
  a4: [2480, 3508],
  a6: [1240, 1754],
  card: [645, 918],
  cardPhoto: [550, 733],
  stripWide: [498, 1654],
  stripSlim: [298, 1654],
  calendarCard: [1237, 1369],
};

/** Borders on the upright Polaroid-style card. The caption goes in the bottom one. */
export const CARD_BORDER = { side: 400, top: 360, bottom: 1215 } as const;

/** Starting template for the strip on sale: four photos and a caption. */
export const STRIP_WIDE = {
  photo: sizeMm(36.2, 28),
  photos: 4,
  side: 300,
  top: 300,
  gap: 300,
  bottom: 1600,
} as const;
