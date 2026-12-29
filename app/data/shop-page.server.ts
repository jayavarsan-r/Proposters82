import { visibleCollections } from '~/domain/catalogue';
import { shopData } from './index.server';

/** What the shop and every collection page show. */
export async function loadShopPage() {
  const [products, collections, walls, rules] = await Promise.all([
    shopData.products(),
    shopData.collections(),
    shopData.walls(),
    shopData.rules(),
  ]);
  return { products, collections: visibleCollections(collections, products), walls, rules };
}
