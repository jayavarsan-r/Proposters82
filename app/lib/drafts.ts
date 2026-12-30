import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Paise } from '~/domain/money';
import { newId } from './new-id';

export const MOST_DRAFTS = 20;
export const LONGEST_NAME = 40;

const draftSchema = z.object({
  id: z.string().min(1).max(40),
  name: z.string().min(1).max(LONGEST_NAME),
  /** The studio's own address for this wall. It holds the whole layout. */
  link: z.string().max(4000).startsWith('/wall/'),
  /** The price when it was saved, only to say so when it has changed. */
  price: z.int().nonnegative(),
});
export type Draft = z.infer<typeof draftSchema>;

const KEY = 'pp-drafts';

export const useDrafts = create<{ drafts: Draft[] }>()(
  persist(() => ({ drafts: [] as Draft[] }), {
    name: KEY,
    storage: createJSONStorage(() => localStorage),
    merge: (saved, current) => {
      const drafts = z.array(draftSchema).safeParse((saved as { drafts?: unknown } | undefined)?.drafts);
      return { ...current, drafts: drafts.success ? drafts.data : [] };
    },
  }),
);

/** False when the browser did not keep it: private windows and some in-app browsers refuse. */
function store(drafts: Draft[]): boolean {
  const before = useDrafts.getState().drafts;
  try {
    useDrafts.setState({ drafts });
    const kept = JSON.parse(localStorage.getItem(KEY) ?? 'null') as { state?: { drafts?: unknown } } | null;
    if (JSON.stringify(kept?.state?.drafts) === JSON.stringify(drafts)) return true;
  } catch {
    // Handled below, like a browser that refuses without an error
  }
  try {
    useDrafts.setState({ drafts: before });
  } catch {
    // The list on screen is right again. There is nothing stored to correct.
  }
  return false;
}

/** Saves a new draft, or the one with this id again. Returns its id, or null when it was not kept. */
export function saveDraft(draft: { name: string; link: string; price: Paise }, id?: string): string | null {
  const { drafts } = useDrafts.getState();
  const saved = { ...draft, id: id ?? newId() };
  const next = drafts.some((old) => old.id === id)
    ? drafts.map((old) => (old.id === id ? saved : old))
    : [saved, ...drafts];
  return store(next) ? saved.id : null;
}

export const removeDraft = (id: string) =>
  store(useDrafts.getState().drafts.filter((draft) => draft.id !== id));

/** The address that opens a draft, and lets the studio save it again under the same name. */
export const draftLink = ({ id, link }: Draft) => `${link}&draft=${encodeURIComponent(id)}`;
