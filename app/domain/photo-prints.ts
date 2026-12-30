import type { Hmm } from './units';

export const LONGEST_CAPTION = 30;
export const PHOTOS_ON_STRIP = 4;
export const PHOTOS_IN_ADD_ON = 4;

const count = (many: number, one: string) => `${many} ${many === 1 ? one : `${one}s`}`;

export const countCopies = (cards: readonly { copies: number }[]): number =>
  cards.reduce((total, { copies }) => total + copies, 0);

/** Pieces, not photos: that is what gets cut and counted. */
export const describeCards = (cards: readonly { copies: number }[]): string =>
  `${count(countCopies(cards), 'print')} from ${count(cards.length, 'photo')}`;

export const describeStrips = (strips: number): string =>
  `${count(strips, 'strip')}, ${PHOTOS_ON_STRIP} photos${strips === 1 ? '' : ' each'}`;

const LARGEST_LETTERS = 480;
/** How wide a letter is, as a part of its height. A little on the wide side, to be safe. */
const letterWidth = (letter: string) => (/[\u0020-\u024f]/.test(letter) ? 0.56 : /\p{M}/u.test(letter) ? 0.35 : /[\u0b80-\u0bff]/.test(letter) ? 0.85 : 1.2);

/** The size of a caption's letters: 4.8 mm, and less when it would run off the paper. */
export function captionHeight(caption: string, width: Hmm): Hmm {
  const wide = [...caption].reduce((sum, letter) => sum + letterWidth(letter), 0);
  return Math.min(LARGEST_LETTERS, Math.floor(width / Math.max(wide, 1)));
}
