import type { Config } from '@react-router/dev/config';
import { parseEnv } from './app/config/env';
import { openShop } from './app/data/open-shop';
import { publicPages } from './app/data/public-pages';
import { vercelPresets } from './deploy/vercel/presets';

export default {
  ssr: true,
  // The browser tests keep the live build apart from the demo one
  buildDirectory: process.env.BUILD_DIRECTORY || 'build',
  // Made once, in the build, so most visits run no server code
  prerender: async () => [...(await publicPages(openShop(parseEnv(process.env)))), '/cart', '/order-sent', '/robots.txt', '/sitemap.xml'],
  presets: vercelPresets(),
} satisfies Config;
