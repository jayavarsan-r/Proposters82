import { findGaps, readingOrder, type GapBetween } from './arrange';
import { POSTER_LABEL } from './sizes';
import type { Hmm, Size } from './units';
import type { PlacedPrint, WallLayout } from './walls';

export interface GuideStep extends PlacedPrint {
  number: number;
  title: string;
  label: string;
}

export interface HangingGuide {
  size: Size;
  /** In the order to hang them. x and y are measured from the starting point, the top left of the set. */
  steps: GuideStep[];
  /** The one gap used everywhere, or null when they differ and `gaps` has to be read. */
  sameGap: Hmm | null;
  gaps: GapBetween[];
}

/** Everything the hanging guide says, worked out from where the prints hang. */
export function makeGuide({ size, prints }: WallLayout, titles: readonly string[]): HangingGuide {
  const gaps = findGaps(prints).filter((gap) => gap.size > 0);
  const [first] = gaps;
  return {
    size,
    steps: readingOrder(prints).map((index, step) => ({
      ...prints[index]!,
      number: step + 1,
      title: titles[index]!,
      label: POSTER_LABEL[prints[index]!.size],
    })),
    sameGap: first && gaps.every((gap) => gap.size === first.size) ? first.size : null,
    gaps,
  };
}
