import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const SIZES = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900 },
];

const buildButton = (page: Page) => page.getByRole('link', { name: 'Build this wall' });
const print = (page: Page, position: string) =>
  page.getByRole('button', { name: new RegExp(`^Swap the ${position} print`) });

for (const viewport of SIZES) {
  test.describe(`at ${viewport.width} px`, () => {
    test.use({ viewport });

    test('shows the main button without scrolling and never scrolls sideways', async ({ page }) => {
      await page.goto('/');
      await expect(buildButton(page)).toBeInViewport({ ratio: 1 });
      const button = (await buildButton(page).boundingBox())!;
      const bar = page.getByRole('navigation', { name: 'Shop sections' });
      if (await bar.isVisible()) {
        expect(button.y + button.height).toBeLessThanOrEqual((await bar.boundingBox())!.y);
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });

    test('has no automatic accessibility failures', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/');
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)])).toEqual([]);
    });

    test('has no text under 16 px and no small touch targets', async ({ page }) => {
      await page.goto('/');
      const small = await page.evaluate(() => {
        const visible = (element: Element) => {
          const { width, height } = element.getBoundingClientRect();
          return width > 1 && height > 1;
        };
        const text = [...document.querySelectorAll('body *')].filter(
          (element) =>
            !element.closest('svg, script, .visually-hidden, legend') &&
            [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()) &&
            visible(element) &&
            parseFloat(getComputedStyle(element).fontSize) < 16,
        );
        const targets = [...document.querySelectorAll('a, button, label')].filter(
          (element) => visible(element) && element.getBoundingClientRect().height < 43.5,
        );
        return [...text, ...targets].map((element) => element.outerHTML.slice(0, 120));
      });
      expect(small).toEqual([]);
    });
  });
}

test('draws every print at one true scale', async ({ page }) => {
  await page.goto('/');
  const left = (await print(page, 'left').boundingBox())!;
  const centre = (await print(page, 'centre').boundingBox())!;
  const right = (await print(page, 'right').boundingBox())!;
  const pixelsPerMm = centre.width / 297;
  expect(centre.height / 420).toBeCloseTo(pixelsPerMm, 2);
  expect(left.width / 210).toBeCloseTo(pixelsPerMm, 2);
  expect((centre.x - (left.x + left.width)) / pixelsPerMm).toBeCloseTo(40, 0);
  expect((right.x + right.width - left.x) / pixelsPerMm).toBeCloseTo(797, 0);
});

test('swaps the selected print and carries it into the wall link', async ({ page }) => {
  await page.goto('/');
  await print(page, 'left').click();
  await expect(print(page, 'left')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Mayil', exact: true }).click();
  await expect(print(page, 'left')).toHaveAccessibleName('Swap the left print: Mayil, A4, ₹79');
  await expect(page.getByRole('status')).toHaveText('Mayil is now on the left.');
  await expect(page.getByRole('button', { name: 'Apex', exact: true })).toBeVisible();
  await expect(buildButton(page)).toHaveAttribute(
    'href',
    '/wall/pit-lane?prints=mayil.lights-out.slipstream&gap=4&selected=1',
  );
});

test('changes the measurement with the gap, using only the keyboard', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('79.7 cm', { exact: true })).toBeVisible();
  await page.getByRole('radio', { name: '4 cm' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('83.7 cm', { exact: true })).toBeVisible();
  await expect(page.getByText('Fits, 3.15 cm free each side')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByText('75.7 cm', { exact: true })).toBeVisible();
});

test('repaints the wall and remembers the colour before the page draws', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('radio', { name: 'Marina' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'marina');
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'marina');
  await expect(page.getByRole('radio', { name: 'Marina' })).toBeChecked();
});

test('every wall colour keeps enough contrast', async ({ page }) => {
  await page.goto('/');
  for (const paint of ['Pista', 'Marina', 'Manjal', 'Whitewash']) {
    await page.getByRole('radio', { name: paint }).check();
    const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(violations, paint).toEqual([]);
  }
});

test('the prints land once, and never with reduced motion', async ({ page }) => {
  const animation = () => print(page, 'left').evaluate((el) => getComputedStyle(el).animationName);
  await page.goto('/');
  expect(await animation()).toContain('land');
  await page.reload();
  expect(await animation()).toBe('none');
  await page.evaluate(() => localStorage.clear());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.reload();
  expect(await animation()).toBe('none');
});

test('demo mode is labelled and stays out of search engines', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Demo data')).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('hydrates without errors', async ({ page }) => {
  const problems: string[] = [];
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('pageerror', (error) => problems.push(error.message));
  await page.goto('/', { waitUntil: 'networkidle' });
  expect(problems).toEqual([]);
});

test('says which pages are not built yet', async ({ page }) => {
  expect((await page.goto('/shop'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not built yet.');
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist.');
});
