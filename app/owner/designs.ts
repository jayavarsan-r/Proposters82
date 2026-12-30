import { z } from 'zod';
import type { PosterSize } from '~/domain/sizes';

/** Designs and collections as the owner sees them, in the names of supabase/migrations/20261231090100_portal_shop.sql. */
const size = z.enum(['a3', 'a4', 'a6']);

export const designFileSchema = z.object({
  madeFor: size, name: z.string().min(1).max(200), bytes: z.int().positive(), sha256: z.string().regex(/^[0-9a-f]{64}$/), width: z.int().positive(), height: z.int().positive(),
});
export type DesignFile = z.infer<typeof designFileSchema>;

export const designSchema = z.object({
  id: z.string(),
  slug: z.string(),
  sku: z.string(),
  title: z.string(),
  titleTamil: z.string().nullable(),
  description: z.string(),
  searchWords: z.array(z.string()),
  collections: z.array(z.string()),
  /** The name of its picture. The server turns it into an address. */
  picture: z.string(),
  wide: z.boolean(),
  sheet: z.boolean(),
  status: z.enum(['draft', 'published', 'archived']),
  cutChecked: z.boolean(),
  everPublished: z.boolean(),
  sizes: z.array(z.object({ size, enlarged: z.boolean(), price: z.int().nullable(), cost: z.int().nullable() })),
  files: z.array(designFileSchema),
});
export type OwnerDesign = z.infer<typeof designSchema>;

export const collectionSchema = z.object({ slug: z.string(), name: z.string(), searchWords: z.array(z.string()) });
export type OwnerCollection = z.infer<typeof collectionSchema>;
export const designsSchema = z.object({ collections: z.array(collectionSchema), designs: z.array(designSchema) });

export const STATUS_LABEL = { draft: 'Draft', published: 'In the shop', archived: 'Archived' } as const;

/** "smoke.a3.png" is the A3 print file of the design smoke. */
export function readFileName(name: string): { slug: string; madeFor: PosterSize } | null {
  const [, slug, madeFor] = /^([a-z0-9-]+)\.(a3|a4|a6)\.(?:png|jpe?g)$/i.exec(name) ?? [];
  return slug && madeFor ? { slug: slug.toLowerCase(), madeFor: madeFor.toLowerCase() as PosterSize } : null;
}
