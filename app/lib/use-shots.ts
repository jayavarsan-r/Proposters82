import { useCallback, useState } from 'react';
import { moveEntry } from '~/components/shot-list';
import { FILL, type Crop } from '~/domain/crop';
import type { Shot } from './photo-items';

export type Shots = readonly (Shot | null)[];

const isFilled = (shot: Shot | null): shot is Shot => shot !== null;
/** Every space has a photo. */
export const allFilled = (shots: Shots): shots is readonly Shot[] => shots.every(isFilled);

/** Photos in numbered spaces: a strip has four, a calendar twelve. */
export function useShots(initial: Shots) {
  const [{ shots, at }, setWork] = useState({ shots: [...initial], at: Math.max(0, initial.indexOf(null)) });

  return {
    shots,
    at,
    select: (index: number) => setWork({ shots, at: index }),
    /** Fills the open space, then the next empty ones. The open space moves on to what is still empty. */
    putIn(ids: readonly string[]) {
      setWork((work) => {
        const next = [...work.shots];
        let open = work.at;
        for (const photo of ids) {
          next[open] = { photo, crop: FILL };
          const empty = next.indexOf(null);
          if (empty < 0) break;
          open = empty;
        }
        return { shots: next, at: next.includes(null) || ids.length > 1 ? open : work.at };
      });
    },
    move(from: number, to: number) {
      setWork((work) => ({ shots: moveEntry(work.shots, from, to), at: to }));
    },
    changeCrop: useCallback((crop: Crop) => {
      setWork((work) => ({ ...work, shots: work.shots.map((shot, index) => (shot && index === work.at ? { ...shot, crop } : shot)) }));
    }, []),
  };
}
