import { checkPlace, MOST_PRINTS, type FreePrint } from '~/domain/arrange';
import { hangs, type Product } from '~/domain/catalogue';
import type { PosterSize } from '~/domain/sizes';
import { isSpaceLength, LARGEST_SPACE, makeSpace, SPACES, type Over, type Space } from '~/domain/space';
import { EMPTY_WALL, fillWall, GAPS, layoutWall, slotSizes, widestSet, type Gap, type WallTemplate } from '~/domain/walls';
import { findDesign } from './own-photos';

export interface WallState {
  /** Product slugs in slot order. Of a free wall: in the order of `free`. */
  designs: readonly string[];
  gap: Gap;
  /** The print being changed, counted from 0. -1 when none is. */
  selected: number;
  space: Space;
  /** Where each print hangs, once the customer arranges them. Null while the wall is as designed. */
  free: readonly FreePrint[] | null;
  /** The posters line up by themselves after every change. False once one was put somewhere by hand. */
  tidy: boolean;
}

const writePrint = ({ size, x, y, design }: FreePrint) => [size, x, y, design].join('_');
const writeSpace = ({ over, width, height, fixed }: Space) => [over, width, height, ...(fixed ? ['fixed'] : [])].join('_');
const sameSpace = (a: Space, b: Space) => writeSpace(a) === writeSpace(b);

/** The address of a wall in the studio. It holds the layout only: never photos or names. */
export function wallLink(wall: WallTemplate, state: WallState, more: Record<string, string> = {}): string {
  const { designs, gap, selected, space, free, tidy } = state;
  const query = new URLSearchParams(
    free
      ? { free: free.map(writePrint).join('.'), ...(tidy && { tidy: '1', gap: String(gap / 1000) }) }
      : { prints: designs.join('.'), gap: String(gap / 1000) },
  );
  if (selected >= 0) query.set('selected', String(selected + 1));
  if (wall.version) query.set('v', String(wall.version));
  if (free || !sameSpace(space, startingWall(wall).space)) query.set('space', writeSpace(space));
  for (const [name, value] of Object.entries(more)) query.set(name, value);
  return `/wall/${wall.slug}?${query}`;
}

/** The usual space above something, large enough for this wall at its widest gap. */
export function spaceFor(wall: WallTemplate, over: Over): Space {
  const set = wall.rows.length > 0 ? layoutWall(wall.rows, wall.defaultGap).size : { width: 0, height: 0 };
  const space = makeSpace(over, widestSet(wall));
  // A big wall needs a big sofa. A door does not get wider.
  return over === 'door' ? space : { ...space, width: Math.max(space.width, Math.ceil((set.width + 10000) / 10000) * 10000) };
}

/** What a ready wall hangs above in our pictures: a 90 cm desk, or a sofa when it is wider. */
const usualPlace = (wall: WallTemplate): Over =>
  layoutWall(wall.rows, wall.defaultGap).size.width > SPACES.desk.width ? 'sofa' : 'desk';

export function startingWall(wall: WallTemplate): WallState {
  if (wall.slug === EMPTY_WALL.slug) {
    return { designs: [], gap: wall.defaultGap, selected: -1, space: makeSpace('desk'), free: [], tidy: true };
  }
  const largest = slotSizes(wall).findIndex((size) => size === 'a3');
  return {
    designs: wall.defaultDesigns,
    gap: wall.defaultGap,
    selected: Math.max(0, largest),
    space: spaceFor(wall, usualPlace(wall)),
    free: null,
    tidy: true,
  };
}

/** The biggest ready wall that these posters can fill, filled with them. */
export function wallWith(posters: readonly Product[], walls: readonly WallTemplate[]): string | undefined {
  const ready = walls.filter(({ pack }) => !pack).toSorted((a, b) => slotSizes(b).length - slotSizes(a).length);
  for (const wall of ready) {
    const designs = fillWall(slotSizes(wall), posters);
    if (designs) return wallLink(wall, { ...startingWall(wall), designs });
  }
  return undefined;
}

/**
 * The smallest ready wall with a place for this print, with the print in it. Null when none has one.
 * Not a wall where the design already hangs in another size: it would hang there twice.
 */
export function tryOnWallLink(
  design: string,
  size: PosterSize,
  walls: readonly WallTemplate[],
): string | null {
  const [wall] = walls
    .filter((template) => {
      const already = template.defaultDesigns.indexOf(design);
      const sizes = slotSizes(template);
      return !template.pack && (already < 0 ? sizes.includes(size) : sizes[already] === size);
    })
    .sort((a, b) => slotSizes(a).length - slotSizes(b).length);
  if (!wall) return null;
  const start = startingWall(wall);
  const already = start.designs.indexOf(design);
  const selected = already < 0 ? slotSizes(wall).indexOf(size) : already;
  return wallLink(wall, { ...start, designs: start.designs.map((slug, slot) => (slot === selected ? design : slug)), selected });
}

/**
 * The version of a wall that a link is about. A published version never changes, so a shared link goes on
 * showing the wall it was made for. Links from before a wall had versions are about the first one, and a
 * link without a layout is about the wall as it is now.
 */
export function wallOfLink(search: string, now: WallTemplate, older: readonly WallTemplate[]): WallTemplate {
  const query = new URLSearchParams(search);
  const asked = query.get('v') ?? (query.has('prints') || query.has('free') ? '1' : null);
  return older.find(({ version = 1 }) => String(version) === asked) ?? now;
}

function readSpace(text: string | null): Space | null {
  const [, over, width, height, fixed] = /^([a-z]+)_(\d{1,6})_(\d{1,6})(_fixed)?$/.exec(text ?? '') ?? [];
  if (!over || !Object.hasOwn(SPACES, over)) return null;
  const space: Space = { over: over as Over, width: Number(width), height: Number(height), ...(fixed && { fixed: true }) };
  return isSpaceLength(space.width) && isSpaceLength(space.height) ? space : null;
}

const ANYWHERE = { width: LARGEST_SPACE, height: LARGEST_SPACE };

/** On sale in this size, and upright. The customer's own photo always is, even before it is loaded. */
function isSold(slug: string | undefined, size: PosterSize, products: readonly Product[]): boolean {
  const product = findDesign(slug, products);
  return product !== undefined && hangs(product) && product.sizes.includes(size);
}

/** Prints may hang past the space the customer typed: the studio then says by how much. */
function readFree(text: string, products: readonly Product[]) {
  const free: FreePrint[] = [];
  let missing = 0;
  for (const part of text.split('.').filter(Boolean).slice(0, MOST_PRINTS)) {
    const [, size, x, y, design] = /^(a3|a4|a6)_(\d{1,6})_(\d{1,6})_([a-z0-9-]{1,80})$/.exec(part) ?? [];
    const print = { size: size as PosterSize, x: Number(x), y: Number(y), design: design ?? '' };
    const sold = isSold(design, print.size, products);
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

  const gap = GAPS.find((option) => String(option / 1000) === query.get('gap')) ?? start.gap;
  const asFree = query.get('free') ?? (start.free ? '' : null);
  if (asFree !== null) {
    const { free, missing } = readFree(asFree, products);
    const designs = free.map(({ design }) => design);
    // Numbers shift when a print is gone, so then none is chosen
    const tidy = query.has('tidy') || free.length === 0;
    return { designs, gap, selected: missing ? -1 : pick(free.length, -1), space, free, tidy, missing, ...from };
  }

  const asked = query.get('prints')?.split('.') ?? [];
  let missing = 0;
  const designs = slotSizes(wall).map((size, slot) => {
    const slug = asked[slot];
    if (!slug) return start.designs[slot]!;
    if (isSold(slug, size, products)) return slug;
    missing += 1;
    return start.designs[slot]!;
  });
  return {
    designs,
    gap,
    selected: pick(designs.length, start.selected),
    space,
    free: null,
    tidy: true,
    missing,
    ...from,
  };
}
