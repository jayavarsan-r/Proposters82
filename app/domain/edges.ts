import { mm, type Size } from './units';

/** Cutting by hand can be off by this much, so nothing important may be closer to the edge. */
export const SAFE_EDGE = mm(4);
/** Enough to see a thin line, and small enough to be quick. */
export const EDGE_PIXELS_PER_MM = 3;

export type Side = 'top' | 'right' | 'bottom' | 'left';
/** `border`: a frame or a white edge that would show every slip. `detail`: text or a small thing. */
export interface EdgeFinding {
  side: Side;
  what: 'border' | 'detail';
}

interface Pixels {
  width: number;
  height: number;
  /** Red, green, blue, see-through, as a canvas gives them. */
  data: ArrayLike<number>;
}

/** The outermost part. When it is even and something stands out behind it, that thing starts near the edge. */
const RIM = 0.7;
/** How different two greys are when anybody sees it, of 255. */
const STANDS_OUT = 80;
const EVEN = 26;
/** Along the edge, in millimetres. */
const WINDOW = 3;
/** How many windows to each side have to look the same. */
const NEIGHBOURS = 3;
/** A hard edge is over within this many pixels. */
const HARD = 2;

/**
 * Looks for things that begin just inside the edge of a print. A photo that runs off the paper has none: there the
 * rim shows the same as what is behind it. Text and borders have plain paper between them and the edge.
 * It only warns. The owner looks at the cutting preview and decides.
 */
export function checkEdges({ width, height, data }: Pixels, paper: Size): EdgeFinding[] {
  const grey = (x: number, y: number) => {
    const at = (y * width + x) * 4;
    return 0.299 * data[at]! + 0.587 * data[at + 1]! + 0.114 * data[at + 2]!;
  };
  const perMm = width / (paper.width / 100);
  const [rim, band, step] = [Math.max(1, Math.round(RIM * perMm)), Math.round((SAFE_EDGE / 100) * perMm), Math.max(2, Math.round(WINDOW * perMm))];
  const look = (side: Side): EdgeFinding[] => {
    const along = side === 'top' || side === 'bottom' ? width : height;
    const at = (place: number, deep: number) =>
      side === 'top' ? grey(place, deep) : side === 'bottom' ? grey(place, height - 1 - deep) : side === 'left' ? grey(deep, place) : grey(width - 1 - deep, place);
    const windows: { usual: number; even: boolean; stands: boolean }[] = [];
    // The corners belong to the other two sides
    for (let start = band; start + step <= along - band; start += step) {
      let [least, most, sum] = [255, 0, 0];
      for (let place = start; place < start + step; place += 1) {
        for (let deep = 0; deep < rim; deep += 1) {
          const value = at(place, deep);
          least = Math.min(least, value);
          most = Math.max(most, value);
          sum += value;
        }
      }
      const usual = sum / (step * rim);
      // Letters and lines have hard edges. A photo that gets lighter towards the middle has not
      let hard = 0;
      for (let place = start; place < start + step; place += 1) {
        for (let deep = rim; deep < band; deep += 1) {
          const value = at(place, deep);
          if (Math.abs(value - usual) > STANDS_OUT && Math.abs(value - at(place, deep - HARD)) > STANDS_OUT * 0.75) hard += 1;
        }
      }
      windows.push({ usual, even: most - least <= EVEN, stands: hard > step * 0.4 });
    }
    // The outline of a person who runs off the paper is not alone: close by, the rim changes as well
    const alone = windows.filter(({ even, stands, usual }, index) =>
      even && stands && windows.slice(Math.max(0, index - NEIGHBOURS), index + NEIGHBOURS + 1).every((other) => other.even && Math.abs(other.usual - usual) <= EVEN),
    ).length;
    if (alone >= windows.length * 0.5) return [{ side, what: 'border' }];
    return alone >= 2 ? [{ side, what: 'detail' }] : [];
  };
  return (['top', 'right', 'bottom', 'left'] as const).flatMap(look);
}

const list = (sides: readonly Side[]) => (sides.length > 1 ? `${sides.slice(0, -1).join(', ')} and ${sides.at(-1)}` : sides[0]);

/** "A border within 4 mm of the top and left edge." */
export function describeEdges(findings: readonly EdgeFinding[]): string[] {
  return (['border', 'detail'] as const).flatMap((what) => {
    const sides = findings.filter((finding) => finding.what === what).map(({ side }) => side);
    if (sides.length === 0) return [];
    return `${what === 'border' ? 'A border' : 'Text or a small detail'} within 4 mm of the ${sides.length === 4 ? 'edge all around' : `${list(sides)} edge`}.`;
  });
}
