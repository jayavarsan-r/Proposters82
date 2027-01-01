import { z } from 'zod';
import type { SetPicture } from '~/domain/sets';
import type { PosterSize } from '~/domain/sizes';
import { isStored, storedPicture } from './pictures';

/** A published set as visitors get it, in the names of supabase/migrations/20270101090000_sell_bundles.sql. */
export const shopBundleSchema = z.object({
  kind: z.enum(['split', 'collection']),
  slug: z.string(),
  sku: z.string(),
  title: z.string(),
  description: z.string(),
  searchWords: z.array(z.string()),
  category: z.string(),
  tier: z.enum(['mini', 'standard', 'premium', 'ultimate']).nullable(),
  configuration: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  sheets: z.object({ a3: z.int(), a4: z.int(), a6: z.int() }) satisfies z.ZodType<Record<PosterSize, number>>,
  /** The main one first. */
  pictures: z.array(z.object({ picture: z.string().refine(isStored), alt: z.string() })).min(1),
  price: z.int().positive(),
});

/** The same for the portal, which has drafts too. */
export const bundleSchema = shopBundleSchema.extend({
  id: z.string(),
  price: z.int().positive().nullable(),
  status: z.enum(['draft', 'published', 'archived']),
  /** How many of its sheets have a print file that the planner knows. */
  printFiles: z.int(),
});
export type Bundle = z.infer<typeof bundleSchema>;

/** `address` turns the name of a stored picture into its address. */
export const bundlePictures = (pictures: Bundle['pictures'], address: (path: string, alt: string) => string): SetPicture[] =>
  pictures.map(({ picture, alt }) => ({
    alt, small: address(storedPicture(picture, 400), alt), medium: address(storedPicture(picture, 800), alt), large: address(storedPicture(picture, 1600), alt),
  }));
