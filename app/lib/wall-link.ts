import { checkPlace, MOST_PRINTS, type FreePrint } from '~/domain/arrange';
import type { Product } from '~/domain/catalogue';
import type { PosterSize } from '~/domain/sizes';
import { isSpaceLength, LARGEST_SPACE, makeSpace, SPACES, type Over, type Space } from '~/domain/space';
import { EMPTY_WALL, GAPS, slotSizes, widestSet, type Gap, type WallTemplate } from '~/domain/walls';

export interface WallState {
  /** Product slugs in slot order. Of a free wall: in the order of `free`. */
  designs: readonly string[];
  gap: Gap;
  /** The print being changed, counted from 0. -1 when none is. */
  selected: number;
  space: Space;
  /** Where each print hangs, once the customer arranges them. Null while the wall is as designed. */
  free: readonly FreePrint[] | null;
}

const writePrint = ({ size, x, y, design }: FreePrint) => [size, x, y, design].join('_');
const writeSpace = ({ over, width, height }: Space) => [over, width, height].join('_');
const sameSpace = (a: Space, b: Space) => writeSpace(a) === writeSpace(b);

/** The address of a wall in the studio. It holds the layout only: never photos or names. */
export function wallLink(wall: WallTemplate, state: WallState, more: Record<string, string> = {}): string {
  const { designs, gap, selected, space, free } = state;
  const query = new URLSearchParams(
    free
      ? { free: free.map(writePrint).join('.') }
      : { prints: designs.join('.'), gap: String(gap / 1000) },
  );
  if (selected >= 0) query.set('selected', String(selected + 1));
  if (free || !sameSpace(space, startingWall(wall).space)) query.set('space', writeSpace(space));
  for (const [name, value] of Object.entries(more)) query.set(name, value);
  return `/wall/${wall.slug}?${query}`;
}

/** The usual space above something, tall enough for this wall at its widest gap. */
export const spaceFor = (wall: WallTemplate, over: Over): Space => makeSpace(over, widestSet(wall));

export function startingWall(wall: WallTemplate): WallState {
  if (wall.slug === EMPTY_WALL.slug) {
    return { designs: [], gap: wall.defaultGap, selected: -1, space: makeSpace('desk'), free: [] };
  }
  const largest = slotSizes(wall).findIndex((size) => size === 'a3');
  return {
    designs: wall.defaultDesigns,
    gap: wall.defaultGap,
    selected: Math.max(0, largest),
    space: spaceFor(wall, 'desk'),
    free: null,
  };
}

/** The first ready wall with a place for this print, with the print in it. Null when none has one. */
export function tryOnWallLink(
  design: string,
  size: PosterSize,
  walls: readonly WallTemplate[],
): string | null {
  const wall = walls.find((template) => slotSizes(template).includes(size));
  if (!wall) return null;
  const sizes = slotSizes(wall);
  const start = startingWall(wall);
  const already = start.designs.findIndex((slug, slot) => slug === design && sizes[slot] === size);
  if (already >= 0) return wallLink(wall, { ...start, selected: already });
  const slot = sizes.indexOf(size);
  // When the design already hangs in another size, the two change places. No design hangs twice.
  const designs = start.designs.map((slug, other) =>
    other === slot ? design : slug === design ? start.designs[slot]! : slug,
  );
  return wallLink(wall, { ...start, designs, selected: slot });
}

function readSpace(text: string | null): Space | null {
  const [, over, width, height] = /^([a-z]+)_(\d{1,6})_(\d{1,6})$/.exec(text ?? '') ?? [];
  if (!over || !Object.hasOwn(SPACES, over)) return null;
  const space = { over: over as Over, width: Number(width), height: Number(height) };
  return isSpaceLength(space.width) && isSpaceLength(space.height) ? space : null;
}

const ANYWHERE = { width: LARGEST_SPACE, height: LARGEST_SPACE };

/** Prints may hang past the space the customer typed: the studio then says by how much. */
function readFree(text: string, products: readonly Product[]) {
  const free: FreePrint[] = [];
  let missing = 0;
  for (const part of text.split('.').filter(Boolean).slice(0, MOST_PRINTS)) {
    const [, size, x, y, design] = /^(a3|a4|a6)_(\d{1,6})_(\d{1,6})_([a-z0-9-]{1,80})$/.exec(part) ?? [];
    const print = { size: size as PosterSize, x: Number(x), y: Number(y), design: design ?? '' };
    const sold = products.some(({ slug, sizes }) => slug === design && sizes.includes(print.size));
    if (sold && checkPlace(print, free, ANYWHERE) === null) free.push(print);
    else missing += 1;
  }
  return { free, missing };
}

export interface WallFromLink extends WallState {
  /** How many designs we replaced, or took off a free wall. */
  missing: number;
  editing: string | null;
  /** The saved draft it was opened from. */
  draft: string | null;
}

/**
 * Reads a wall back from its address. Links get old and get edited by hand, so anything that does
 * not make sense falls back to the wall as designed, and `missing` counts designs that are gone.
 */
export function readWallLink(search: string, wall: WallTemplate, products: readonly Product[]): WallFromLink {
  const query = new URLSearchParams(search);
  const start = startingWall(wall);
  const space = readSpace(query.get('space')) ?? start.space;
  const from = { editing: query.get('edit'), draft: query.get('draft') };
  const pick = (count: number, otherwise: number) => {
    const slot = Number(query.get('selected')) - 1;
    return Number.isInteger(slot) && slot >= 0 && slot < count ? slot : otherwise;
  };

  const asFree = query.get('free') ?? (start.free ? '' : null);
  if (asFree !== null) {
    const { free, missing } = readFree(asFree, products);
    const designs = free.map(({ design }) => design);
    // Numbers shift when a print is gone, so then none is chosen
    return { designs, gap: start.gap, selected: missing ? -1 : pick(free.length, -1), space, free, missing, ...from };
  }

  const asked = query.get('prints')?.split('.') ?? [];
  let missing = 0;
  const designs = slotSizes(wall).map((size, slot) => {
    const slug = asked[slot];
    if (!slug) return start.designs[slot]!;
    if (products.some((product) => product.slug === slug && product.sizes.includes(size))) return slug;
    missing += 1;
    return start.designs[slot]!;
  });
  return {
    designs,
    gap: GAPS.find((gap) => String(gap / 1000) === query.get('gap')) ?? start.gap,
    selected: pick(designs.length, start.selected),
    space,
    free: null,
    missing,
    ...from,
  };
}
