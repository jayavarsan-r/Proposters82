import { useCallback } from 'react';
import { useRouteLoaderData } from 'react-router';

/** All that is ever counted. "Order saved" is the fifth: the orders themselves tell it. */
export const COUNTED = ['wallOpened', 'firstEdit', 'wallAdded', 'whatsappOpened'] as const;
export type Counted = (typeof COUNTED)[number];

/** Each thing counts once until the page is loaded again, so going back and forth is still one visit. */
const counted = new Set<string>();

/**
 * Counts that something happened, for the owner's numbers. It sends the name of the event and of a ready wall,
 * and nothing about the visitor. The demo counts nothing.
 */
export function useCount() {
  const live = (useRouteLoaderData('root') as { demo: boolean } | undefined)?.demo === false;
  return useCallback((event: Counted, wall = '', every = false) => {
    const what = `${event} ${wall}`;
    if (!live || (!every && counted.has(what))) return;
    counted.add(what);
    // Arrives also when the page is just being left, and never holds anything up
    navigator.sendBeacon('/api/count', JSON.stringify({ event, wall }));
  }, [live]);
}
