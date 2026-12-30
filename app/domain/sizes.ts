import { sizeMm, type Hmm, type Size } from './units';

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

/** Biggest first. */
export const POSTER_SIZES: readonly PosterSize[] = ['a3', 'a4', 'a6'];

export const PRINT_DPI = 300;

/**
 * The fewest dots an inch for a size bigger than the design was made for. An A6 file at 300 DPI has 150
 * on A4, which is more than the shop's own A4 files have. On A3 it has 106, and that is not offered.
 */
export const ENLARGE_DPI = 140;

/** The sizes a design is sold in: the one it was made for, all smaller ones, and bigger if it is sharp enough. */
export function sizesToSell(files: readonly { madeFor: PosterSize; pixels: number }[]): {
  sizes: PosterSize[];
  enlarged: PosterSize[];
} {
  const made = Math.min(...files.map(({ madeFor }) => POSTER_SIZES.indexOf(madeFor)));
  const dpi = (size: PosterSize) =>
    Math.max(...files.map(({ pixels }) => pixels)) / (FINISHED[size].width / 2540);
  const enlarged = POSTER_SIZES.slice(0, made).filter((size) => dpi(size) >= ENLARGE_DPI);
  return { sizes: [...enlarged, ...POSTER_SIZES.slice(made)], enlarged };
}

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

/** The white parts of a photo strip. The owner can change them, and the four photos take the rest. */
export interface StripBorders {
  side: Hmm;
  top: Hmm;
  /** Between two photos. */
  gap: Hmm;
  /** The caption goes here. */
  bottom: Hmm;
}
export const STRIP_BORDERS: StripBorders = { side: 300, top: 300, gap: 300, bottom: 1600 };

/** Where the photos are on a strip, wide or slim. With the starting borders a photo is 28 mm high. */
export function stripFrames(paper: Size, { side, top, gap, bottom }: StripBorders): { photo: Size; tops: Hmm[] } {
  const photo = { width: paper.width - 2 * side, height: Math.floor((paper.height - top - bottom - 3 * gap) / 4) };
  return { photo, tops: [0, 1, 2, 3].map((space) => top + space * (photo.height + gap)) };
}
