import type { Gap } from '~/domain/walls';

/** The address of a wall in the studio. It holds the layout only: never photos or names. */
export function wallLink(slug: string, wall: { designs: readonly string[]; gap: Gap; selected?: number }) {
  const query = new URLSearchParams({
    prints: wall.designs.join('.'),
    gap: String(wall.gap / 1000),
  });
  if (wall.selected !== undefined) query.set('selected', String(wall.selected + 1));
  return `/wall/${slug}?${query}`;
}
