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

test('hangs the posters along the top at one true scale', async ({ page }) => {
  await page.goto('/');
  const width = async (name: string) => (await page.getByRole('img', { name, exact: true }).first().boundingBox())!.width;
  const a3 = await width('White Shirt, A3');
  expect(a3 / (await width('Joker, A6'))).toBeCloseTo(297 / 105, 1);
  expect(a3 / (await width('With Great Responsibility, A4'))).toBeCloseTo(297 / 210, 1);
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
