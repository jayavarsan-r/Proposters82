import { useState } from 'react';
import { addStep, redo, startHistory, undo, type History } from '~/domain/history';
import type { FreePrint } from '~/domain/arrange';
import type { WallState } from './wall-link';

export interface Notice {
  text: string;
  /** On screen too, not only for screen readers: something went wrong or needs attention. */
  shown: boolean;
}

const QUIET: Notice = { text: '', shown: false };

/** The wall as it is now, with undo. Choosing a print is not a step: there is nothing to undo. */
export function useStudio(initial: WallState, onChange: (next: WallState) => void) {
  const [history, setHistory] = useState(() => startHistory(initial));
  const [notice, setNotice] = useState(QUIET);
  const state = history.present;

  function go(next: History<WallState>, said: Notice) {
    setHistory(next);
    setNotice(said);
    onChange(next.present);
  }

  return {
    state,
    notice,
    /** Says something without changing the wall. */
    tell: (text: string) => setNotice({ text, shown: true }),
    /** One step for Undo. Steps with the same `run`, such as nudges, are undone together. */
    change(part: Partial<WallState>, text = '', { shown = false, run = null as string | null } = {}) {
      go(addStep(history, { ...state, ...part }, run), { text, shown });
    },
    select(selected: number) {
      if (selected !== state.selected) go({ ...history, present: { ...state, selected }, run: null }, QUIET);
    },
    undo: history.past.length > 0 ? () => go(undo(history), { text: 'Undone.', shown: false }) : null,
    redo: history.future.length > 0 ? () => go(redo(history), { text: 'Done again.', shown: false }) : null,
  };
}

/** The part of the state that changes when free prints do. The designs always follow the prints. */
export const withPrints = (free: readonly FreePrint[], selected: number) => ({
  free,
  selected,
  designs: free.map(({ design }) => design),
});
