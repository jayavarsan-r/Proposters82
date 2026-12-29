import { mm, type Hmm, type Size } from './units';

/** What the wall is going above. Prints can hang anywhere inside its width and height. */
export type Over = 'desk' | 'bed' | 'sofa' | 'door' | 'wall';

export interface Space extends Size {
  over: Over;
}

/**
 * Common sizes, only as a start: the customer can change both numbers. A door is different, because
 * prints hang on it and not above it.
 */
export const SPACES: Record<Over, { label: string; width: Hmm; height: Hmm }> = {
  desk: { label: 'Study desk', width: mm(900), height: mm(800) },
  bed: { label: 'Single bed', width: mm(900), height: mm(800) },
  sofa: { label: 'Sofa', width: mm(1800), height: mm(1000) },
  door: { label: 'Door', width: mm(750), height: mm(1900) },
  wall: { label: 'Plain wall', width: mm(1500), height: mm(1200) },
};

export const SMALLEST_SPACE = mm(200);
export const LARGEST_SPACE = mm(5000);

export const makeSpace = (over: Over): Space => ({
  over,
  width: SPACES[over].width,
  height: SPACES[over].height,
});

export const DEFAULT_SPACE = makeSpace('desk');

export const isSpaceLength = (value: number): boolean =>
  Number.isInteger(value) && value >= SMALLEST_SPACE && value <= LARGEST_SPACE;
