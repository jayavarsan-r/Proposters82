import { boundsOf, checkPlace, placeSet, type FreePrint } from './arrange';
import { FINISHED, type PosterSize } from './sizes';
import { LARGEST_SPACE, SPACES, type Space } from './space';
import { mm } from './units';
import { layoutWall, type Gap, type WallTemplate } from './walls';

/**
 * Arranges any set of prints into even rows by itself. It is what happens when someone adds or removes
 * a poster: every other poster moves to make a neat wall again.
 *
 * It makes many candidate walls out of columns of prints, gives each one marks, and returns the good
 * ones, best first. The same prints always give the same list, so "Shuffle" can walk through it.
 */

type Column = readonly PosterSize[];
type Rows = WallTemplate['rows'];

export interface TidyWall {
  prints: FreePrint[];
  /** The space it hangs in. Larger than before when the prints needed more room. */
  space: Space;
}

/** Wide enough for a print, its neighbour and a hand on each side. */
const EDGE = mm(50);
/** A little wider than high looks calm above furniture. */
const IDEAL_SHAPE = 1.45;
/** How many arrangements Shuffle walks through. */
const MOST_LOOKS = 12;

const columnHeight = (column: Column, gap: Gap) =>
  column.reduce((total, size) => total + FINISHED[size].height, gap * (column.length - 1));
const columnWidth = (column: Column) => Math.max(...column.map((size) => FINISHED[size].width));

/** Six A6 prints in stacks of 2: three columns. What is left over makes a shorter last one. */
function stack(size: PosterSize, count: number, high: number): Column[] {
  const columns: Column[] = [];
  for (let left = count; left > 0; left -= high) {
    columns.push(Array.from({ length: Math.min(high, left) }, () => size));
  }
  return columns;
}

/** Cuts columns into rows of about the same width, and keeps their order. */
function cutIntoRows(columns: readonly Column[], count: number, gap: Gap): Column[][] {
  const width = (part: readonly Column[]) =>
    part.reduce((total, column) => total + columnWidth(column) + gap, -gap);
  // best[r][i]: the narrowest way to put the first i columns in r rows
  const best: { width: number; cut: number }[][] = [columns.map((_, i) => ({ width: width(columns.slice(0, i + 1)), cut: 0 }))];
  for (let row = 1; row < count; row += 1) {
    best.push(
      columns.map((_, end) => {
        let choice = { width: Infinity, cut: 0 };
        for (let cut = row; cut <= end; cut += 1) {
          const widest = Math.max(best[row - 1]![cut - 1]!.width, width(columns.slice(cut, end + 1)));
          if (widest < choice.width) choice = { width: widest, cut };
        }
        return choice;
      }),
    );
  }
  const rows: Column[][] = [];
  let end = columns.length;
  for (let row = count - 1; row >= 0; row -= 1) {
    const { cut } = best[row]![end - 1]!;
    rows.unshift(columns.slice(cut, end));
    end = cut;
  }
  return rows;
}

/** Deals columns to the narrowest row each time, so every row gets some of each size. */
function dealIntoRows(columns: readonly Column[], count: number, gap: Gap): Column[][] {
  const rows = Array.from({ length: count }, () => ({ columns: [] as Column[], width: 0 }));
  for (const column of columns) {
    const row = rows.reduce((least, other) => (other.width < least.width ? other : least));
    row.columns.push(column);
    row.width += columnWidth(column) + gap;
  }
  return rows.map((row) => row.columns);
}

/** Mirrors a row around its middle: equal columns go to both sides, the odd ones to the centre. */
function mirror(row: readonly Column[], tallInside: boolean, gap: Gap): Column[] {
  const order = [...row].sort((a, b) => columnHeight(b, gap) - columnHeight(a, gap) || columnWidth(b) - columnWidth(a));
  if (tallInside) order.reverse();
  const left: Column[] = [];
  const right: Column[] = [];
  const odd: Column[] = [];
  for (let i = 0; i < order.length; i += 1) {
    if (order[i + 1]?.join() === order[i]!.join()) {
      left.push(order[i]!);
      right.unshift(order[i]!);
      i += 1;
    } else {
      odd.push(order[i]!);
    }
  }
  return [...left, ...odd, ...right];
}

/** Lower is better. Every part is 0 for a perfect wall. */
function judge(rows: readonly (readonly Column[])[], gap: Gap): number {
  const heights = rows.map((row) => Math.max(...row.map((column) => columnHeight(column, gap))));
  const widths = rows.map((row) => row.reduce((total, column) => total + columnWidth(column) + gap, -gap));
  const width = Math.max(...widths);
  const height = heights.reduce((total, high) => total + high + gap, -gap);
  const ragged = widths.reduce((total, wide) => total + (width - wide) / width, 0) / rows.length;
  const holes =
    rows.reduce(
      (total, row, at) =>
        total + row.reduce((sum, column) => sum + (heights[at]! - columnHeight(column, gap)) * columnWidth(column), 0),
      0,
    ) /
    (width * height);
  const lopsided =
    rows.reduce((total, row) => {
      const uneven = row.filter((column, at) => column.join() !== row[row.length - 1 - at]!.join()).length;
      return total + uneven / row.length;
    }, 0) / rows.length;
  const shape = Math.abs(Math.log(width / height / IDEAL_SHAPE));
  return ragged * 2.2 + holes * 2 + lopsided * 0.55 + shape * 0.5;
}

function candidates(sizes: readonly PosterSize[], gap: Gap): Rows[] {
  const count = (size: PosterSize) => sizes.filter((other) => other === size).length;
  const [a3, a4, a6] = [count('a3'), count('a4'), count('a6')];
  const found = new Map<string, { rows: Rows; marks: number }>();
  for (const highA4 of a4 > 1 ? [1, 2] : [1]) {
    for (const highA6 of a6 > 1 ? [1, 2, 3] : [1]) {
      if (highA6 > a6 && a6 > 0) continue;
      const columns = [...stack('a4', a4, highA4), ...stack('a3', a3, 1), ...stack('a6', a6, highA6)].sort(
        (a, b) => columnHeight(b, gap) - columnHeight(a, gap),
      );
      for (let lines = 1; lines <= Math.min(columns.length, 6); lines += 1) {
        const cut = cutIntoRows(columns, lines, gap);
        // The tallest row at the top, or in the middle with the others around it
        const middle = [...cut.slice(1).filter((_, at) => at % 2 === 0), cut[0]!, ...cut.slice(1).filter((_, at) => at % 2 === 1)];
        for (const split of [cut, middle, dealIntoRows(columns, lines, gap)]) {
          for (const tallInside of [true, false]) {
            const rows = split.map((row) => mirror(row, tallInside, gap));
            const key = JSON.stringify(rows);
            if (!found.has(key)) found.set(key, { rows, marks: judge(rows, gap) });
          }
        }
      }
    }
  }
  return [...found.values()].sort((a, b) => a.marks - b.marks).map(({ rows }) => rows);
}

/** Hangs the prints in this arrangement. Prints of one size keep the order they had. */
function hang(rows: Rows, prints: readonly Pick<FreePrint, 'design' | 'size'>[], gap: Gap, space: Space): TidyWall {
  const { size, prints: places } = layoutWall(rows, gap);
  const { clear } = SPACES[space.over];
  // A wall the customer measured stays as it is. Our own guess grows with the posters.
  const usual = SPACES[space.over];
  const roomy = (needed: number, least: number) => Math.min(LARGEST_SPACE, Math.max(least, Math.ceil(needed / 10000) * 10000));
  const fitted: Space =
    space.fixed || space.over === 'door'
      ? space
      : { over: space.over, width: roomy(size.width + 2 * EDGE, usual.width), height: roomy(size.height + clear, usual.height) };
  const start = placeSet(size, fitted);
  const used = new Set<number>();
  return {
    space: fitted,
    prints: prints.map(({ design, size: paper }) => {
      const slot = places.findIndex((place, at) => place.size === paper && !used.has(at));
      used.add(slot);
      const place = places[slot]!;
      return { design, size: paper, x: start.x + place.x, y: start.y + place.y };
    }),
  };
}

const onWall = ({ prints, space }: TidyWall) => prints.every((print) => checkPlace(print, [], space) === null);

/** Neat walls of these prints that fit the space, best first. Empty when nothing fits. */
export function tidyWalls(prints: readonly Pick<FreePrint, 'design' | 'size'>[], gap: Gap, space: Space): TidyWall[] {
  if (prints.length === 0) return [{ prints: [], space }];
  const looks = candidates(prints.map(({ size }) => size), gap)
    .map((rows) => hang(rows, prints, gap, space))
    .filter(onWall);
  const usual = space.fixed ? space.width : SPACES[space.over].width;
  const shapeOf = ({ prints: hung }: TidyWall) => boundsOf(hung);
  // Rather another shape than a wider wall, unless that makes a tower
  const calm = looks.filter((look) => shapeOf(look).width <= usual && shapeOf(look).height < shapeOf(look).width * 1.5);
  const others = looks.filter((look) => !calm.includes(look));
  const wide = others.filter((look) => shapeOf(look).height < shapeOf(look).width * 1.8);
  const list = [...calm, ...wide];
  return (list.length > 0 ? list : others).slice(0, MOST_LOOKS);
}

/**
 * A wall that lines up, as the rows it is made of and its designs in the order of the places. The shop keeps
 * ready walls like this. Null when somebody placed the prints by hand.
 */
export function readRows(prints: readonly FreePrint[], gap: Gap): { rows: Rows; designs: string[] } | null {
  const set = boundsOf(prints);
  for (const rows of candidates(prints.map(({ size }) => size), gap)) {
    const { size, prints: places } = layoutWall(rows, gap);
    if (size.width !== set.width || size.height !== set.height) continue;
    const designs = places.flatMap((place) => prints.find((print) => print.size === place.size && print.x - set.x === place.x && print.y - set.y === place.y)?.design ?? []);
    if (designs.length === prints.length) return { rows, designs };
  }
  return null;
}

/** The arrangement after this one. The first one when the wall is not in the list. */
export function nextLook(looks: readonly TidyWall[], now: readonly FreePrint[]): TidyWall | undefined {
  const same = (look: TidyWall) =>
    boundsOf(look.prints).width === boundsOf(now).width &&
    look.prints.every((print, at) => {
      const dx = print.x - look.prints[0]!.x;
      const dy = print.y - look.prints[0]!.y;
      return now[at] && dx === now[at].x - now[0]!.x && dy === now[at].y - now[0]!.y && now[at].size === print.size;
    });
  const at = looks.findIndex(same);
  return looks[(at + 1) % looks.length];
}
