import { defineConfig } from '@playwright/test';

/** Runs against the built site. `npm run build:demo` comes first. */
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  timeout: 15_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure' },
  webServer: {
    command: 'npm run start:demo',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
  },
});
