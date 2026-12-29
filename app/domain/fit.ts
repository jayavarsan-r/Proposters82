import { formatCm, type Hmm, type Size } from './units';

export type FitResult =
  | { fits: true; freeEachSide: Hmm; freeTopAndBottom: Hmm | null }
  | { fits: false; tooWideBy: Hmm; tooTallBy: Hmm };

/** Does a set fit the space? The height is optional: above a desk only the width matters. */
export function checkFit(set: Size, space: { width: Hmm; height?: Hmm }): FitResult {
  const spareWidth = space.width - set.width;
  const spareHeight = space.height === undefined ? null : space.height - set.height;
  if (spareWidth < 0 || (spareHeight !== null && spareHeight < 0)) {
    return {
      fits: false,
      tooWideBy: Math.max(0, -spareWidth),
      tooTallBy: Math.max(0, -(spareHeight ?? 0)),
    };
  }
  return {
    fits: true,
    freeEachSide: Math.floor(spareWidth / 2),
    freeTopAndBottom: spareHeight === null ? null : Math.floor(spareHeight / 2),
  };
}

/** Plain words, for example "Fits, with 5.15 cm free on each side" or "0.1 cm too wide". */
export function describeFit(result: FitResult): string {
  if (result.fits) return `Fits, with ${formatCm(result.freeEachSide)} cm free on each side`;
  const problems = [
    result.tooWideBy > 0 && `${formatCm(result.tooWideBy)} cm too wide`,
    result.tooTallBy > 0 && `${formatCm(result.tooTallBy)} cm too tall`,
  ].filter(Boolean);
  return problems.join(' and ');
}
