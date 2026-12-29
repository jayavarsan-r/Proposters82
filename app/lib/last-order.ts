import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { PreparedOrder } from '~/orders/order';

/** The order just made. It lives in this tab only and goes when the tab closes. */
export const useLastOrder = create<{ order: PreparedOrder | null }>()(
  persist(() => ({ order: null as PreparedOrder | null }), {
    name: 'pp-last-order',
    storage: createJSONStorage(() => sessionStorage),
  }),
);
