import { z } from 'zod';
import { formatRupees } from '~/domain/money';
import type { BagQuote, Blocker } from '~/domain/pricing';
import { LARGEST_PHOTO, MOST_PHOTOS } from '~/domain/photo-file';
import { bagSchema } from '~/lib/bag';
import { photoId, shotSchema } from '~/lib/photo-items';

/** A poster cut from a photo. The bag only holds its address, so an order says what it is. */
const cutSchema = z.object({ ...shotSchema.shape, id: photoId, wide: z.boolean() });

export const orderRequestSchema = z.object({
  items: bagSchema.min(1),
  handover: z.enum(['delivery', 'pickup']),
  firstName: z.string().trim().max(60),
  /** House number, street and area. Empty for stall pickup, like the two below. */
  address: z.string().trim().max(240).default(''),
  town: z.string().trim().max(60).default(''),
  pin: z.string().max(20),
  /** The customer says they may print these photos. Asked only when there are any. */
  mayPrint: z.boolean().default(false),
  cuts: z.array(cutSchema).max(500).default([]),
  /** The photo store is full, so the customer sends them on WhatsApp after saving. */
  photosLater: z.boolean().default(false),
  /** The total on the customer's screen, in paise. The server refuses to go on if it is wrong. */
  shownTotal: z.int().nonnegative(),
});
export type OrderRequest = z.infer<typeof orderRequestSchema>;

/** A photo as it will be sent: already made smaller. */
export const readyPhotoSchema = z.object({
  photo: photoId,
  bytes: z.int().min(1).max(LARGEST_PHOTO),
  width: z.int().min(1).max(20_000),
  height: z.int().min(1).max(20_000),
});
export type ReadyPhoto = z.infer<typeof readyPhotoSchema>;

/** What the live shop needs on top. The demo ignores it. */
export const checkoutSchema = orderRequestSchema.extend({
  /** This attempt to order. It stays the same until the order is saved, so two presses are one order. */
  checkout: z.uuid(),
  /** The attempt behind the order that this one takes the place of. */
  replaces: z.uuid().nullable(),
  photos: z.array(readyPhotoSchema).max(MOST_PHOTOS),
  /** From Cloudflare Turnstile. Good for one request. */
  robotToken: z.string().max(2048),
});
export type CheckoutRequest = z.infer<typeof checkoutSchema>;

export interface PreparedOrder {
  /** False in the demo. */
  saved: boolean;
  reference: string;
  message: string;
  /** Null until the shop has a WhatsApp number. A link without one opens no chat. */
  whatsappUrl: string | null;
}

export type OrderResult =
  | { status: 'ready'; order: PreparedOrder }
  | { status: 'priceChanged'; quote: BagQuote }
  | { status: 'fieldErrors'; errors: { firstName?: string; address?: string; town?: string; pin?: string; mayPrint?: string } }
  | { status: 'refused'; message: string };

export type CheckoutResult =
  | OrderResult
  /** Send these photos, each to its own address, then finish. */
  | { status: 'upload'; uploads: { photo: string; url: string }[] }
  /** These did not arrive, or are not what was announced. */
  | { status: 'photosMissing'; photos: string[] }
  | { status: 'storeFull' }
  /** This attempt already made an order with something else in it. The browser starts a new one. */
  | { status: 'usedUp' };

const PIECES = {
  a6: ['A6 print', 'A6 prints'],
  card: ['Polaroid-style print', 'Polaroid-style prints'],
  strip: ['photo strip', 'photo strips'],
} as const;

export function describeBlocker(blocker: Blocker): string {
  switch (blocker.reason) {
    case 'belowMinimumOrder':
      return `Add ${formatRupees(blocker.addMore)} more for delivery, or choose stall pickup.`;
    case 'piecesShort':
      return `Add ${blocker.addMore} more ${PIECES[blocker.item][blocker.addMore === 1 ? 0 : 1]}.`;
    case 'addOnNeedsPoster':
      return 'The 4 photo prints need an A3, an A4 or a wall in the same bag.';
    case 'notOnSale':
      return 'The photo calendar is not on sale yet. Remove it to go on.';
  }
}
