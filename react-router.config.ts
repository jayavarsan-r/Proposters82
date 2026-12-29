import type { Config } from '@react-router/dev/config';
import { vercelPresets } from './deploy/vercel/presets';

export default {
  ssr: true,
  prerender: ['/', '/wall/pit-lane', '/cart', '/order-sent'],
  presets: vercelPresets(),
} satisfies Config;
