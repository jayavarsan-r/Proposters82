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

/** How wide the web copies of a design are. Only these are stored. */
export const PICTURE_WIDTHS = [400, 800, 1600] as const;

/** What the portal sends to make or change a design. */
export const designInput = z.object({
  id: z.uuid(),
  sku: z.string().trim().min(2, 'Give it a code, such as PP-N-001.').max(40),
  title: z.string().trim().min(1, 'Give the design a title.').max(80),
  titleTamil: z.string().trim().max(80),
  description: z.string().trim().max(400),
  searchWords: z.array(z.string().max(40)).max(40),
  collections: z.array(z.string().max(60)).max(20),
  picture: z.string().max(80),
  wide: z.boolean(),
  cutChecked: z.boolean(),
  sizes: z.array(z.object({ size, enlarged: z.boolean(), price: z.int().positive().nullable(), cost: z.int().nonnegative().nullable() })).min(1, 'Sell it in one size at least.').max(3),
  files: z.array(designFileSchema).max(3).optional(),
});
export type DesignInput = z.infer<typeof designInput>;

/** The words of the database for a design it could not save. */
export const DESIGN_WORDS = {
  skuTaken: 'Another design has this code.',
  noSize: 'Sell it in one size at least.',
  onWall: 'A ready wall in the shop needs a size you took away. Change that wall first.',
};

/** In the names of the database. */
export const toDatabase = ({ titleTamil, searchWords, ...design }: DesignInput) => ({ ...design, title_tamil: titleTamil, search_words: searchWords });

/** "thalapathy_red-smoke (2).png" becomes "Thalapathy red smoke 2". */
export function titleFrom(fileName: string): string {
  const words = fileName.replace(/\.[^.]+$/, '').replace(/\.(a3|a4|a6)$/i, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  return (words.charAt(0).toUpperCase() + words.slice(1)).slice(0, 80) || 'New design';
}

/** "red, smoke , ரஜினி" becomes three words. */
export const wordsFrom = (text: string): string[] => [...new Set(text.split(/[,\n]/).map((word) => word.trim()).filter(Boolean))];

/** What a design still needs before it can be in the shop. */
export function missingParts({ description, collections }: Pick<OwnerDesign, 'description' | 'collections'>): string[] {
  return [...(collections.length === 0 ? ['a collection'] : []), ...(description.trim() === '' ? ['a description'] : [])];
}
