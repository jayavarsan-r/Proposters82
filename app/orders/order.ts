import { z } from 'zod';
import { formatRupees } from '~/domain/money';
import type { BagQuote, Blocker } from '~/domain/pricing';
import { bagSchema } from '~/lib/bag';

export const orderRequestSchema = z.object({
  items: bagSchema.min(1),
  handover: z.enum(['delivery', 'pickup']),
  firstName: z.string().trim().max(60),
  pin: z.string().max(20),
  /** The customer says they may print these photos. Asked only when there are any. */
  mayPrint: z.boolean().default(false),
  /** The total on the customer's screen, in paise. The server refuses to go on if it is wrong. */
  shownTotal: z.int().nonnegative(),
});
export type OrderRequest = z.infer<typeof orderRequestSchema>;

export interface PreparedOrder {
  reference: string;
  message: string;
  /** Null until the shop has a WhatsApp number. A link without one opens no chat. */
  whatsappUrl: string | null;
}

export type OrderResult =
  | { status: 'ready'; order: PreparedOrder }
  | { status: 'priceChanged'; quote: BagQuote }
  | { status: 'fieldErrors'; errors: { firstName?: string; pin?: string; mayPrint?: string } }
  | { status: 'refused'; message: string };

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
