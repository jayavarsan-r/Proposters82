import type { Env } from '~/config/env';
import { connectSupabase } from '../supabase/client.server';
import { demoShopData } from './demo';
import { liveShopData } from './live';
import type { ShopData } from './shop-data';

const A_MINUTE = 60_000;

/** The one place where demo and live part ways. Live never falls back to demo data. */
export const openShop = (env: Env): ShopData =>
  env.APP_MODE === 'demo' ? demoShopData : liveShopData(connectSupabase(env), A_MINUTE);
