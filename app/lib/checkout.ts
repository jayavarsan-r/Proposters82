import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PreparedOrder } from '~/orders/order';
import { useBag, type BagItem } from './bag';
import { newUuid } from './new-id';

interface Attempt {
  /** The attempt to order that is going on. Null until the button is pressed. */
  checkout: string | null;
  /** The saved order that the customer went back to change. */
  replaces: { checkout: string; reference: string } | null;
}

/**
 * Survives a closed page, so that pressing the button again after a lost answer finds the order that was
 * saved, and makes no second one. Two random ids and a reference: nothing about the customer.
 */
export const useAttempt = create<Attempt>()(
  persist(() => ({ checkout: null, replaces: null }) as Attempt, {
    name: 'pp-checkout',
    storage: createJSONStorage(() => localStorage),
  }),
);

export function currentAttempt(): { checkout: string; replaces: string | null } {
  const { checkout, replaces } = useAttempt.getState();
  const id = checkout ?? newUuid();
  if (!checkout) useAttempt.setState({ checkout: id });
  return { checkout: id, replaces: replaces?.checkout ?? null };
}

interface LastOrder {
  order: PreparedOrder;
  checkout: string;
  items: BagItem[];
  /** WhatsApp was opened with it once. Coming back to the page must not open it again. */
  opened?: boolean;
}

/** The order just made. It lives in this tab only and goes when the tab closes. */
export const useLastOrder = create<{ last: LastOrder | null }>()(
  persist(() => ({ last: null as LastOrder | null }), {
    name: 'pp-last-order',
    storage: createJSONStorage(() => sessionStorage),
  }),
);

/** Keeps the order with its things, so that it can be changed. The bag stays until the order's page is there. */
export const keepOrder = (order: PreparedOrder, checkout: string) =>
  useLastOrder.setState({ last: { order, checkout, items: useBag.getState().items } });

export const noteOpened = () => useLastOrder.setState(({ last }) => ({ last: last && { ...last, opened: true } }));

/**
 * The bag is empty after an order, as in any shop. For the order's page: emptying it earlier shows "Your bag is
 * empty" to someone who just ordered. Does nothing when the page is opened again later.
 */
export function finishAttempt() {
  const { last } = useLastOrder.getState();
  if (!last || useAttempt.getState().checkout !== last.checkout) return;
  useAttempt.setState({ checkout: null, replaces: null });
  useBag.setState({ items: [] });
}

/** Puts the last order back in the bag. The next order takes its place. */
export function changeLastOrder() {
  const { last } = useLastOrder.getState();
  if (!last || useAttempt.getState().replaces?.checkout === last.checkout) return;
  useAttempt.setState({ checkout: null, replaces: { checkout: last.checkout, reference: last.order.reference } });
  useBag.setState(({ items }) => ({ items: [...last.items, ...items.filter(({ id }) => !last.items.some((item) => item.id === id))] }));
}

export const keepLastOrder = () => useAttempt.setState({ replaces: null });
