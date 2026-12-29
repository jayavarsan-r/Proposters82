import { useSyncExternalStore } from 'react';

const never = () => () => {};

/**
 * False on the server and for the first browser render, true after. Pages are pre-rendered, so
 * anything that depends on this phone (the bag, the address after "?") waits for it.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(never, () => true, () => false);
}
