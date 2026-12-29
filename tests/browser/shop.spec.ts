import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillBag } from './bag';

test.use({ viewport: { width: 390, height: 844 } });

const field = (page: Page) => page.getByRole('searchbox');
const prints = (page: Page) => page.locator('main a[href^="/product/"]');
const orderButton = (page: Page) => page.getByRole('button', { name: 'Order on WhatsApp' });

test('searches in English and Tamil, and keeps the search in the address', async ({ page }) => {
  await page.goto('/shop');
  await expect(prints(page)).toHaveCount(12);
  await field(page).pressSequentially('vazhai');
  await expect(prints(page)).toHaveCount(1);
  await expect(prints(page)).toContainText('Vaazhai');
  await expect(page).toHaveURL(/\/shop\/?\?q=vazhai$/);
  await field(page).fill('கோலம்');
  await expect(prints(page)).toContainText('Sikku');
  await page.reload();
  await expect(field(page)).toHaveValue('கோலம்');
  await expect(prints(page)).toHaveCount(1);
});

test('filters by collection and size together', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('radio', { name: 'A6' }).check();
  await expect(page.getByRole('status')).toHaveText('10 prints in A6');
  await expect(prints(page).first()).toContainText('A6 ₹20');
  await page.getByRole('link', { name: 'Tamil Lettering' }).click();
  await expect(page).toHaveURL('/collections/tamil-lettering?size=a6');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tamil Lettering');
  await expect(page.getByRole('radio', { name: 'A6' })).toBeChecked();
  await expect(prints(page)).toHaveCount(2);
  await prints(page).first().click();
  await expect(page.getByRole('radio', { name: /^A6/ })).toBeChecked();
});

test('Back returns to the same search and the same place in the list', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('radio', { name: 'A4' }).check();
  const last = prints(page).last();
  await last.scrollIntoViewIfNeeded();
  const before = await page.evaluate(() => scrollY);
  expect(before).toBeGreaterThan(300);
  await last.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Kurinji');
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'A4' })).toBeChecked();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(before - 5);
});

test('the Shop link clears a search that is only in the address', async ({ page }) => {
  await page.goto('/shop');
  await field(page).fill('mayil');
  await expect(prints(page)).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Shop sections' }).getByRole('link', { name: 'Shop' }).click();
  await expect(field(page)).toHaveValue('');
  await expect(prints(page)).toHaveCount(12);
});

test('typing a wall code opens that wall', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Search prints' }).click();
  await expect(field(page)).toBeFocused();
  await field(page).fill('minigrid');
  await expect(page.getByRole('link', { name: /Mini Grid wall/ })).toBeVisible();
  await field(page).press('Enter');
  await expect(page).toHaveURL('/wall/mini-grid');
});

test('an empty search offers a way out', async ({ page }) => {
  await page.goto('/collections/nature?q=apex');
  await expect(page.getByText('There is 1 match outside Nature.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole('link', { name: 'Search all prints' }).click();
  await expect(prints(page)).toContainText('Apex');
  await field(page).fill('superhero');
  await expect(page.getByRole('link', { name: 'Ask us to make it' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await expect(prints(page)).toHaveCount(12);
});

test('orders a single print', async ({ page }) => {
  await page.goto('/product/mayil');
  await page.getByRole('radio', { name: /^A3/ }).check();
  await expect(page.getByText('29.7 × 42 cm').first()).toBeVisible();
  await expect(page).toHaveURL(/\/product\/mayil\?size=a3$/);
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toContainText('Mayil, A3 in your bag.');
  await page.getByRole('link', { name: 'Go to bag' }).click();

  // One A3 is under the delivery minimum, and the page says by how much.
  await expect(page.getByText('Add ₹100 more for delivery, or choose stall pickup.')).toBeVisible();
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(page.getByRole('link', { name: 'Bag 3' })).toBeVisible();
  await page.getByLabel('First name').fill('Kavya');
  await page.getByLabel('PIN code').fill('600001');
  await orderButton(page).click();
  await expect(page.getByText(/I'd like 3 A3 prints, reference PP-\w{6}\. ₹346 with delivery\./)).toBeVisible();
});

test('counts A6 prints towards the minimum across designs', async ({ page }) => {
  await fillBag(page, [{ id: 'a', kind: 'poster', design: 'zha', size: 'a6', quantity: 4 }]);
  await page.goto('/product/mayil?size=a6');
  await expect(page.getByText('A6 prints start at 6 pieces. Mix any designs.')).toBeVisible();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toContainText('1 more A6 to go, any design.');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toHaveText('2 × Mayil, A6 in your bag.');
});

test('tries a print on a wall, in the size that was chosen', async ({ page }) => {
  await page.goto('/product/mayil?size=a3');
  await page.getByRole('link', { name: 'Try on my wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pit Lane');
  await expect(page.getByRole('button', { name: 'Swap the centre print: Mayil, A3, ₹99' })).toHaveAttribute('aria-pressed', 'true');
});

test('lists the three walls with their contract sizes and prices', async ({ page }) => {
  await page.goto('/wall');
  for (const [name, size, price] of [
    ['Pit Lane', '79.7 × 42 cm', '₹249'],
    ['Mini Grid', '39.5 × 33.7 cm', '₹120'],
    ['Double Feature', '63.4 × 42 cm', '₹198'],
  ] as const) {
    const wall = page.locator('main li').filter({ hasText: name });
    await expect(wall).toContainText(size);
    await expect(wall).toContainText(price);
  }
  await page.getByRole('link', { name: 'Start empty' }).click();
  await expect(page.getByText('This page arrives in Stage 4 of the build.')).toBeVisible();
});

test('opens a wall from its Reel code and explains a wrong one', async ({ page }) => {
  await page.goto('/wall');
  const code = page.getByLabel('Have a code from a Reel?');
  await code.fill('PITLAN');
  await code.press('Enter');
  await expect(page.getByText('We have no wall with the code “PITLAN”.')).toBeVisible();
  await expect(code).toBeFocused();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await code.fill('double');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL('/wall/double-feature');
});

test('Mini Grid names its prints, and offers only designs sold in A6', async ({ page }) => {
  await page.goto('/wall/mini-grid');
  await page.getByRole('button', { name: /^Swap the bottom right print: Kurinji, A6/ }).click();
  await expect(page.getByRole('button', { name: 'Lights Out', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Mayil', exact: true }).click();
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await expect(page.getByText('Add ₹79 more for delivery, or choose stall pickup.')).toBeVisible();
});

test('shared links have their own title and picture', async ({ page, request, baseURL }) => {
  for (const [path, title] of [
    ['/product/mayil', 'Mayil மயில் poster'],
    ['/wall/double-feature', 'Double Feature poster wall, 63.4 × 42 cm'],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(`${title} | Pro Posters`);
    const picture = await page.locator('meta[property="og:image"]').getAttribute('content');
    const response = await request.get(new URL(new URL(picture!).pathname, baseURL).href);
    expect(response.headers()['content-type']).toBe('image/jpeg');
  }
});

test('unknown prints and collections are a 404', async ({ page }) => {
  for (const path of ['/product/nope', '/collections/nope']) {
    expect((await page.goto(path))?.status()).toBe(404);
  }
});
