import { useEffect } from 'react';
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { MOST_PHOTOS } from '~/domain/photo-file';
import { LONGEST_CAPTION } from '~/domain/photo-prints';
import { cardSchema, shotSchema } from './photo-items';

const unfinishedSchema = z.object({
  cards: z.array(cardSchema).max(MOST_PHOTOS),
  strip: z.object({ shots: z.array(shotSchema.nullable()).length(4), caption: z.string().max(LONGEST_CAPTION) }).nullable(),
  calendar: z.object({ shots: z.array(shotSchema.nullable()).length(12) }).nullable(),
});
export type Unfinished = z.infer<typeof unfinishedSchema>;

const NOTHING: Unfinished = { cards: [], strip: null, calendar: null };

/**
 * Work that is not in the bag yet. A phone closes a page without asking, so it is kept: which photo,
 * which crop and the caption. The photos themselves are in the photo box, never here.
 */
export const useUnfinished = create<Unfinished>()(
  persist(() => NOTHING, {
    name: 'pp-unfinished',
    storage: createJSONStorage(() => localStorage),
    merge: (saved, current) => {
      const work = unfinishedSchema.safeParse(saved);
      return work.success ? work.data : current;
    },
  }),
);

/** Keeps this work up to date while `on`. */
export function useKeep<Kind extends keyof Unfinished>(kind: Kind, work: Unfinished[Kind], on: boolean) {
  useEffect(() => {
    if (on) useUnfinished.setState({ [kind]: work } as Partial<Unfinished>);
  }, [kind, work, on]);
}

export const forgetWork = (kind: keyof Unfinished) => useUnfinished.setState({ [kind]: NOTHING[kind] });
