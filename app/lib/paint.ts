import { useSyncExternalStore } from 'react';

/** Wall colours. The values live in styles/tokens.css, one block for each id. */
export const PAINTS = [
  { id: 'rose-milk', name: 'Rose Milk' },
  { id: 'pista', name: 'Pista' },
  { id: 'marina', name: 'Marina' },
  { id: 'manjal', name: 'Manjal' },
  { id: 'whitewash', name: 'Whitewash' },
] as const;

export type PaintId = (typeof PAINTS)[number]['id'];
export const DEFAULT_PAINT: PaintId = 'rose-milk';

const STORAGE_KEY = 'pp-paint';
const SEEN_KEY = 'pp-seen';
const listeners = new Set<() => void>();

const isPaint = (value: unknown): value is PaintId => PAINTS.some(({ id }) => id === value);

/**
 * Runs in <head> before the first paint, so a returning visitor never sees the wrong colour
 * flash. It also marks the first visit, the only time the prints drop onto the wall.
 */
export const paintScript = `try{var h=document.documentElement,p=localStorage.getItem('${STORAGE_KEY}');if(${JSON.stringify(
  PAINTS.map(({ id }) => id),
)}.includes(p))h.dataset.paint=p;if(!localStorage.getItem('${SEEN_KEY}')){h.dataset.firstVisit='';localStorage.setItem('${SEEN_KEY}','1')}}catch(e){}`;

export function setPaint(id: PaintId) {
  document.documentElement.dataset.paint = id;
  try {
    localStorage.setItem(STORAGE_KEY, id);
  } catch {
    // Private browsing can refuse storage. The colour still changes for this visit.
  }
  listeners.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export function usePaint(): PaintId {
  return useSyncExternalStore(
    subscribe,
    () => {
      const current = document.documentElement.dataset.paint;
      return isPaint(current) ? current : DEFAULT_PAINT;
    },
    () => DEFAULT_PAINT,
  );
}
