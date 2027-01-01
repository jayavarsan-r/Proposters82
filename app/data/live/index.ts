import { z } from 'zod';
import type { ShopRules } from '~/domain/pricing';
import type { WallTemplate } from '~/domain/walls';
import type { Supabase } from '~/supabase/client.server';
import { POLICY_NAMES } from '../../domain/policies';
import { fileName, pictureAddress } from '../../domain/picture-address';
import { GAPS } from '../../domain/walls';
import { bundlePictures, shopBundleSchema } from '../bundles';
import { wallPreview, withPictures } from '../pictures';
import type { ShopData } from '../shop-data';

const paise = z.int().nonnegative();
const pieces = z.int().positive();
const size = z.enum(['a3', 'a4', 'a6']);

export const rulesSchema: z.ZodType<ShopRules> = z.object({
  poster: z.object({ a3: paise, a4: paise, a6: paise }),
  card: paise,
  strip: paise,
  cardAddOn: paise,
  calendar: paise.nullable(),
  minimumPieces: z.object({ a6: pieces, card: pieces, strip: pieces }),
  delivery: z.object({ charge: paise, freeFrom: paise, minimumOrder: paise }),
  offers: z.object({
    cards: z.object({ from: paise.nullable(), count: pieces }),
    posters: z.object({ from: paise.nullable(), count: pieces }),
    photos: z.object({ from: paise.nullable() }),
    a6: z.object({ of: pieces, free: z.int().nonnegative() }),
    wallPhoto: z.object({ off: paise.nullable(), from: paise }),
  }),
  stripBorders: z.object({ side: paise, top: paise, gap: paise, bottom: paise }),
  photoTimes: z.object({ unfinishedHours: pieces, unconfirmedDays: pieces, closedDays: pieces }),
});

const settingsSchema = z.object({
  rules: rulesSchema,
  whatsappNumber: z.string().nullable(),
  stallAddress: z.string().nullable(),
  stallHours: z.string().nullable(),
  policies: z.partialRecord(z.enum(POLICY_NAMES), z.string()),
});

const wallSchema = z.object({
  slug: z.string(), code: z.string(), name: z.string(), rows: z.array(z.array(z.union([size, z.array(size)]))),
  defaultGap: z.literal([...GAPS]), setSaving: paise, defaultDesigns: z.array(z.string()),
  theme: z.string().nullable(), pack: z.boolean(), version: pieces,
});

const toWall = ({ theme, pack, version, ...wall }: z.infer<typeof wallSchema>): WallTemplate => ({
  ...wall,
  shareImage: wallPreview(wall.slug),
  ...(theme !== null && { theme }),
  ...(pack && { pack }),
  ...(version > 1 && { version }),
});

const catalogueSchema = z.object({
  collections: z.array(z.object({ slug: z.string(), name: z.string(), searchWords: z.array(z.string()) })),
  products: z.array(
    z.object({
      slug: z.string(), sku: z.string(), title: z.string(), titleTamil: z.string().nullable(),
      collections: z.array(z.string()), description: z.string(), searchWords: z.array(z.string()),
      picture: z.string(), wide: z.boolean(), sheet: z.boolean(), sizes: z.array(size), enlarged: z.array(size),
      prices: z.partialRecord(size, paise),
    }),
  ),
  walls: z.array(wallSchema),
  olderWalls: z.array(wallSchema),
});

/** Loads once, and again when the answer is older than `keepFor`. A failed try is not kept. */
function remember<Value>(load: () => Promise<Value>, keepFor: number): () => Promise<Value> {
  let kept: { at: number; value: Promise<Value> } | null = null;
  return () => {
    if (kept && Date.now() - kept.at < keepFor) return kept.value;
    const next = { at: Date.now(), value: load() };
    kept = next;
    next.value.catch(() => {
      if (kept === next) kept = null;
    });
    return next.value;
  };
}

/**
 * The shop in Supabase. A build asks for the same data on hundreds of pages, and each free gigabyte
 * counts, so answers are kept for `keepFor` milliseconds. Orders use a new one of these, so they never
 * see an old price.
 */
export function liveShopData(supabase: Supabase, keepFor: number): ShopData {
  const catalogue = remember(async () => {
    const { collections, products, walls, olderWalls } = catalogueSchema.parse(await supabase.asVisitor('shop_catalogue'));
    return {
      collections: collections.map(({ searchWords, ...collection }) => ({ ...collection, ...(searchWords.length > 0 && { searchWords }) })),
      products: products.map(({ titleTamil, wide, sheet, enlarged, prices, ...design }) =>
        withPictures({
          ...design,
          ...(Object.keys(prices).length > 0 && { prices }),
          ...(titleTamil !== null && { titleTamil }),
          ...(enlarged.length > 0 && { enlarged }),
          ...(wide && { wide }),
          ...(sheet && { sheet }),
        }, (path) => pictureAddress(path, `${design.slug}-poster`)),
      ),
      walls: walls.map(toWall),
      olderWalls: olderWalls.map(toWall),
    };
  }, keepFor);

  const sets = remember(async () => {
    const bundles = z.array(shopBundleSchema).parse(await supabase.asVisitor('shop_bundles'));
    return bundles.map(({ pictures, ...set }) => ({ ...set, pictures: bundlePictures(pictures, (path, alt) => pictureAddress(path, fileName(alt))) }));
  }, keepFor);

  const settings = remember(async () => {
    const answer = await supabase.asServer('shop_settings');
    if (answer === null) throw new Error('The database is empty. Run "npm run fill-database" first.');
    return settingsSchema.parse(answer);
  }, keepFor);

  return {
    collections: async () => (await catalogue()).collections,
    products: async () => (await catalogue()).products,
    walls: async () => (await catalogue()).walls,
    olderWalls: async () => (await catalogue()).olderWalls,
    sets,
    rules: async () => (await settings()).rules,
    stall: async () => {
      const { stallAddress, stallHours } = await settings();
      return { address: stallAddress, hours: stallHours };
    },
    policies: async () => (await settings()).policies,
    findPinState: async (pin) => z.string().nullable().parse(await supabase.asServer('pin_state', { p_pin: pin })),
    whatsappNumber: async () => (await settings()).whatsappNumber,
  };
}
