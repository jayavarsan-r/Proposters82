import { placeSet } from './arrange';
import { makeSpace, type Over, type Space } from './space';
import { mm, type Hmm, type Size } from './units';

/** Prints of one size in even rows. Where they hang is measured from the top left of the space. */
export interface EvenWall {
  columns: number;
  rows: number;
  /** All of them together. */
  size: Size;
  space: Space;
  places: { x: Hmm; y: Hmm }[];
}

/** As high as people hang things without a ladder. On a door the door is the limit. */
const HIGHEST = mm(1200);
/** A little wider than high looks calm. A door is narrow, and a set on it has the shape of the door. */
const IDEAL_SHAPE = 1.45;

const along = (length: Hmm, gap: Hmm, room: Hmm) => Math.max(0, Math.floor((room + gap) / (length + gap)));
const sizeOf = (paper: Size, columns: number, rows: number, gap: Hmm): Size => ({
  width: columns * paper.width + (columns - 1) * gap,
  height: rows * paper.height + (rows - 1) * gap,
});
const roomOver = (over: Over, width: Hmm): Size => ({ width, height: over === 'door' ? makeSpace('door').height : HIGHEST });

/** How many prints of this size fit there. */
export function mostThatFit(paper: Size, over: Over, width: Hmm, gap: Hmm): number {
  const room = roomOver(over, width);
  return along(paper.width, gap, room.width) * along(paper.height, gap, room.height);
}

/** The best even rows for so many prints, or null when they do not fit. A last row that is not full hangs in the middle. */
export function evenWall(paper: Size, count: number, over: Over, width: Hmm, gap: Hmm): EvenWall | null {
  const room = roomOver(over, width);
  const ideal = over === 'door' ? room.width / room.height : IDEAL_SHAPE;
  let best: { columns: number; rows: number; marks: number } | null = null;
  for (let columns = 1; columns <= Math.min(count, along(paper.width, gap, room.width)); columns += 1) {
    const rows = Math.ceil(count / columns);
    const size = sizeOf(paper, columns, rows, gap);
    if (size.height > room.height) continue;
    const missing = columns * rows - count;
    const marks = Math.abs(Math.log(size.width / size.height / ideal)) + missing * 0.35;
    if (!best || marks < best.marks) best = { columns, rows, marks };
  }
  if (!best) return null;
  const { columns, rows } = best;
  const size = sizeOf(paper, columns, rows, gap);
  const space = { ...makeSpace(over, size), width };
  const start = placeSet(size, space);
  const places = Array.from({ length: count }, (_, at) => {
    const row = Math.floor(at / columns);
    const inRow = Math.min(columns, count - row * columns);
    const indent = Math.floor((size.width - sizeOf(paper, inRow, 1, gap).width) / 2);
    return { x: start.x + indent + (at % columns) * (paper.width + gap), y: start.y + row * (paper.height + gap) };
  });
  return { columns, rows, size, space, places };
}
