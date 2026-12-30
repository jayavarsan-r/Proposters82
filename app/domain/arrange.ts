import { FINISHED, type PosterSize } from './sizes';
import { SPACES, type Space } from './space';
import { mm, type Hmm, type Size } from './units';
import { GAPS, layoutWall, slotSizes, type Gap, type WallLayout, type WallTemplate } from './walls';

/** A print the customer hung. x and y are measured from the top left of the space. */
export interface FreePrint {
  design: string;
  size: PosterSize;
  x: Hmm;
  y: Hmm;
}

/** Enough for a very full wall, and few enough for one page of the hanging guide. */
export const MOST_PRINTS = 24;
export const NUDGE = mm(5);

/** How close a dragged print has to be before it jumps to a neat position. */
const SNAP = mm(10);

interface Box extends Size {
  x: Hmm;
  y: Hmm;
}

const boxOf = ({ size, x, y }: Omit<FreePrint, 'design'>): Box => ({ x, y, ...FINISHED[size] });
const right = (box: Box) => box.x + box.width;
const bottom = (box: Box) => box.y + box.height;

/** Prints may touch, but not cover each other. `clear` asks for that much space between them. */
const collide = (a: Box, b: Box, clear: Hmm = 0) =>
  a.x < right(b) + clear && b.x < right(a) + clear && a.y < bottom(b) + clear && b.y < bottom(a) + clear;

const inside = (box: Box, space: Size) =>
  box.x >= 0 && box.y >= 0 && right(box) <= space.width && bottom(box) <= space.height;

export type PlaceProblem = { reason: 'outside' } | { reason: 'overlap'; with: number };

/** Can this print hang here? `ignore` is its own number when it is already on the wall. */
export function checkPlace(
  print: Omit<FreePrint, 'design'>,
  prints: readonly FreePrint[],
  space: Size,
  ignore?: number,
): PlaceProblem | null {
  const box = boxOf(print);
  if (!inside(box, space)) return { reason: 'outside' };
  const other = prints.findIndex((there, index) => index !== ignore && collide(box, boxOf(there)));
  return other >= 0 ? { reason: 'overlap', with: other } : null;
}

const nearest = (value: number, options: readonly number[]) =>
  options.reduce((best, option) => (Math.abs(option - value) < Math.abs(best - value) ? option : best));

/** Moves a dragged print to a neat position nearby: in line with another print, or a usual gap away. */
export function snapPlace(
  print: Omit<FreePrint, 'design'>,
  others: readonly FreePrint[],
  space: Size,
): { x: Hmm; y: Hmm } {
  const along = (axis: 'x' | 'y', side: 'width' | 'height') => {
    const own = FINISHED[print.size][side];
    const lines = [0, space[side] - own, Math.floor((space[side] - own) / 2)];
    for (const other of others.map(boxOf)) {
      const start = other[axis];
      const end = start + other[side];
      lines.push(start, end - own, start + Math.floor((other[side] - own) / 2));
      for (const gap of GAPS) lines.push(end + gap, start - gap - own);
    }
    const line = nearest(print[axis], lines);
    return Math.abs(line - print[axis]) <= SNAP ? line : Math.round(print[axis] / NUDGE) * NUDGE;
  };
  return { x: along('x', 'width'), y: along('y', 'height') };
}

/** One 5 mm step. The last step before the edge is shorter, so a print can always reach it. */
export function nudgePlace(print: FreePrint, dx: number, dy: number, space: Size): FreePrint {
  const { width, height } = FINISHED[print.size];
  const step = (at: number, by: number, last: number) => Math.min(Math.max(at + by * NUDGE, 0), Math.max(last, 0));
  return {
    ...print,
    x: dx ? step(print.x, dx, space.width - width) : print.x,
    y: dy ? step(print.y, dy, space.height - height) : print.y,
  };
}

/** The box around all prints. */
export function boundsOf(prints: readonly Omit<FreePrint, 'design'>[]): Box {
  const boxes = prints.map(boxOf);
  if (boxes.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
  const x = Math.min(...boxes.map((box) => box.x));
  const y = Math.min(...boxes.map((box) => box.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map(right)) - x,
    height: Math.max(...boxes.map(bottom)) - y,
  };
}

/**
 * A free space for a new print: with a 4 cm gap if possible, then 2 cm, then touching. Null when it
 * fits nowhere. If any space exists, one lies against an edge or another print on its left and
 * top, so trying those places is enough to be sure.
 */
export function findFreePlace(
  size: PosterSize,
  prints: readonly FreePrint[],
  space: Size,
): { x: Hmm; y: Hmm } | null {
  const paper = FINISHED[size];
  const middle = {
    x: Math.floor((space.width - paper.width) / 2),
    y: Math.floor((space.height - paper.height) / 2),
  };
  if (prints.length === 0) return checkPlace({ size, ...middle }, [], space) ? null : middle;

  const boxes = prints.map(boxOf);
  const set = boundsOf(prints);
  const target = { x: set.x + set.width / 2, y: set.y + set.height / 2 };
  for (const clear of [GAPS[1], GAPS[0], 0]) {
    const along = (axis: 'x' | 'y', side: 'width' | 'height') => [
      0,
      ...boxes.flatMap((box) => {
        const start = box[axis];
        const end = start + box[side];
        return [
          end + clear,
          start - clear - paper[side],
          start,
          start + Math.floor((box[side] - paper[side]) / 2),
        ];
      }),
    ];
    const ys = along('y', 'height');
    const free = along('x', 'width')
      .flatMap((x) => ys.map((y): Box => ({ x, y, ...paper })))
      .filter((box) => inside(box, space) && !boxes.some((other) => collide(box, other, clear)));
    if (free.length > 0) {
      const away = (box: Box) =>
        Math.hypot(box.x + box.width / 2 - target.x, box.y + box.height / 2 - target.y);
      const { x, y } = free.reduce((best, box) => (away(box) < away(best) ? box : best));
      return { x, y };
    }
  }
  return null;
}

/** The same print in another size, around the same middle, or null when that place is too small. */
export function resizePrint(
  prints: readonly FreePrint[],
  index: number,
  size: PosterSize,
  space: Size,
): FreePrint | null {
  const print = prints[index]!;
  const from = FINISHED[print.size];
  const to = FINISHED[size];
  const clamp = (value: number, last: number) => Math.min(Math.max(value, 0), Math.max(last, 0));
  const middle = {
    x: clamp(print.x + Math.floor((from.width - to.width) / 2), space.width - to.width),
    y: clamp(print.y + Math.floor((from.height - to.height) / 2), space.height - to.height),
  };
  const corners = [
    middle,
    { x: print.x, y: print.y },
    { x: print.x + from.width - to.width, y: print.y },
    { x: print.x, y: print.y + from.height - to.height },
    { x: print.x + from.width - to.width, y: print.y + from.height - to.height },
  ];
  const place = corners.find((corner) => !checkPlace({ size, ...corner }, prints, space, index));
  return place ? { ...print, size, ...place } : null;
}

/** Where a ready wall hangs in its space: in the middle, clear of what stands below. */
export function placeSet(set: Size, space: Space): { x: Hmm; y: Hmm } {
  const spare = space.height - set.height;
  const { clear } = SPACES[space.over];
  return {
    x: Math.floor((space.width - set.width) / 2),
    y: clear > 0 && spare >= clear ? spare - clear : Math.floor(spare / 2),
  };
}

/** A ready wall as prints that can be moved one by one. */
export function freeSet(
  wall: WallTemplate,
  designs: readonly string[],
  gap: Gap,
  space: Space,
): FreePrint[] {
  const { size, prints } = layoutWall(wall.rows, gap);
  const start = placeSet(size, space);
  const free = prints.map((print, slot) => ({
    design: designs[slot]!,
    size: print.size,
    x: start.x + print.x,
    y: start.y + print.y,
  }));
  return moveIntoSpace(free, space);
}

/** After the space changed: moves all prints together, only as far as needed to be inside it. */
export function moveIntoSpace(prints: readonly FreePrint[], space: Size): FreePrint[] {
  const set = boundsOf(prints);
  const shift = (start: number, length: number, room: number) =>
    Math.max(Math.min(start, room - length), 0) - start;
  const dx = shift(set.x, set.width, space.width);
  const dy = shift(set.y, set.height, space.height);
  return prints.map((print) => ({ ...print, x: print.x + dx, y: print.y + dy }));
}

/** Free prints as a layout, measured from the top left of the set like every ready wall. */
export function layoutFree(prints: readonly FreePrint[]): WallLayout {
  const { x, y, width, height } = boundsOf(prints);
  return {
    size: { width, height },
    prints: prints.map((print) => ({
      size: print.size,
      ...FINISHED[print.size],
      x: print.x - x,
      y: print.y - y,
    })),
  };
}

/** Do all these prints hang without covering each other? Used for walls that come from outside. */
export const hangsWell = (prints: readonly FreePrint[], space: Size): boolean =>
  prints.every((print, index) => checkPlace(print, prints, space, index) === null);

/** The layout of a wall, ready or free. */
export const layoutOf = (
  wall: WallTemplate,
  { gap, free }: { gap: Gap; free?: readonly FreePrint[] | null | undefined },
): WallLayout => (free ? layoutFree(free) : layoutWall(wall.rows, gap));

/** The paper sizes on a wall, ready or free, in the order of its designs. */
export const sizesOf = (wall: WallTemplate, free?: readonly FreePrint[] | null): PosterSize[] =>
  free ? free.map(({ size }) => size) : slotSizes(wall);

/** The order people read a wall in: rows from the top, each from left to right. */
export function readingOrder(prints: readonly Box[]): number[] {
  const left = prints.map((box, index) => ({ box, index }));
  const order: number[] = [];
  const middle = (box: Box) => box.y + box.height / 2;
  while (left.length > 0) {
    const first = left.reduce((top, other) => (middle(other.box) < middle(top.box) ? other : top)).box;
    const row = left.filter(({ box }) => middle(box) <= bottom(first));
    row.sort((a, b) => a.box.x - b.box.x);
    for (const print of row) {
      order.push(print.index);
      left.splice(left.indexOf(print), 1);
    }
  }
  return order;
}

export interface GapBetween {
  axis: 'x' | 'y';
  size: Hmm;
  /** The middle of the gap. */
  x: Hmm;
  y: Hmm;
}

/** The space between each print and its next neighbour, to the right and below. */
export function findGaps(prints: readonly Box[]): GapBetween[] {
  const facing = (a: Box, b: Box, axis: 'x' | 'y') => {
    const [from, to] =
      axis === 'x'
        ? [Math.max(a.y, b.y), Math.min(bottom(a), bottom(b))]
        : [Math.max(a.x, b.x), Math.min(right(a), right(b))];
    return to > from ? { from, to } : null;
  };
  const gaps: GapBetween[] = [];
  for (const axis of ['x', 'y'] as const) {
    const end = axis === 'x' ? right : bottom;
    for (const a of prints) {
      for (const b of prints) {
        const shared = facing(a, b, axis);
        if (a === b || !shared || b[axis] < end(a)) continue;
        const blocked = prints.some(
          (c) => c !== a && c !== b && c[axis] >= end(a) && end(c) <= b[axis] && facing(a, c, axis) && facing(c, b, axis),
        );
        if (blocked) continue;
        const across = Math.round((end(a) + b[axis]) / 2);
        const along = Math.round((shared.from + shared.to) / 2);
        gaps.push({
          axis,
          size: b[axis] - end(a),
          x: axis === 'x' ? across : along,
          y: axis === 'x' ? along : across,
        });
      }
    }
  }
  return gaps;
}
