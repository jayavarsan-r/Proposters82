import type { ShopData } from '../shop-data';
import { demoCollections, demoProducts } from './catalogue';
import { demoPins, demoRules, demoWalls } from './shop';

export const demoShopData: ShopData = {
  collections: async () => demoCollections,
  products: async () => demoProducts,
  walls: async () => demoWalls,
  olderWalls: async () => [],
  rules: async () => demoRules,
  stall: async () => ({ address: null, hours: null }),
  findPinState: async (pin) => demoPins[pin] ?? null,
  whatsappNumber: async () => null,
};
