import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { bagLink, fillBag, saveOrder, savedWall } from './bag';

test.use({ viewport: { width: 390, height: 844 } });

const leftPrint = (page: Page) => page.getByRole('button', { name: /^Swap the left print/ });
const design = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const orderButton = (page: Page) => page.getByRole('button', { name: 'Order on WhatsApp' });

async function fillForm(page: Page, pin = '600001') {
  await page.getByLabel('First name').fill('Kavya');
  await page.getByLabel('House number, street and area').fill('12 Sample Street, George Town');
  await page.getByLabel('Town or city').fill('Chennai');
  await page.getByLabel('PIN code').fill(pin);
}

test('opens Pit Lane, swaps a print, adds it to the bag and shows the message', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pit Lane');
  await leftPrint(page).click();
  await design(page, 'Kratos').click();
  await page.getByRole('button', { name: 'Add wall to bag' }).click();

  await expect(page).toHaveURL('/cart');
  await expect(bagLink(page, 1)).toBeVisible();
  await expect(page.getByText('Kratos, A4')).toBeVisible();
  await expect(page.getByText('Add ₹100 more for free delivery and 5 free surprise prints.')).toBeVisible();
  await fillForm(page);
  // It goes straight on to the chat with the shop, with the message typed in
  const chat = page.waitForRequest('https://wa.me/**');
  await orderButton(page).click();
  const opened = new URL((await chat).url());
  expect(opened.pathname).toBe('/917603824404');
  expect(opened.searchParams.get('text')).toMatch(/^Hi Pro Posters! I'd like Pit Lane, reference PP-/);

  await expect(page).toHaveURL('/order-sent');
  await expect(
    page.getByText(
      /^Hi Pro Posters! I'd like Pit Lane, reference PP-[2-9A-Z]{6}\. ₹298 with delivery\. Delivery PIN 600001\. Could you confirm the final amount and date\?$/,
    ),
  ).toBeVisible();
  await expect(page.getByText('This is a demo. The order and the address are not saved here, but the message in WhatsApp is real.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/917603824404\?text=Hi/);
  await expect(page.getByRole('button', { name: 'Copy message' })).toHaveCount(0);

  // Coming back does not open the chat again
  let again = 0;
  page.on('request', (request) => (again += Number(request.url().startsWith('https://wa.me/'))));
  await page.reload();
  await expect(page.getByRole('link', { name: 'Open WhatsApp' })).toBeVisible();
  expect(again).toBe(0);

  await page.getByRole('link', { name: 'Change my order' }).click();
  await expect(page.getByText('Kratos, A4')).toBeVisible();
});

test('keeps the wall after a reload and after going back from the bag', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await leftPrint(page).click();
  await design(page, 'Kratos').click();
  await expect(page).toHaveURL(/prints=kratos\.porsche-racing\.cr7&gap=4&selected=1$/);
  await page.reload();
  await expect(leftPrint(page)).toHaveAccessibleName(/Kratos/);
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await expect(page).toHaveURL('/cart');
  await page.goBack();
  await expect(leftPrint(page)).toHaveAccessibleName(/Kratos/);
});

test('editing changes the same wall in the bag', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await page.getByRole('link', { name: 'Edit Pit Lane wall' }).click();
  await leftPrint(page).click();
  await design(page, 'Dhanush').click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page).toHaveURL('/cart');
  await expect(page.getByText('Dhanush, A4')).toBeVisible();
  await expect(bagLink(page, 1)).toBeVisible();
  await page.reload();
  await expect(page.getByText('Dhanush, A4')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Pit Lane wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your bag is empty');
});

test('explains what is missing and moves to that field', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await orderButton(page).click();
  await expect(page.getByLabel('First name')).toBeFocused();
  await expect(page.getByText('Enter your first name')).toBeVisible();
  await expect(page.getByText('Enter your house number, street and area.')).toBeVisible();
  await expect(page.getByText('Enter your town or city.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  await fillForm(page, '605001');
  await orderButton(page).click();
  await expect(page.getByLabel('PIN code')).toBeFocused();
  await expect(page.getByText(/Puducherry/)).toBeVisible();

  // Pickup needs no PIN code and costs no delivery.
  await page.getByRole('radio', { name: /pick it up/ }).check();
  await expect(page.getByLabel('PIN code')).toHaveCount(0);
  await expect(page.getByLabel('House number, street and area')).toHaveCount(0);
  await orderButton(page).click();
  await expect(page.getByText(/₹249, stall pickup\./)).toBeVisible();
});

test('shows a changed price and asks before going on', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  const totals: number[] = [];
  await page.route('**/api/orders', async (route) => {
    totals.push(route.request().postDataJSON().shownTotal);
    if (totals.length > 1) return route.abort();
    const quote = { prints: 25900, delivery: 4900, knownTotal: 30800, quoteNeeded: false, addForFreeDelivery: 9000, blockers: [], saved: { a6: 0, photos: 0 }, free: { a6: 0, photos: 0, cards: 0, posters: 0 }, steps: [] };
    return route.fulfill({ json: { status: 'priceChanged', quote } });
  });
  await orderButton(page).click();
  await expect(page.getByText('The total was ₹298 and is now ₹308.')).toBeVisible();
  await page.getByRole('button', { name: 'Accept ₹308' }).click();
  await expect.poll(() => totals).toEqual([29800, 30800]);
});

test('keeps the bag and says so when the shop cannot be reached', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  await page.route('**/api/orders', (route) => route.abort());
  await orderButton(page).click();
  await expect(page.getByText('your order was not saved. Your bag is safe.')).toBeFocused();
  await page.unroute('**/api/orders');
  await orderButton(page).click();
  await expect(page).toHaveURL('/order-sent');
});

test('two quick taps make one order', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  let requests = 0;
  await page.route('**/api/orders', async (route) => {
    requests += 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });
  await orderButton(page).evaluate((button: HTMLButtonElement) => {
    button.click();
    button.click();
  });
  await expect(page).toHaveURL('/order-sent');
  expect(requests).toBe(1);
});

test('says when a design is no longer sold', async ({ page }) => {
  await page.goto('/wall/pit-lane?prints=retired.porsche-racing.cr7');
  await expect(page.getByRole('alert')).toHaveText('One print in this link is no longer sold. We put the original back.');
  await expect(leftPrint(page)).toHaveAccessibleName(/With Great Responsibility/);
  await fillBag(page, [savedWall, { ...savedWall, id: 'two', designs: ['gone', 'porsche-racing', 'dhanush'] }]);
  await page.goto('/cart');
  await expect(page.getByText('no longer sold')).toBeVisible();
  await expect(orderButton(page)).toBeDisabled();
  await page.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(orderButton(page)).toBeEnabled();
});

test('a shop without a number lets people copy the message', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await saveOrder(page);
  await page.goto('/order-sent');
  await expect(page.locator('a[href*="wa.me"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'Copy message' }).click();
  await expect(page.getByRole('status')).toHaveText('Copied.');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Hi Pro Posters! I’d like Pit Lane.');
});

test('the order address refuses anything that is not an order', async ({ request }) => {
  expect((await request.get('/api/orders')).status()).toBe(405);
  const nonsense = await request.post('/api/orders', { data: 'not json', headers: { 'Content-Type': 'text/plain' } });
  expect(await nonsense.json()).toMatchObject({ status: 'refused' });
  expect((await request.post('/api/orders', { data: 'x'.repeat(100_001) })).status()).toBe(413);
});

test('bag and order pages stay out of search engines, and an unknown wall is a 404', async ({ page }) => {
  for (const path of ['/cart', '/order-sent']) {
    await page.goto(path);
    await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute('content', /noindex/);
  }
  expect((await page.goto('/wall/no-such-wall'))?.status()).toBe(404);
});
