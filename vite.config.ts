import { reactRouter } from '@react-router/dev/vite';
import { defineConfig, type Plugin } from 'vite';
import { parseEnv } from './app/config/env.ts';

/** Stops a build with missing settings before it makes any files. */
const checkSettings: Plugin = {
  name: 'pro-posters:check-settings',
  apply: 'build',
  buildStart() {
    parseEnv(process.env);
  },
};

export default defineConfig({
  plugins: [checkSettings, reactRouter()],
  resolve: { tsconfigPaths: true },
  // The portal compares it with the last change of the shop
  define: { __BUILT_AT__: JSON.stringify(new Date().toISOString()) },
  // Posters stay separate files, so the browser can cache them and load them lazily.
  build: { assetsInlineLimit: 0 },
});
