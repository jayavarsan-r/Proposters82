import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillBag, saveOrder } from './bag';

const SIZES = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
];

const PAGES: { path: string; button: string; ready?: (page: Page) => Promise<unknown> }[] = [
  { path: '/', button: 'Build this wall' },
  { path: '/wall/pit-lane', button: 'Add wall to bag' },
  { path: '/cart', button: 'Order on WhatsApp', ready: (page) => fillBag(page) },
  { path: '/order-sent', button: 'Copy message', ready: (page) => saveOrder(page) },
];

for (const { path, button, ready } of PAGES) {
  test.describe(path, () => {
    test.beforeEach(async ({ page }) => {
      await ready?.(page);
    });

    for (const viewport of SIZES) {
      test.describe(`at ${viewport.width} px`, () => {
        test.use({ viewport });

        test('shows the main button without scrolling and never scrolls sideways', async ({ page }) => {
          await page.goto(path);
          const main = page.locator('.tape-button', { hasText: button });
          await expect(main).toBeInViewport({ ratio: 1 });
          const box = (await main.boundingBox())!;
          const bar = page.getByRole('navigation', { name: 'Shop sections' });
          if (await bar.isVisible()) {
            expect(box.y + box.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);
          }
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow).toBe(0);
        });

        test('has no automatic accessibility failures', async ({ page }) => {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto(path);
          await expect(page.locator('.tape-button', { hasText: button })).toBeVisible();
          const { violations } = await new AxeBuilder({ page }).analyze();
          expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
        });

        test('has no text under 16 px and no small touch targets', async ({ page }) => {
          await page.goto(path);
          await expect(page.locator('.tape-button', { hasText: button })).toBeVisible();
          const small = await page.evaluate(() => {
            const visible = (element: Element) => {
              const { width, height } = element.getBoundingClientRect();
              return width > 1 && height > 1;
            };
            const text = [...document.querySelectorAll('body *')].filter(
              (element) =>
                !element.closest('svg, script, .visually-hidden') &&
                [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()) &&
                visible(element) &&
                parseFloat(getComputedStyle(element).fontSize) < 16,
            );
            // A label above a text field is not the target. The field is.
            const targets = [
              ...document.querySelectorAll('a, button, label:not([for]), input:not([type=radio])'),
            ].filter((element) => visible(element) && element.getBoundingClientRect().height < 43.5);
            return [...text, ...targets].map((element) => element.outerHTML.slice(0, 120));
          });
          expect(small).toEqual([]);
        });
      });
    }

    test('hydrates without errors', async ({ page }) => {
      const problems: string[] = [];
      page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
      page.on('pageerror', (error) => problems.push(error.message));
      await page.goto(path, { waitUntil: 'networkidle' });
      expect(problems).toEqual([]);
    });
  });
}
