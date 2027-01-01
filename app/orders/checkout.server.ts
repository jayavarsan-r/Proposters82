import { z } from 'zod';
import type { ShopData } from '~/data/shop-data';
import { readJpegSize } from '~/domain/photo-file';
import { mayTakePhotos, MOST_UPLOADED } from '~/domain/photo-upload';
import { createReference } from '~/domain/reference';
import { photosFor } from '~/lib/bag';
import { SupabaseError, type Supabase } from '~/supabase/client.server';
import { giftsFor } from './gifts.server';
import { checkoutSchema, type CheckoutRequest, type CheckoutResult } from './order';
import { checkOrder, messageFor, readyOrder, UNREADABLE, type CheckedOrder } from './prepare.server';
import { writeRecord } from './record.server';

export interface Checkout {
  supabase: Supabase;
  /** Read afresh for each order, so an old price is never used. */
  shop: ShopData;
  isHuman: (token: string) => Promise<boolean>;
}

const photoSchema = z.object({
  id: z.string(),
  photo: z.string(),
  path: z.string(),
  bytes: z.int(),
  width: z.int(),
  height: z.int(),
  checked: z.boolean(),
});
type StoredPhoto = z.infer<typeof photoSchema>;

const savedSchema = z.object({ reference: z.string(), message: z.string() });
const startedSchema = z.union([
  z.object({ order: savedSchema.extend({ same: z.boolean() }) }),
  z.object({ photos: z.array(photoSchema) }),
]);
/** What the database keeps of an attempt. The robot token is used up, and the id is the row's own. */
const keptSchema = checkoutSchema.omit({ robotToken: true, checkout: true });
const openedSchema = z.object({ request: keptSchema, order: savedSchema.nullable(), photos: z.array(photoSchema) }).nullable();

const ROBOT = {
  status: 'refused',
  message: 'We could not tell that you are not a robot. Wait a moment, then try again.',
} as const;
const PHOTO_GONE = { status: 'refused', message: 'A photo in your bag is missing. Edit that print and pick another.' } as const;
const TOO_MUCH = {
  status: 'refused',
  message: 'Your photos are over 40 MB together. Take some out and order them separately.',
} as const;

/** Every photo the order prints, each once. Null when a poster does not say which photo it is. */
function photosNeeded({ items, cuts }: Pick<CheckoutRequest, 'items' | 'cuts'>): string[] | null {
  const needed = items.flatMap((item) => photosFor(item, cuts));
  return needed.includes(null) ? null : [...new Set(needed as string[])];
}

/**
 * The first half of an order: checks it, and gives an upload address for each photo. An order without
 * photos is saved at once.
 */
export async function startCheckout(input: unknown, { supabase, shop, isHuman }: Checkout): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return UNREADABLE;
  const { checkout, robotToken, ...request } = parsed.data;
  const checked = await checkOrder(request, shop);
  if (checked.status !== 'sound') return checked;

  const needed = photosNeeded(request);
  if (needed === null) return PHOTO_GONE;
  const sending = request.photosLater ? [] : request.photos.filter(({ photo }) => needed.includes(photo));
  if (!request.photosLater && !needed.every((id) => sending.some(({ photo }) => photo === id))) return PHOTO_GONE;
  const bytes = sending.reduce((total, photo) => total + photo.bytes, 0);
  if (bytes > MOST_UPLOADED) return TOO_MUCH;

  if (!(await isHuman(robotToken))) return ROBOT;
  if (sending.length > 0 && !mayTakePhotos(z.int().parse(await supabase.asServer('storage_used')), bytes)) {
    return { status: 'storeFull' };
  }

  const kept: z.infer<typeof keptSchema> = { ...request, photos: sending };
  const started = startedSchema.parse(
    await supabase.asServer('start_checkout', { p_checkout: checkout, p_request: kept, p_photos: sending }),
  );
  if ('order' in started) {
    const { same, ...order } = started.order;
    return same ? readyOrder({ saved: true, ...order }, shop) : { status: 'usedUp' };
  }
  const missing = started.photos.filter((photo) => !photo.checked);
  if (missing.length === 0) return saveChecked(checkout, checked, request.replaces, started.photos, { supabase, shop });
  return {
    status: 'upload',
    uploads: await Promise.all(missing.map(async ({ photo, path }) => ({ photo, url: await supabase.photos.uploadLink(path) }))),
  };
}

/** The second half: looks at the files that arrived, works out every price once more, and saves. */
export async function finishCheckout(input: unknown, { supabase, shop }: Omit<Checkout, 'isHuman'>): Promise<CheckoutResult> {
  const id = z.object({ checkout: z.uuid() }).safeParse(input);
  if (!id.success) return UNREADABLE;
  const { checkout } = id.data;
  const opened = openedSchema.parse(await supabase.asServer('read_checkout', { p_checkout: checkout }));
  if (!opened) return { status: 'refused', message: 'This order took too long. Press the button to start again.' };
  if (opened.order) return readyOrder({ saved: true, ...opened.order }, shop);

  // Photos first: once they are looked at, accepting a new price does not send them again
  const { request } = opened;
  const photos = request.photos.map((sent) =>
    opened.photos.find(
      ({ photo, bytes, width, height }) =>
        photo === sent.photo && bytes === sent.bytes && width === sent.width && height === sent.height,
    ),
  );
  const present = photos.filter((photo) => photo !== undefined);
  const looks = await Promise.all(
    present.filter((photo) => !photo.checked).map(async (photo) => ({ photo, look: await lookAt(photo, supabase) })),
  );
  const good = looks.filter(({ look }) => look === 'good').map(({ photo }) => photo.id);
  const bad = looks.filter(({ look }) => look === 'bad').map(({ photo }) => photo);
  if (looks.length > 0) {
    await supabase.asServer('note_photos', { p_checkout: checkout, p_good: good, p_bad: bad.map((photo) => photo.id) });
  }
  if (bad.length > 0) await supabase.photos.remove(bad.map(({ path }) => path));
  const missing = request.photos.filter(
    (_, index) => !photos[index] || looks.some(({ photo, look }) => photo === photos[index] && look !== 'good'),
  );
  if (missing.length > 0) return { status: 'photosMissing', photos: missing.map(({ photo }) => photo) };

  const checked = await checkOrder(request, shop);
  if (checked.status !== 'sound') return checked;
  return saveChecked(checkout, checked, request.replaces, present, { supabase, shop });
}

/** Enough to find the size of any JPEG that our own page writes. */
const HEAD = 64 * 1024;

/** Looks at the file itself: its name and what the browser said about it prove nothing. */
export async function lookAt(photo: Pick<StoredPhoto, 'path' | 'bytes' | 'width' | 'height'>, supabase: Supabase): Promise<'good' | 'bad' | 'missing'> {
  const file = await supabase.photos.readStart(photo.path, HEAD);
  if (!file) return 'missing';
  const size = readJpegSize(file.head);
  return file.size === photo.bytes && size?.width === photo.width && size.height === photo.height ? 'good' : 'bad';
}

async function saveChecked(
  checkout: string,
  order: CheckedOrder,
  replaces: string | null,
  photos: readonly StoredPhoto[],
  { supabase, shop }: Omit<Checkout, 'isHuman'>,
): Promise<CheckoutResult> {
  const assetOf = (id: string) => photos.find(({ photo }) => photo === id)?.id ?? null;
  const gifts = await giftsFor(order, { supabase, shop });
  for (let tries = 3; ; tries -= 1) {
    const reference = createReference();
    const record = writeRecord(order, reference, messageFor(order, reference), assetOf, gifts);
    try {
      const saved = savedSchema.parse(
        await supabase.asServer('save_order', { p_checkout: checkout, p_order: record, p_replaces: replaces }),
      );
      return await readyOrder({ saved: true, ...saved }, shop);
    } catch (error) {
      // Another order has this reference. There are 887 million, so a new one will do.
      if (tries > 1 && error instanceof SupabaseError && error.code === '23505') continue;
      throw error;
    }
  }
}
