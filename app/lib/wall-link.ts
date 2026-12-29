import type { Product } from '~/domain/catalogue';
import type { PosterSize } from '~/domain/sizes';
import { GAPS, slotSizes, type Gap, type WallTemplate } from '~/domain/walls';

export interface WallState {
  /** Product slugs in slot order. */
  designs: readonly string[];
  gap: Gap;
  /** The slot being changed, counted from 0. */
  selected: number;
}

/** The address of a wall in the studio. It holds the layout only: never photos or names. */
export function wallLink(slug: string, wall: WallState, editing?: string): string {
  const query = new URLSearchParams({
    prints: wall.designs.join('.'),
    gap: String(wall.gap / 1000),
    selected: String(wall.selected + 1),
  });
  if (editing) query.set('edit', editing);
  return `/wall/${slug}?${query}`;
}

export function startingWall(wall: WallTemplate): WallState {
  const largest = slotSizes(wall).findIndex((size) => size === 'a3');
  return { designs: wall.defaultDesigns, gap: wall.defaultGap, selected: Math.max(0, largest) };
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
  if (already >= 0) return wallLink(wall.slug, { ...start, selected: already });
  const slot = sizes.indexOf(size);
  // When the design already hangs in another size, the two change places. No design hangs twice.
  const designs = start.designs.map((slug, other) =>
    other === slot ? design : slug === design ? start.designs[slot]! : slug,
  );
  return wallLink(wall.slug, { ...start, designs, selected: slot });
}

/**
 * Reads a wall back from its address. Links get old and get edited by hand, so anything that does
 * not make sense falls back to the wall as designed, and `missing` counts designs we replaced.
 */
export function readWallLink(
  search: string,
  wall: WallTemplate,
  products: readonly Product[],
): WallState & { missing: number; editing: string | null } {
  const query = new URLSearchParams(search);
  const start = startingWall(wall);
  const sizes = slotSizes(wall);
  const asked = query.get('prints')?.split('.') ?? [];
  let missing = 0;
  const designs = sizes.map((size, slot) => {
    const slug = asked[slot];
    if (!slug) return start.designs[slot]!;
    if (products.some((product) => product.slug === slug && product.sizes.includes(size))) return slug;
    missing += 1;
    return start.designs[slot]!;
  });
  const slot = Number(query.get('selected')) - 1;
  return {
    designs,
    gap: GAPS.find((gap) => String(gap / 1000) === query.get('gap')) ?? start.gap,
    selected: Number.isInteger(slot) && slot in sizes ? slot : start.selected,
    missing,
    editing: query.get('edit'),
  };
}
