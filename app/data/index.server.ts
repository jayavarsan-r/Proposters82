import type { AppMode } from '~/config/env';
import { env } from '~/config/env.server';
import { demoShopData } from './demo';
import type { ShopData } from './shop-data';

export function shopDataFor(mode: AppMode): ShopData {
  if (mode === 'demo') return demoShopData;
  throw new Error('APP_MODE is "live", but the live database is not built until Stage 6.');
}

/** Chosen once, when the server starts, so a wrong setup stops it instead of a visitor's page. */
export const shopData = shopDataFor(env.APP_MODE);
