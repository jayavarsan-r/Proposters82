import { mm, type Hmm, type Size } from './units';

/** What the wall is going above. Prints can hang anywhere inside its width and height. */
export type Over = 'desk' | 'bed' | 'sofa' | 'door' | 'wall';

export interface Space extends Size {
  over: Over;
  /** The customer measured this wall. Without it the size is our guess, and may grow with the posters. */
  fixed?: true | undefined;
}

interface SpaceKind extends Size {
  label: string;
  /** Kept free under a ready wall, for what stands there: a screen, a pillow, someone's head. */
  clear: Hmm;
}

/**
 * Common sizes, only as a start: the customer can change both numbers. A door is different, because
 * prints hang on it and not above it.
 */
export const SPACES: Record<Over, SpaceKind> = {
  desk: { label: 'Study desk', width: mm(900), height: mm(900), clear: mm(395) },
  bed: { label: 'Single bed', width: mm(900), height: mm(900), clear: mm(250) },
  sofa: { label: 'Sofa', width: mm(1800), height: mm(1000), clear: mm(250) },
  door: { label: 'Door', width: mm(750), height: mm(1900), clear: 0 },
  wall: { label: 'Plain wall', width: mm(1500), height: mm(1200), clear: 0 },
};

export const SMALLEST_SPACE = mm(200);
export const LARGEST_SPACE = mm(5000);

/** The usual size, made taller when a tall set needs it. The width is never changed: it has to fit. */
export function makeSpace(over: Over, set: Size = { width: 0, height: 0 }): Space {
  const { width, height, clear } = SPACES[over];
  const wholeCm = Math.ceil((set.height + clear) / 1000) * 1000;
  return { over, width, height: clear > 0 ? Math.max(height, wholeCm) : height };
}

export const isSpaceLength = (value: number): boolean =>
  Number.isInteger(value) && value >= SMALLEST_SPACE && value <= LARGEST_SPACE;
