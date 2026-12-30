import type { Config } from '@react-router/dev/config';
import { demoCollections, demoProducts } from './app/data/demo/catalogue';
import { demoWalls } from './app/data/demo/shop';
import { isListed } from './app/domain/catalogue';
import { vercelPresets } from './deploy/vercel/presets';

const paths = (folder: string, items: readonly { slug: string }[]) =>
  items.map(({ slug }) => `/${folder}/${slug}`);

export default {
  ssr: true,
  prerender: [
    '/',
    '/shop',
    '/collections',
    ...paths('collections', demoCollections),
    ...paths('product', demoProducts.filter(isListed)),
    '/packs',
    '/wall',
    ...paths('wall', demoWalls),
    '/wall/empty',
    '/customize',
    ...['prints', 'strip', 'poster', 'design'].map((page) => `/customize/${page}`),
    '/cart',
    '/order-sent',
  ],
  presets: vercelPresets(),
} satisfies Config;
