import { z } from 'zod';
import { withPictures } from '~/data/pictures';
import type { Product } from '~/domain/catalogue';
import { GAPS, type WallTemplate } from '../domain/walls';
import type { OwnerDesign } from './designs';

const size = z.enum(['a3', 'a4', 'a6']);

/** A ready wall as the database keeps it: rows of paper sizes, and what hangs in each place. */
export const wallDraftSchema = z.object({
  name: z.string().trim().min(1, 'Give the wall a name.').max(60),
  rows: z.array(z.array(z.union([size, z.array(size).min(1)])).min(1)).min(1, 'Hang a poster first.'),
  defaultGap: z.literal([...GAPS]),
  setSaving: z.int().nonnegative(),
  defaultDesigns: z.array(z.string()).min(1),
  theme: z.string().nullable(),
  pack: z.boolean(),
});
export type WallDraft = z.infer<typeof wallDraftSchema>;

export const ownerWallSchema = z.object({
  id: z.string(), slug: z.string(), code: z.string(), status: z.enum(['draft', 'published', 'archived']), version: z.int(),
  live: wallDraftSchema.nullable(),
  draft: wallDraftSchema.nullable(),
});
export type OwnerWall = z.infer<typeof ownerWallSchema>;

/** What the owner is working on: the draft, or else what is in the shop. */
export const workOf = ({ draft, live }: OwnerWall): WallDraft => (draft ?? live)!;

/** The same wall for the shop's own code. */
export const toTemplate = ({ slug, code }: Pick<OwnerWall, 'slug' | 'code'>, { theme, pack, ...draft }: WallDraft): WallTemplate => ({
  slug, code, ...draft, shareImage: null, ...(theme !== null && { theme }), ...(pack && { pack }),
});

/** The designs in the shop, for the studio in the portal. They may be newer than the pages of the shop. */
export const toProducts = (designs: readonly OwnerDesign[], address: (path: string) => string): Product[] =>
  designs.filter(({ status }) => status === 'published').map(({ slug, sku, title, titleTamil, description, searchWords, collections, picture, wide, sheet, sizes }) => {
    const enlarged = sizes.filter((one) => one.enlarged).map((one) => one.size);
    return withPictures({
      slug, sku, title, description, searchWords, collections, picture,
      sizes: sizes.map((one) => one.size),
      prices: Object.fromEntries(sizes.flatMap((one) => (one.price === null ? [] : [[one.size, one.price]]))),
      ...(titleTamil !== null && { titleTamil }),
      ...(enlarged.length > 0 && { enlarged }),
      ...(wide && { wide }),
      ...(sheet && { sheet }),
    }, address);
  });
