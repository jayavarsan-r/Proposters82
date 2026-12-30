import { defineConfig } from '@playwright/test';

/** The live shop against the stand-in. `npm run test:live` starts both first. One test after the other: they share a database. */
export default defineConfig({
  testDir: 'tests/live',
  workers: 1,
  timeout: 30_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: 'http://localhost:3100', trace: 'retain-on-failure', viewport: { width: 390, height: 844 } },
});
