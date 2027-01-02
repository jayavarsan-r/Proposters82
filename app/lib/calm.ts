const CALM = '(prefers-reduced-motion: reduce)';

/** Whether the visitor asked their device for less movement. For `useSyncExternalStore`, with `onCalmChange`. */
export const prefersCalm = () => window.matchMedia(CALM).matches;

export function onCalmChange(tell: () => void) {
  const query = window.matchMedia(CALM);
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
}
