import { useState, type KeyboardEvent } from 'react';

/**
 * A long row or grid of buttons as one stop for the Tab key. The arrow keys move inside it. Without this,
 * leaving a list of a hundred posters takes a hundred steps.
 */
export function useOneStop(count: number) {
  const [last, setLast] = useState(0);
  const stop = Math.min(last, Math.max(0, count - 1));

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const all = [...event.currentTarget.closest('ul')!.querySelectorAll<HTMLElement>('[data-stop]')];
    const from = all.indexOf(event.currentTarget);
    const { top, left } = all[from]!.getBoundingClientRect();
    /** The nearest one in the next row up or down. */
    const beside = (way: 1 | -1) => {
      const rows = all.map((one, at) => ({ at, box: one.getBoundingClientRect() })).filter(({ box }) => (box.top - top) * way > 4);
      const [nearest] = rows.sort((a, b) => Math.abs(a.box.top - b.box.top) > 4 ? (a.box.top - b.box.top) * way : Math.abs(a.box.left - left) - Math.abs(b.box.left - left));
      return nearest?.at;
    };
    const to = { ArrowRight: from + 1, ArrowLeft: from - 1, ArrowDown: beside(1), ArrowUp: beside(-1), Home: 0, End: all.length - 1 }[event.key];
    if (to === undefined || !all[to]) return;
    event.preventDefault();
    all[to].focus();
  }

  /** For the button at this place in the list. */
  return (at: number) => ({ 'data-stop': '', tabIndex: at === stop ? 0 : -1, onFocus: () => setLast(at), onKeyDown });
}
