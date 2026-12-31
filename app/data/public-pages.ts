import { isListed, visibleCollections } from '../domain/catalogue';
import type { ShopData } from './shop-data';

const paths = (folder: string, items: readonly { slug: string }[]) => items.map(({ slug }) => `/${folder}/${slug}`);

/** Every page that search engines may show. */
export async function publicPages(shop: ShopData): Promise<string[]> {
  const [collections, products, walls, sets] = await Promise.all([shop.collections(), shop.products(), shop.walls(), shop.sets()]);
  return [
    '/',
    '/shop',
    '/collections',
    // One whose designs are all drafts has no page yet
    ...paths('collections', visibleCollections(collections, products)),
    ...paths('product', products.filter(isListed)),
    '/packs',
    '/splits',
    '/sets',
    ...paths('sets', sets),
    '/wall',
    ...paths('wall', walls),
    '/wall/empty',
    '/customize',
    ...['prints', 'strip', 'poster', 'design'].map((page) => `/customize/${page}`),
    '/shipping', '/returns', '/privacy', '/contact',
  ];
}
