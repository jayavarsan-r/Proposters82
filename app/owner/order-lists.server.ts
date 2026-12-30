import type { Supabase } from '~/supabase/client.server';
import type { OrderRow } from './orders';
import { pictureAddress } from './portal.server';

/** With the addresses of the pictures in place of their names. */
export const withAddresses = (orders: readonly OrderRow[], supabase: Supabase): OrderRow[] =>
  orders.map((order) => ({ ...order, pictures: order.pictures.flatMap((picture) => pictureAddress(supabase, picture) ?? []) }));
