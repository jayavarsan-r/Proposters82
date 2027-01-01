import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { fillBag, savedWall } from '../browser/bag';
import { addPrints, fillForm, isWide, openPortal, orderButton, passRobotCheck, saved, sql, STAND_IN, startClean } from './help';

test.beforeEach(async ({ page }) => {
  await startClean();
  await passRobotCheck(page);
});

const orders = () => sql<{ reference: string; stage: string; total: number; photos: string; checkout_id: string }>('select * from public.orders order by created_at');
const referenceOn = async (page: Page) => (await page.getByText(/^Reference/).locator('strong').textContent())!;

test('the live shop shows no demo label, and lets search engines in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Demo', { exact: true })).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'max-image-preview:large');
  await page.goto('/product/discipline');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Discipline');
});

test('saves an order, and gives a link to WhatsApp', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  await orderButton(page).evaluate((button: HTMLButtonElement) => { button.click(); button.click(); });
  await saved(page);
  const reference = await referenceOn(page);
  expect(await orders()).toMatchObject([{ reference, stage: 'awaiting_message', total: 29800, photos: 'none' }]);
  const link = new URL((await page.getByRole('link', { name: 'Open WhatsApp' }).getAttribute('href'))!);
  expect(link.origin + link.pathname).toBe('https://wa.me/919876543210');
  expect(link.searchParams.get('text')).toContain(`reference ${reference}. ₹298 with delivery. Delivery PIN 600001.`);
  await expect(page.getByText('This is a demo')).toHaveCount(0);

  await page.goto('/cart');
  await expect(page.getByText(`Your order ${reference} is saved.`)).toBeVisible();

  // The address is for the parcel: with the order in the portal, and not in the message
  expect(link.searchParams.get('text')).not.toMatch(/Kavya|Sample Street|Chennai/);
  await openPortal(page, `/admin/orders/${reference}`);
  await expect(page.locator('address')).toHaveText('Kavya\n12 Sample Street, George Town\nChennai\nTamil Nadu 600001', { useInnerText: true });
  await expect(page.getByRole('button', { name: 'Copy address' })).toBeVisible();
});

test('never shows an empty bag on the way to a saved order', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  // A slow phone: the next page takes a second to arrive
  await page.route('**/assets/order-sent*.js', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.continue();
  });
  await page.evaluate(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => seen.add(document.querySelector('h1')?.textContent ?? '')).observe(document.body, { childList: true, subtree: true, characterData: true });
  });
  await orderButton(page).click();
  await expect(page.getByRole('button', { name: 'Saving your order…' })).toBeDisabled();
  await saved(page);
  expect(await page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen])).toEqual(['Your bag', 'Your order is saved.']);
  // Coming back to this page later leaves a new bag alone
  await page.goto('/product/discipline');
  await page.getByRole('button', { name: /^Add/ }).first().click();
  await page.goto('/order-sent');
  await saved(page);
  await page.goto('/cart');
  await expect(orderButton(page)).toBeVisible();
});

test('sends photos with progress, waits for a failed one, and saves once', async ({ page }) => {
  await addPrints(page);
  await fillForm(page, { pickup: true });
  await orderButton(page).click();
  await expect(page.getByText('Tick this first.')).toBeVisible();
  await page.getByRole('checkbox', { name: /permission to print/ }).check();

  // The second photo has no connection, however often the page tries by itself
  let broken = '';
  let tries = 0;
  await page.route(`${STAND_IN}/storage/**`, (route) => {
    broken ||= route.request().url();
    if (route.request().url() !== broken) return route.continue();
    tries += 1;
    return route.abort();
  });
  await orderButton(page).click();
  const again = page.getByRole('button', { name: /^Try again/ });
  await expect(again).toBeVisible({ timeout: 12_000 });
  expect(tries).toBe(3);
  await expect(page.getByText('2 of 3 sent. One or more did not arrive.')).toBeVisible();
  expect(await orders()).toEqual([]);
  // The order cannot change while its photos are on the way
  await expect(page.getByLabel('First name')).toBeDisabled();
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([]);
  for (const width of [360, 768, 1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await isWide(page), `${width} px`).toBe(0);
  }

  await page.unroute(`${STAND_IN}/storage/**`);
  await again.click();
  await saved(page);
  expect(await orders()).toMatchObject([{ total: 15000, photos: 'uploaded' }]);
  const photos = await sql<{ width: number; height: number; bytes: number; checked: boolean; path: string }>(
    'select width, height, bytes, path, checked_at is not null as checked from public.assets where order_id is not null',
  );
  expect(photos).toHaveLength(3);
  for (const { width, height, bytes, checked } of photos) {
    expect(checked).toBe(true);
    // 46.6 × 62 mm at 300 dots an inch is 551 × 733. The rest of the photo comes along, for the owner to move.
    expect(Math.min(width / 550.4, height / 732.3)).toBeLessThanOrEqual(1.01);
    expect(bytes).toBeLessThan(400_000);
  }
  // Nobody can look at them without the shop's own key
  for (const kind of ['public', 'authenticated']) {
    const look = await fetch(`${STAND_IN}/storage/v1/object/${kind}/customer-photos/${photos[0]!.path}`, { headers: { apikey: 'sb_publishable_stand_in' } });
    expect(look.ok).toBe(false);
  }
});

test('a lost answer does not make a second order', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  await page.route('**/api/orders', async (route) => {
    await route.fetch();
    await route.abort();
  });
  await orderButton(page).click();
  await expect(page.getByText('your order was not saved. Your bag is safe.')).toBeFocused();
  await page.unroute('**/api/orders');
  await page.reload();
  await fillForm(page);
  await orderButton(page).click();
  await saved(page);
  expect(await orders()).toMatchObject([{ reference: await referenceOn(page) }]);
});

test('a changed order takes the place of the first', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  await orderButton(page).click();
  await saved(page);
  const first = await referenceOn(page);
  await page.getByRole('link', { name: 'Change my order' }).click();
  await expect(page.getByText(`You are changing order ${first}.`)).toBeVisible();
  await expect(page.getByText('Kratos, A4')).toBeVisible();
  await fillForm(page, { pickup: true });
  await orderButton(page).click();
  await saved(page);
  const second = await referenceOn(page);
  expect(second).not.toBe(first);
  expect(await orders()).toMatchObject([{ reference: first, stage: 'cancelled' }, { reference: second, stage: 'awaiting_message', total: 24900 }]);
});

test('asks to accept a price that changed after the page was made', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await sql(`update public.settings set rules = jsonb_set(rules, '{poster,a3}', '10900')`);
  await fillForm(page);
  await orderButton(page).click();
  await expect(page.getByText('The total was ₹298 and is now ₹308.')).toBeVisible();
  expect(await orders()).toEqual([]);
  await page.getByRole('button', { name: 'Accept ₹308' }).click();
  await saved(page);
  expect(await orders()).toMatchObject([{ total: 30800 }]);
});

test('offers WhatsApp for the photos when the store is full', async ({ page }) => {
  await sql(`insert into storage.objects (bucket_id, name, metadata) values ('customer-photos', 'big', '{"size": 943718400}')`);
  await addPrints(page);
  await fillForm(page, { pickup: true });
  await page.getByRole('checkbox', { name: /permission to print/ }).check();
  await orderButton(page).click();
  await expect(page.getByText('We have no room for more photos just now.')).toBeVisible();
  await page.getByRole('button', { name: 'Save without photos' }).click();
  await saved(page);
  await expect(page.getByText('I will send my photos here.')).toBeVisible();
  expect(await orders()).toMatchObject([{ photos: 'whatsapp' }]);
});

test('says so when the robot check is blocked, and keeps the bag', async ({ page }) => {
  await page.unroute('https://challenges.cloudflare.com/**');
  await page.route('https://challenges.cloudflare.com/**', (route) => route.abort());
  await fillBag(page, [savedWall]);
  await page.goto('/cart');
  await fillForm(page);
  await orderButton(page).click();
  await expect(page.getByText('The robot check did not load.')).toBeVisible();
  await expect(page.getByText('Kratos, A4')).toBeVisible();
  // The way back works without a reload
  await passRobotCheck(page);
  await orderButton(page).click();
  await saved(page);
});

test('stops a flood of orders from one place', async ({ request }) => {
  const statuses: number[] = [];
  for (let index = 0; index < 42; index += 1) statuses.push((await request.post('/api/orders', { data: {} })).status());
  expect(statuses.slice(0, 40).every((status) => status === 200)).toBe(true);
  expect(statuses.slice(40)).toEqual([429, 429]);
});
