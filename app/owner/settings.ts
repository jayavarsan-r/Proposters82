import { z } from 'zod';
import { rulesSchema } from '~/data/live';
import { BLANK, POLICY_NAMES, type PolicyName } from '~/domain/policies';
import { TEMPLATES } from '~/domain/sheets';

export const rulesOnlySchema = z.object({ rules: rulesSchema });

/** The texts of the help pages, with what belongs into each. */
export const POLICIES: Record<PolicyName, { label: string; help: string }> = {
  shipping: { label: 'Delivery', help: 'How long printing and the courier take, and what happens when it is late. The page adds your prices by itself.' },
  returns: { label: 'Returns and refunds', help: 'Damaged or wrong prints, changing one’s mind, and when a refund arrives.' },
  privacy: { label: 'Privacy', help: 'The page already says what is saved, for how long and what is counted. Add how people reach you about it.' },
  seller: { label: 'Who sells here', help: 'Your legal name or that of your business, the full postal address, and an email or phone number.' },
  grievance: { label: 'Complaints', help: 'The name and role of the person who answers complaints, and how to reach them.' },
};

export const settingsSchema = z.object({
  rules: rulesSchema,
  whatsappNumber: z.string().nullable(),
  stallAddress: z.string().nullable(),
  stallHours: z.string().nullable(),
  policies: z.partialRecord(z.enum(POLICY_NAMES), z.string()),
  sheetMargin: z.int(),
  templates: z.array(z.object({ slug: z.enum(TEMPLATES), name: z.string(), on: z.boolean(), cost: z.int() })),
});
export type Settings = z.infer<typeof settingsSchema>;

const mm = (from: number, to: number, what: string) =>
  z.string().trim().transform((text, context) => {
    const value = Number(text.replace(',', '.'));
    if (/^\d{1,2}([.,]\d)?$/.test(text) && value >= from && value <= to) return Math.round(value * 100);
    context.addIssue({ code: 'custom', message: `${what}: ${from} to ${to} mm.` });
    return z.NEVER;
  });
const count = (from: number, to: number, what: string) =>
  z.string().trim().transform((text, context) => {
    const value = Number(text);
    if (/^\d{1,3}$/.test(text) && value >= from && value <= to) return value;
    context.addIssue({ code: 'custom', message: `${what}: a whole number from ${from} to ${to}.` });
    return z.NEVER;
  });
const text = (most: number) => z.string().transform((value) => value.replace(/\r\n/g, '\n').trim()).pipe(z.string().max(most, `This text is too long. ${most} letters fit.`));

/** A half-finished promise must not reach a customer. */
const policyText = (name: PolicyName) =>
  text(5000).refine((typed) => !typed.includes(BLANK), `“${POLICIES[name].label}” still has a gap: ${BLANK}. Fill it in or take it out.`);

/** "+91 98765 43210" and "98765 43210" become 919876543210. Empty is none. */
export const phoneNumber = z.string().transform((typed, context) => {
  const digits = typed.replace(/\D/g, '');
  if (digits === '' && typed.trim() === '') return null;
  const full = digits.length === 10 ? `91${digits}` : digits;
  if (/^[1-9]\d{10,14}$/.test(full)) return full;
  context.addIssue({ code: 'custom', message: 'WhatsApp number: 10 digits, or more with a country code.' });
  return z.NEVER;
});

/** The form of the settings page, field by field. The money fields come from `portal.server`. */
export const settingsFields = {
  whatsapp: phoneNumber, stallAddress: text(300), stallHours: text(200),
  leastA6: count(1, 99, 'Fewest A6 prints'), leastCard: count(1, 99, 'Fewest cards'), leastStrip: count(1, 99, 'Fewest strips'),
  cardsCount: count(1, 20, 'Surprise prints'), postersCount: count(1, 10, 'Mystery posters'), a6Of: count(2, 100, 'A6 posters to take'), a6Free: count(0, 50, 'Free A6 posters'),
  side: mm(2, 8, 'White at the sides'), top: mm(2, 10, 'White at the top'), gap: mm(1, 8, 'White between the photos'), bottom: mm(3, 30, 'White at the bottom'),
  margin: mm(0, 15, 'White edge of a sheet'),
  unfinishedHours: count(1, 72, 'Hours for unfinished orders'), unconfirmedDays: count(1, 60, 'Days for orders that were not confirmed'), closedDays: count(1, 90, 'Days after delivery'),
  ...(Object.fromEntries(POLICY_NAMES.map((name) => [name, policyText(name)])) as Record<PolicyName, ReturnType<typeof policyText>>),
};

/** The parts of `next` that are new. The shop needs a new build only for some of them. */
export function changedParts<Part extends object>(now: Part, next: Part): Partial<Part> {
  // Postgres sorts the names inside an object, so they are sorted here too
  const same = (value: unknown): string => JSON.stringify(value, (_, inner: unknown) => (inner && typeof inner === 'object' && !Array.isArray(inner) ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : 1))) : inner));
  return Object.fromEntries(Object.entries(next).filter(([name, value]) => same(value) !== same(now[name as keyof Part]))) as Partial<Part>;
}
