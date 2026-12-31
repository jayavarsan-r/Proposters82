import type { ShopData } from '../shop-data';
import { STARTING_TEXTS } from '../starting-texts';
import { demoCollections, demoProducts } from './catalogue';
import { demoSets } from './sets';
import { demoPins, demoRules, demoWalls, SHOP_WHATSAPP } from './shop';

export const demoShopData: ShopData = {
  collections: async () => demoCollections,
  products: async () => demoProducts,
  walls: async () => demoWalls,
  olderWalls: async () => [],
  sets: async () => demoSets,
  rules: async () => demoRules,
  stall: async () => ({ address: null, hours: null }),
  policies: async () => STARTING_TEXTS,
  findPinState: async (pin) => demoPins[pin] ?? null,
  whatsappNumber: async () => SHOP_WHATSAPP,
};
