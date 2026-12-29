/** How many steps Undo can go back. */
export const MOST_STEPS = 30;

export interface History<T> {
  past: readonly T[];
  present: T;
  future: readonly T[];
  /** Names a run of small changes, such as nudging one print, that is undone in one step. */
  run: string | null;
}

export const startHistory = <T>(present: T): History<T> => ({
  past: [],
  present,
  future: [],
  run: null,
});

export function addStep<T>(history: History<T>, next: T, run: string | null = null): History<T> {
  if (run !== null && run === history.run) return { ...history, present: next, future: [] };
  return {
    past: [...history.past, history.present].slice(-MOST_STEPS),
    present: next,
    future: [],
    run,
  };
}

export function undo<T>(history: History<T>): History<T> {
  if (history.past.length === 0) return history;
  return {
    past: history.past.slice(0, -1),
    present: history.past[history.past.length - 1]!,
    future: [history.present, ...history.future],
    run: null,
  };
}

export function redo<T>(history: History<T>): History<T> {
  const [next, ...future] = history.future;
  if (next === undefined) return history;
  return { past: [...history.past, history.present], present: next, future, run: null };
}
