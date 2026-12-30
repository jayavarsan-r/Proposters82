import { test as base } from '@playwright/test';

export { expect, type Locator, type Page } from '@playwright/test';

/**
 * Playwright's own test, but no test ever reaches the real WhatsApp: an order opens the chat with the shop by itself.
 * An empty answer leaves the browser on the page it is on.
 */
export const test = base.extend<{ noWhatsApp: void }>({
  noWhatsApp: [
    async ({ context }, use) => {
      await context.route('https://wa.me/**', (route) => route.fulfill({ status: 204 }));
      await use();
    },
    { auto: true },
  ],
});
