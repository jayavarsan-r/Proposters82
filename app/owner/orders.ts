import { z } from 'zod';
import { ORDER_STAGES, PAYMENTS } from '~/domain/order-stage';

/** What the database says about orders, in the names of supabase/migrations/20261231090000_portal_orders.sql. */
const paise = z.int();
const gaps = { quoteMissing: z.boolean(), photoMissing: z.boolean(), proofOpen: z.boolean() };
const state = { stage: z.enum(ORDER_STAGES), payment: z.enum(PAYMENTS), handover: z.enum(['delivery', 'pickup']), ...gaps };
const size = z.enum(['a3', 'a4', 'a6']);

export const orderRowSchema = z.object({
  ...state,
  reference: z.string(),
  firstName: z.string(),
  total: paise,
  createdAt: z.string(),
  printedAt: z.string().nullable(),
  photosLater: z.boolean(),
  pieces: z.int(),
  /** Names of pictures. The server turns them into addresses. */
  pictures: z.array(z.string()),
});
export type OrderRow = z.infer<typeof orderRowSchema>;

export const LISTS = ['reply', 'pay', 'print', 'send'] as const;
const list = z.object({ count: z.int(), orders: z.array(orderRowSchema) });
export const todaySchema = z.object({ reply: list, pay: list, print: list, send: list });
export type Today = z.infer<typeof todaySchema>;

const cropSchema = z.object({ fit: z.enum(['fill', 'fit']), zoom: z.number(), x: z.number(), y: z.number() });

/** What a proof is made of. The files stay on the owner's computer. */
export const PROOF_SIZES = ['a3', 'a4', 'a6', 'card', 'strip'] as const;
export const proofFileSchema = z.object({
  name: z.string().min(1).max(200),
  bytes: z.int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  width: z.int().positive(),
  height: z.int().positive(),
  size: z.enum(PROOF_SIZES),
  copies: z.int().min(1).max(200),
});
export type ProofFile = z.infer<typeof proofFileSchema>;

const photoSchema = z.object({
  id: z.string(),
  crop: cropSchema.nullable(),
  caption: z.string(),
  copies: z.int(),
  /** Null when it is not here: it comes on WhatsApp, or it was deleted. */
  file: z.object({ id: z.string(), path: z.string(), width: z.int(), height: z.int() }).nullable(),
  deleted: z.boolean(),
});

const itemSchema = z.object({
  id: z.string(),
  wallId: z.string().nullable(),
  place: z.int(),
  kind: z.enum(['poster', 'cards', 'addOn', 'strip', 'calendar', 'request', 'set', 'gift']),
  quantity: z.int(),
  price: paise.nullable(),
  size: size.nullable(),
  wide: z.boolean(),
  enlarged: z.boolean(),
  slug: z.string().nullable(),
  sku: z.string().nullable(),
  title: z.string(),
  x: z.int().nullable(),
  y: z.int().nullable(),
  details: z.record(z.string(), z.unknown()).nullable(),
  picture: z.string().nullable(),
  photos: z.array(photoSchema),
  proofs: z.array(z.object({ id: z.string(), version: z.int(), files: z.array(proofFileSchema), createdAt: z.string(), approvedAt: z.string().nullable() })),
});
export type OrderItem = z.infer<typeof itemSchema>;
export type OrderPhoto = z.infer<typeof photoSchema>;

const wallSchema = z.object({
  id: z.string(), place: z.int(), slug: z.string(), name: z.string(), free: z.boolean(), gap: z.int(),
  width: z.int(), height: z.int(), saving: paise, price: paise,
});
export type OrderWall = z.infer<typeof wallSchema>;

export const orderSchema = z.object({
  ...state,
  id: z.string(),
  reference: z.string(),
  firstName: z.string(),
  pin: z.string().nullable(),
  /** Null for stall pickup, and once the daily job deleted it. */
  address: z.string().nullable(),
  cancelReason: z.string().nullable(),
  message: z.string(),
  prints: paise,
  quoteNeeded: z.boolean(),
  quote: paise.nullable(),
  delivery: paise.nullable(),
  discount: paise,
  total: paise,
  courierCost: paise,
  packingCost: paise,
  courierName: z.string().nullable(),
  courierNumber: z.string().nullable(),
  privateNote: z.string(),
  photosLater: z.boolean(),
  createdAt: z.string(),
  printedAt: z.string().nullable(),
  walls: z.array(wallSchema),
  items: z.array(itemSchema),
});
export type Order = z.infer<typeof orderSchema>;

export const PAYMENT_WAYS = { upi: 'UPI', cash: 'Cash', bank: 'Bank', other: 'Other' } as const;
const WAYS = Object.keys(PAYMENT_WAYS) as [keyof typeof PAYMENT_WAYS, ...(keyof typeof PAYMENT_WAYS)[]];

export const orderPageSchema = orderSchema.extend({
  payments: z.array(
    z.object({
      id: z.string(), kind: z.enum(['payment', 'refund']), amount: paise, method: z.enum(WAYS), receivedOn: z.string(), note: z.string(), voided: z.boolean(),
    }),
  ),
  events: z.array(z.object({ at: z.string(), who: z.string(), event: z.string(), details: z.record(z.string(), z.unknown()).nullable() })),
});
export type OrderPage = z.infer<typeof orderPageSchema>;

/** What came in, less what went back. */
export const receivedOf = (payments: OrderPage['payments']): number =>
  payments.reduce((sum, { kind, amount, voided }) => (voided ? sum : kind === 'payment' ? sum + amount : sum - amount), 0);
