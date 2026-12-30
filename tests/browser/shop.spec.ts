import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillBag } from './bag';

test.use({ viewport: { width: 390, height: 844 } });

const field = (page: Page) => page.getByRole('searchbox');
const prints = (page: Page) => page.locator('main a[href^="/product/"]');
const orderButton = (page: Page) => page.getByRole('button', { name: 'Order on WhatsApp' });

test('searches in English and Tamil, and keeps the search in the address', async ({ page }) => {
  await page.goto('/shop');
  await expect(prints(page)).toHaveCount(151);
  await field(page).pressSequentially('luffy');
  await expect(prints(page)).toHaveCount(1);
  await expect(prints(page)).toContainText('Straw Hat');
  await expect(page).toHaveURL(/\/shop\/?\?q=luffy$/);
  await field(page).fill('வேல்');
  await expect(prints(page)).toContainText('Vel');
  await page.reload();
  await expect(field(page)).toHaveValue('வேல்');
  await expect(prints(page)).toHaveCount(1);
});

test('filters by collection and size together', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('radio', { name: 'A6' }).check();
  await expect(page.getByRole('status')).toHaveText('101 posters in A6');
  await expect(prints(page).first()).toContainText('A6 ₹20');
  await page.getByRole('link', { name: 'Anime & games' }).click();
  await expect(page).toHaveURL('/collections/anime?size=a6');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anime & games');
  await expect(page.getByRole('radio', { name: 'A6' })).toBeChecked();
  await expect(prints(page)).toHaveCount(3);
  await prints(page).first().click();
  await expect(page.getByRole('radio', { name: /^A6/ })).toBeChecked();
});

test('Back returns to the same search and the same place in the list', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('radio', { name: 'A4' }).check();
  const last = prints(page).last();
  // Playwright may scroll a little before it taps, so the page notes where it was at the tap.
  await page.evaluate(() => addEventListener('click', () => sessionStorage.setItem('at-tap', String(scrollY)), true));
  await last.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stop Overthinking');
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'A4' })).toBeChecked();
  const atTap = await page.evaluate(() => Number(sessionStorage.getItem('at-tap')));
  expect(atTap).toBeGreaterThan(300);
  // The browser may round the place by a pixel
  await expect.poll(() => page.evaluate((from) => Math.abs(scrollY - from), atTap)).toBeLessThanOrEqual(1);
});

test('the Shop link clears a search that is only in the address', async ({ page }) => {
  await page.goto('/shop');
  await field(page).fill('kratos');
  await expect(prints(page)).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Shop sections' }).getByRole('link', { name: 'Shop' }).click();
  await expect(field(page)).toHaveValue('');
  await expect(prints(page)).toHaveCount(151);
});

test('typing a wall code opens that wall', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Search posters' }).click();
  await expect(field(page)).toBeFocused();
  await field(page).fill('minigrid');
  await expect(page.getByRole('link', { name: /Mini Grid wall/ })).toBeVisible();
  await field(page).press('Enter');
  await expect(page).toHaveURL('/wall/mini-grid');
});

test('an empty search offers a way out', async ({ page }) => {
  await page.goto('/collections/anime?q=messi');
  await expect(page.getByText('There is 1 match outside Anime & games.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole('link', { name: 'Search all posters' }).click();
  await expect(prints(page)).toContainText('Lionel');
  await field(page).fill('zebra');
  await expect(page.getByRole('link', { name: 'Ask us to make it' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await expect(prints(page)).toHaveCount(151);
});

test('orders a single print', async ({ page }) => {
  await page.goto('/product/discipline');
  await page.getByRole('radio', { name: /^A6/ }).check();
  await page.getByRole('radio', { name: /^A3/ }).check();
  await expect(page.getByText('29.7 × 42 cm').first()).toBeVisible();
  await expect(page).toHaveURL(/\/product\/discipline\?size=a3$/);
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toContainText('Discipline, A3 in your bag.');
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
  await fillBag(page, [{ id: 'a', kind: 'poster', design: 'hulk', size: 'a6', quantity: 4 }]);
  await page.goto('/product/discipline?size=a6');
  await expect(page.getByText('A6 posters start at 6 pieces. Mix any designs.')).toBeVisible();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toContainText('1 more A6 to go, any design.');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status')).toHaveText('2 × Discipline, A6 in your bag.');
});

test('tries a print on a wall, in the size that was chosen', async ({ page }) => {
  await page.goto('/product/discipline?size=a3');
  await page.getByRole('link', { name: 'Try on my wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pit Lane');
  await expect(page.getByRole('button', { name: 'Swap the centre print: Discipline, A3, ₹99' })).toHaveAttribute('aria-pressed', 'true');
});

test('lists the walls with their sizes and prices', async ({ page }) => {
  await page.goto('/wall');
  for (const [name, size, price] of [
    ['Pit Lane', '79.7 × 42 cm', '₹249'],
    ['Mini Grid', '39.5 × 33.7 cm', '₹120'],
    ['Double Feature', '63.4 × 42 cm', '₹198'],
    ['Star Wall', '75.7 × 92.55 cm', '₹575'],
    ['House Full', '86.4 × 75.7 cm', '₹518'],
    ['Big Grid', '60.5 × 65.4 cm', '₹400'],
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
  await page.getByRole('button', { name: /^Swap the bottom right print: Worthy, A6/ }).click();
  await expect(page.getByRole('button', { name: 'Kratos', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Itachi', exact: true }).click();
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await expect(page.getByText('Add ₹79 more for delivery, or choose stall pickup.')).toBeVisible();
});

test('shared links have their own title and picture', async ({ page, request, baseURL }) => {
  for (const [path, title] of [
    ['/product/kratos', 'Kratos poster'],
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
