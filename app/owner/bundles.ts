import { z } from 'zod';
import { isStored, storedPicture } from '~/data/pictures';
import { POSTER_SIZES, type PosterSize } from '~/domain/sizes';
import { countSizes } from '~/domain/walls';

/** Split posters and wall collections from the catalogue, in the names of supabase/migrations/20261231100000_bundles.sql. */
export const bundleSchema = z.object({
  id: z.string(),
  kind: z.enum(['split', 'collection']),
  slug: z.string(),
  sku: z.string(),
  title: z.string(),
  description: z.string(),
  searchWords: z.array(z.string()),
  category: z.string(),
  tier: z.enum(['mini', 'standard', 'premium', 'ultimate']).nullable(),
  /** In words, such as "4 sheets (2 x 2)". */
  configuration: z.string(),
  width: z.int().positive(),
  height: z.int().positive(),
  sheets: z.object({ a3: z.int(), a4: z.int(), a6: z.int() }) satisfies z.ZodType<Record<PosterSize, number>>,
  /** The main one first. */
  pictures: z.array(z.object({ picture: z.string().refine(isStored), alt: z.string() })).min(1),
  price: z.int().positive().nullable(),
  status: z.enum(['draft', 'published', 'archived']),
});
export type Bundle = z.infer<typeof bundleSchema>;

export const KIND_LABEL = { split: 'Split poster', collection: 'Wall collection' } as const;
export const TIER_LABEL = { mini: 'Mini', standard: 'Standard', premium: 'Premium', ultimate: 'Ultimate' } as const;

/** "Wall collection, Mini". */
export const kindOf = ({ kind, tier }: Pick<Bundle, 'kind' | 'tier'>) => (tier ? `${KIND_LABEL[kind]}, ${TIER_LABEL[tier]}` : KIND_LABEL[kind]);

/** "4 A4 and 2 A6 prints". */
export const sheetsText = ({ sheets }: Pick<Bundle, 'sheets'>) => countSizes(POSTER_SIZES.flatMap((size) => Array.from({ length: sheets[size] }, () => size)));

/** What a picture shows, from the end of its text: "Shelby, wall preview" is one on a wall. */
export function pictureName(alt: string, title: string): string {
  const what = alt.startsWith(`${title}, `) ? alt.slice(title.length + 2) : '';
  return { '': 'The whole set', 'wall preview': 'On a wall', layout: 'Sizes and places', [GUIDE]: 'How to place it' }[what] ?? 'Picture';
}
/** The end of the text of the picture with a number on every sheet. */
export const GUIDE = 'how to place it';

/** What a collection holds: "Centre: 2 x A4 (1 x 2)" is one picture on two A4 sheets, and the rest hangs around it. */
export function partsOf({ configuration, sheets }: Pick<Bundle, 'configuration' | 'sheets'>): { centre: { size: PosterSize; sheets: number }; around: Record<PosterSize, number> } | null {
  const [, count, paper] = /^Centre: (\d+) x (A[346])\b/.exec(configuration) ?? [];
  const size = POSTER_SIZES.find((one) => one === paper?.toLowerCase());
  if (!count || !size || sheets[size] < Number(count)) return null;
  return { centre: { size, sheets: Number(count) }, around: { ...sheets, [size]: sheets[size] - Number(count) } };
}

/** `address` turns the name of a stored picture into its address. */
export const bundlePicture = (picture: string, width: 400 | 800 | 1600, address: (path: string) => string) => address(storedPicture(picture, width));
