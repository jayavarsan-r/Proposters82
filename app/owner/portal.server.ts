import { z } from 'zod';
import { data } from 'react-router';
import { smallPicture } from '~/data/pictures';
import type { Supabase } from '~/supabase/client.server';
import { requireOwner } from './session.server';

/** What every form in the portal gets back. A problem is a sentence for the owner. */
export interface Outcome {
  problem: string | null;
}

export type Owner = Awaited<ReturnType<typeof requireOwner>>;

/** Asks the database for something as this owner. */
export const ask = async <Schema extends z.ZodType>(owner: Owner, schema: Schema, name: string, args: Record<string, unknown> = {}): Promise<z.output<Schema>> =>
  schema.parse(await owner.supabase.asOwner(owner.token, name, args));

/** Null means it is done. The other words are in the migrations. */
const reason = z.string().nullable();
export const tell = (owner: Owner, name: string, args: Record<string, unknown>) => ask(owner, reason, name, args);

const CHANGED = 'Something changed in the meantime. The page is up to date now. Look again, then try once more.';

export function answer(owner: Owner, word: string | null, words: Record<string, string> = {}) {
  const problem = word === null ? null : (words[word] ?? CHANGED);
  // A page loads its data again after an answer that is no error. Here that is what the owner needs to see
  const stale = word !== null && (word === 'changed' || !(word in words));
  return data<Outcome>({ problem }, { headers: owner.headers, status: problem === null || stale ? 200 : 400 });
}
export const refuse = (owner: Owner, problem: string) => data<Outcome>({ problem }, { headers: owner.headers, status: 400 });

/** Whole rupees, as people type them: "1,250" and "₹1250". Empty is null. */
const rupeesTyped = z.string().transform((text, context) => {
  const plain = text.replace(/[₹,\s]/g, '');
  if (plain === '') return null;
  if (!/^\d{1,6}$/.test(plain)) {
    context.addIssue({ code: 'custom', message: 'Type whole rupees, such as 250.' });
    return z.NEVER;
  }
  return Number(plain) * 100;
});
export const maybeRupees = rupeesTyped;
export const someRupees = rupeesTyped.transform((value) => value ?? 0);
export const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a day.');

/** A list or a group of values that the page sends as one hidden field. */
export const jsonOf = <Schema extends z.ZodType>(schema: Schema, message = 'Something in this form is missing. Load the page again.') =>
  z.string().transform((text, context): z.output<Schema> => {
    let value: unknown;
    try {
      value = JSON.parse(text);
    } catch {
      value = undefined;
    }
    const read = schema.safeParse(value);
    if (read.success) return read.data;
    context.addIssue({ code: 'custom', message });
    return z.NEVER;
  });

/** Reads a form. The first thing wrong with it is the sentence to show. */
export function readFields<Shape extends z.ZodRawShape>(form: FormData, shape: Shape): { fields: z.output<z.ZodObject<Shape>>; problem: null } | { fields: null; problem: string } {
  const read = z.object(shape).safeParse(Object.fromEntries([...form].filter(([, value]) => typeof value === 'string')));
  if (read.success) return { fields: read.data, problem: null };
  return { fields: null, problem: read.error.issues[0]?.message ?? 'Something in this form is not right.' };
}

/** The small picture of a design, by the name the database keeps. Null when this build does not have it. */
export const pictureAddress = (supabase: Supabase, picture: string | null): string | null =>
  picture && smallPicture(picture, supabase.pictures.address);

/** Today in India, where the shop is. */
export const todayInIndia = (): string => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
