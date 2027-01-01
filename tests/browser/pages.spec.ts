import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { fillBag, savedPosters, savedWall, saveOrder } from './bag';

const SIZES = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
];

const PAGES: { path: string; button?: string; ready?: (page: Page) => Promise<unknown> }[] = [
  { path: '/', button: 'Shop all posters' },
  { path: '/wall/pit-lane', button: 'Add wall to bag' },
  { path: '/wall/mini-grid', button: 'Add wall to bag' },
  { path: '/wall/empty', button: 'Add wall to bag' },
  { path: '/wall/double-feature', button: 'Add wall to bag' },
  { path: '/wall/star-wall', button: 'Add wall to bag' },
  { path: '/wall/house-full', button: 'Add wall to bag' },
  { path: '/wall/thalapathy-wall', button: 'Add wall to bag' },
  { path: '/wall/the-big-picture', button: 'Add pack to bag' },
  { path: '/wall/the-bandaged-fist', button: 'Add pack to bag' },
  { path: '/product/discipline', button: 'Add to bag' },
  { path: '/product/virat-kohli-the-run-machine', button: 'Add to bag' },
  { path: '/shop' },
  { path: '/collections' },
  { path: '/collections/vijay', button: 'Build this wall' },
  { path: '/packs' },
  { path: '/splits' },
  { path: '/sets' },
  { path: '/sets/sample-garage-wall', button: 'Add to bag' },
  { path: '/sets/sample-peak-split-2-a3', button: 'Add to bag' },
  { path: '/wall' },
  { path: '/customize' },
  { path: '/customize/prints', button: 'Choose photos' },
  { path: '/customize/strip', button: 'Choose 4 photos' },
  { path: '/customize/poster', button: 'Choose a photo' },
  { path: '/customize/design', button: 'Add to bag' },
  { path: '/posters' },
  { path: '/posters/virat-kohli' },
  { path: '/guides' },
  { path: '/guides/a3-a4-a6-poster-size' },
  { path: '/guides/formula-1-room' },
  { path: '/tools/poster-size' },
  { path: '/tools/photo-check', button: 'Check your photo' },
  { path: '/about' },
  { path: '/shipping' },
  { path: '/returns' },
  { path: '/privacy' },
  { path: '/contact', button: 'Open WhatsApp' },
  { path: '/cart', button: 'Order on WhatsApp', ready: (page) => fillBag(page) },
  { path: '/order-sent', button: 'Open WhatsApp', ready: (page) => saveOrder(page, 'https://wa.me/917603824404?text=Hi') },
];

/** Pages that show what is on this phone draw their main button a moment later. */
const waitUntilReady = (page: Page, button?: string) =>
  expect(button ? page.locator('.button', { hasText: button }) : page.locator('h1')).toBeVisible();

for (const { path, button, ready } of PAGES) {
  test.describe(path, () => {
    test.beforeEach(async ({ page }) => {
      await ready?.(page);
    });

    for (const viewport of SIZES) {
      test.describe(`at ${viewport.width} px`, () => {
        test.use({ viewport });

        test('main button in view, nothing sideways, no small text or touch targets', async ({ page }) => {
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto(path);
          await waitUntilReady(page, button);
          if (button) {
            const main = page.locator('.button', { hasText: button });
            await expect(main).toBeInViewport({ ratio: 1 });
            const box = (await main.boundingBox())!;
            const bar = page.getByRole('navigation', { name: 'Shop sections' });
            if (await bar.isVisible()) {
              expect(box.y + box.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);
            }
          }
          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(overflow).toBe(0);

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
            // A label above a text field is not the target. The field is. Prints on a wall are drawn to
            // scale, so a small one is chosen by zooming in or with the keyboard.
            const targets = [
              ...document.querySelectorAll('a, button:not([data-print]), summary, label:not([for]), input:not([type=radio])'),
            ].filter((element) => {
              // The link in a poster's title covers its whole card
              const covers = getComputedStyle(element, '::after').position === 'absolute' && element.matches('[class*=title]');
              const target = covers ? (element as HTMLElement).offsetParent! : element;
              return visible(element) && target.getBoundingClientRect().height < 43.5;
            });
            return [...text, ...targets].map((element) => element.outerHTML.slice(0, 120));
          });
          expect(small).toEqual([]);
        });

        test('has no automatic accessibility failures', async ({ page }) => {
          // The shop lists every poster, which takes a while to check on a busy computer
          test.slow(path === '/shop');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await page.goto(path);
          await waitUntilReady(page, button);
          const { violations } = await new AxeBuilder({ page }).analyze();
          expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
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

test('a full bag stays in its columns on a phone and a laptop', async ({ page }) => {
  await fillBag(page, [savedWall, ...savedPosters]);
  for (const [width, height] of [[360, 800], [1366, 650], [1440, 800]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto('/cart');
    await expect(page.getByRole('button', { name: 'Order on WhatsApp' })).toBeInViewport({ ratio: 1 });
    const pictures = page.locator('main li img');
    await expect(pictures).toHaveCount(savedPosters.length);
    for (const picture of await pictures.all()) {
      const size = async () => (await picture.boundingBox())!;
      // A picture has no width before it is loaded
      await expect.poll(async () => (await size()).width / (await size()).height).toBeCloseTo(210 / 297, 1);
      expect((await size()).height).toBeLessThan((await picture.locator('..').boundingBox())!.height);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
