import type { Config } from '@react-router/dev/config';
import { parseEnv } from './app/config/env';
import { openShop } from './app/data/open-shop';
import { isListed } from './app/domain/catalogue';
import { vercelPresets } from './deploy/vercel/presets';

const paths = (folder: string, items: readonly { slug: string }[]) =>
  items.map(({ slug }) => `/${folder}/${slug}`);

export default {
  ssr: true,
  // The browser tests keep the live build apart from the demo one
  buildDirectory: process.env.BUILD_DIRECTORY || 'build',
  async prerender() {
    const shop = openShop(parseEnv(process.env));
    const [collections, products, walls] = await Promise.all([shop.collections(), shop.products(), shop.walls()]);
    return [
      '/',
      '/shop',
      '/collections',
      ...paths('collections', collections),
      ...paths('product', products.filter(isListed)),
      '/packs',
      '/wall',
      ...paths('wall', walls),
      '/wall/empty',
      '/customize',
      ...['prints', 'strip', 'poster', 'design'].map((page) => `/customize/${page}`),
      '/cart',
      '/order-sent',
    ];
  },
  presets: vercelPresets(),
} satisfies Config;
