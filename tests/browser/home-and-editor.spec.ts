import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const print = (page: Page, position: string) =>
  page.getByRole('button', { name: new RegExp(`^Swap the ${position} print`) });

test('draws every print at one true scale', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  const left = (await print(page, 'left').boundingBox())!;
  const centre = (await print(page, 'centre').boundingBox())!;
  const right = (await print(page, 'right').boundingBox())!;
  const pixelsPerMm = centre.width / 297;
  expect(centre.height / 420).toBeCloseTo(pixelsPerMm, 2);
  expect(left.width / 210).toBeCloseTo(pixelsPerMm, 2);
  expect((centre.x - (left.x + left.width)) / pixelsPerMm).toBeCloseTo(40, 0);
  expect((right.x + right.width - left.x) / pixelsPerMm).toBeCloseTo(797, 0);
});

test('swaps the selected print and keeps it in the address', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await print(page, 'left').click();
  await expect(print(page, 'left')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Kratos', exact: true }).click();
  await expect(print(page, 'left')).toHaveAccessibleName('Swap the left print: Kratos, A4, ₹79');
  await expect(page.getByRole('status')).toHaveText('Kratos is now the left print.');
  await expect(page.getByRole('button', { name: 'With Great Responsibility', exact: true })).toBeVisible();
  await expect(page).toHaveURL('/wall/pit-lane?prints=kratos.porsche-racing.cr7&gap=4&selected=1');
});

test('changes the measurement with the gap, using only the keyboard', async ({ page }) => {
  await page.goto('/wall/pit-lane');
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
  await page.goto('/wall/pit-lane');
  await page.getByRole('radio', { name: 'Mist' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'mist');
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'mist');
  await expect(page.getByRole('radio', { name: 'Mist' })).toBeChecked();
});

for (const paint of ['Sand', 'Clay', 'Sage', 'Mist']) {
  test(`${paint} keeps enough contrast`, async ({ page }) => {
    await page.goto('/wall/pit-lane');
    await page.getByRole('radio', { name: paint }).check();
    const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(violations).toEqual([]);
  });
}

for (const [width, height] of [[1024, 700], [1366, 768], [1440, 900], [1920, 1080]] as const) {
  test(`the hero words stay clear of the posters at ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/');
    const wall = (await page.locator('main section').first().getByRole('img').boundingBox())!;
    // Where each step of the wall starts, measured on the picture (1982 × 1012)
    const steps = [[388, 194], [194, 468], [0, 741]].map(([x, y]) => ({
      x: wall.x + (x! * wall.width) / 1982,
      y: wall.y + (y! * wall.height) / 1012,
    }));
    const words = await page.evaluate(() => {
      const intro = document.querySelector('#hero-title')!.parentElement!;
      return [...intro.children].map((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        const { right, bottom } = (element.matches('.button') ? element : range).getBoundingClientRect();
        return { right, bottom };
      });
    });
    expect(words).toHaveLength(3);
    for (const { right, bottom } of words) {
      for (const step of steps) expect(right < step.x || bottom < step.y).toBe(true);
    }
  });
}

test('the hero wall opens the star, with every poster of theirs', async ({ page }) => {
  await page.goto('/');
  await page.locator('main section').first().getByRole('link', { name: /Vijay posters/ }).click();
  await expect(page).toHaveURL('/collections/vijay');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Vijay');
  await expect(page.getByRole('status')).toHaveText('13 posters');
});

test('the wall on the home page opens with the same six posters', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Try this wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mini Grid');
  for (const name of ['Take It Easy', 'Check Shirt', 'Leo', 'Always Be Happy', 'Signing Off, Heart', 'On Stage']) {
    await expect(page.getByRole('button', { name: new RegExp(`^Swap the .* print: ${name}, A6`) })).toBeVisible();
  }
});

test('collections lists the stars and the themes', async ({ page }) => {
  await page.goto('/collections');
  await expect(page.getByRole('link', { name: 'See Vijay posters' })).toBeVisible();
  await expect(page.locator('main li')).toHaveCount(8);
});

test('a theme opens its collection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /^Football/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Football');
  await expect(page.getByRole('status')).toHaveText('2 posters');
});

test('demo mode is labelled and stays out of search engines', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Demo', { exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('says which pages are not built yet', async ({ page }) => {
  expect((await page.goto('/customize'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not built yet.');
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist.');
});
