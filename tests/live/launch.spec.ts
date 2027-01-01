import { expect, test, type Page } from '../test';
import { fillForm, openPortal, orderButton, passRobotCheck, saved, sql, STAND_IN, startClean } from './help';

test.beforeEach(async ({ page }) => {
  await startClean();
  await sql('delete from public.event_counts');
  await passRobotCheck(page);
});

const counts = async () => Object.fromEntries((await sql<{ what: string; times: number }>(`select event || ' ' || wall as what, times from public.event_counts`)).map(({ what, times }) => [what, times]));
const turnOff = (off: boolean) => fetch(`${STAND_IN}/stand-in/down?now=${off ? 'yes' : 'no'}`);

async function orderPitLane(page: Page) {
  await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: /^Swap the left print/ }).click();
  await page.getByRole('button', { name: 'Kratos', exact: true }).click();
  await page.getByRole('button', { name: 'Smoke', exact: true }).first().click();
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await fillForm(page);
  await orderButton(page).click();
  await saved(page);
}

test('counts the way from a wall to WhatsApp, and not the owner', async ({ page }) => {
  await orderPitLane(page);
  // The chat opened by itself. Opening it again is still the same visit
  await page.getByRole('link', { name: 'Open WhatsApp' }).click();
  await expect.poll(counts).toEqual({ 'wallOpened pit-lane': 1, 'firstEdit pit-lane': 1, 'wallAdded pit-lane': 1, 'whatsappOpened ': 1 });

  await openPortal(page, '/admin/money');
  const numbers = page.getByRole('region', { name: 'From wall to order' });
  await expect(numbers.getByRole('row', { name: 'Pit Lane 1 1' })).toBeVisible();
  await expect(numbers.getByRole('definition')).toHaveText(['1', '1', '1', '1', '1']);
  await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
  await page.goto('/wall/mini-grid', { waitUntil: 'networkidle' });
  expect((await counts())['wallOpened pit-lane']).toBe(1);
  expect(Object.keys(await counts())).toHaveLength(4);
});

test('refuses to count anything else', async ({ request }) => {
  const send = async (body: string, headers = {}) => (await request.post('/api/count', { data: body, headers: { 'Content-Type': 'text/plain', ...headers } })).status();
  expect(await send('{"event":"wallOpened","wall":"pit-lane"}', { 'Sec-Fetch-Site': 'cross-site' })).toBe(204);
  expect(await send('{"event":"wallOpened","wall":"no-such-wall"}')).toBe(204);
  expect(await send('{"event":"name","wall":""}')).toBe(400);
  expect(await send('{"event":"wallOpened","wall":"Kavya 600001"}')).toBe(400);
  expect(await send('nonsense')).toBe(400);
  expect(await counts()).toEqual({});
});

test('the pages stay up when the database is down, and the bag keeps its walls', async ({ page }) => {
  await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
  await turnOff(true);
  try {
    for (const path of ['/contact', '/returns', '/shop', '/product/cr7']) expect((await page.goto(path))?.status(), path).toBe(200);
    await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'Add wall to bag' }).click();
    await fillForm(page);
    await orderButton(page).click();
    await expect(page.locator('form .notice')).toBeVisible();
    await expect(page).toHaveURL('/cart');
    await expect(page.getByRole('link', { name: 'Edit Pit Lane wall' })).toBeVisible();
  } finally {
    await turnOff(false);
  }
  await orderButton(page).click();
  await saved(page);
});

test('the portal runs only our own scripts, and no copy of it is kept', async ({ page }) => {
  const broken: string[] = [];
  page.on('console', (message) => message.text().includes('Content Security Policy') && broken.push(message.text()));
  await openPortal(page);
  for (const path of ['/admin', '/admin/designs', '/admin/walls', '/admin/print', '/admin/money', '/admin/settings']) {
    const headers = (await page.goto(path, { waitUntil: 'networkidle' }))!.headers();
    expect(headers['content-security-policy'], path).toMatch(/script-src 'self' 'nonce-[^']{20,}'; /);
    expect(headers['cache-control'], path).toBe('private, no-store');
  }
  const twice = await Promise.all([1, 2].map(async () => (await page.request.get('/admin/sign-in')).headers()['content-security-policy']));
  expect(twice[0]).not.toBe(twice[1]);
  expect((await page.request.get('/admin.data')).headers()['cache-control']).toBe('private, no-store');
  expect(broken).toEqual([]);
});

test('finds an order by its name without putting the name into an address', async ({ page }) => {
  await orderPitLane(page);
  await sql(`update public.orders set first_name = 'Meena'`);
  await orderPitLane(page);
  await openPortal(page, '/admin/orders');
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  const rows = page.locator('main ul a');
  await expect(rows).toHaveCount(2);
  const lookFor = async (name: string) => {
    await page.getByRole('searchbox').fill(name);
    await page.getByRole('button', { name: 'Find' }).click();
  };
  await lookFor('kavya');
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Kavya');
  await lookFor('nobody');
  await expect(page.getByText('No order matches.')).toBeVisible();
  await page.goBack();
  await expect(rows).toContainText('Kavya');
  await expect(page.getByRole('searchbox')).toHaveValue('kavya');
  // The stages narrow it further, and going back from an order finds it again
  await page.getByRole('link', { name: 'Received' }).click();
  await expect(page.getByText('No order matches.')).toBeVisible();
  await page.goBack();
  await expect(rows).toHaveCount(1);
  await rows.click();
  await expect(page).toHaveURL(/\/admin\/orders\/PP-/);
  await page.goBack();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText('Kavya');
  await page.getByRole('link', { name: 'Show all' }).click();
  await expect(rows).toHaveCount(2);
  expect(asked.length).toBeGreaterThan(3);
  expect(asked.filter((url) => /kavya|nobody/i.test(url))).toEqual([]);
});

test('stops guesses at the 6-digit code, from however many addresses', async ({ page }) => {
  await fetch(`${STAND_IN}/stand-in/forget-apps`);
  await page.goto('/admin/sign-in');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('only for the stand-in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL('/admin/code');
  const guess = async (from: number) =>
    (await page.request.post('/admin/code', { form: { step: 'code', code: '000000' }, headers: { Origin: 'http://localhost:3100', 'X-Forwarded-For': `10.0.0.${from}` } })).status();
  for (let from = 1; from <= 10; from += 1) expect(await guess(from)).toBe(400);
  expect(await guess(11)).toBe(429);
});

test('search engines find every public page of the live shop', async ({ request, page }) => {
  expect(await (await request.get('/robots.txt')).text()).toContain('Disallow: /admin\n');
  const map = await (await request.get('/sitemap.xml')).text();
  expect(map).toContain('<loc>http://localhost:3100/wall/pit-lane</loc>');
  expect(map).not.toMatch(/<loc>[^<]*\/(cart|admin|order-sent)/);
  await page.goto('/');
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:3100/');
  await page.goto('/wall/pit-lane?gap=5', { waitUntil: 'networkidle' });
  await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', 'http://localhost:3100/wall/pit-lane');
});

test('pictures from the store have our address and a name, and search engines may keep them', async ({ request }) => {
  const map = await (await request.get('/sitemap.xml')).text();
  const address = /<loc>http:\/\/localhost:3100\/sets\/sample-harbour<\/loc><image:image><image:loc>http:\/\/localhost:3100([^<]+)</.exec(map)?.[1];
  expect(address).toMatch(/^\/pictures\/[0-9a-f-]{36}\/800\/sample-harbour[a-z0-9-]*\.webp$/);
  const picture = await request.get(address!);
  expect(picture.status()).toBe(200);
  expect(picture.headers()['content-type']).toBe('image/webp');
  expect(picture.headers()['cache-control']).toContain('immutable');
  expect(picture.headers()).not.toHaveProperty('x-robots-tag');
  expect(picture.headers()).not.toHaveProperty('set-cookie');
  expect((await picture.body()).length).toBeGreaterThan(1000);
  // Nothing else of the store can be had this way
  for (const wrong of [address!.replace('/800/', '/900/'), address!.replace(/\/[^/]+\.webp$/, '/..%2F800.webp'), address!.replace('.webp', '.pdf'), '/pictures/00000000-0000-4000-8000-000000000000/800/a.webp']) {
    expect((await request.get(wrong)).status(), wrong).toBe(404);
  }
});

test('starts an empty shop text from ours, and refuses it while it has gaps', async ({ page }) => {
  await openPortal(page, '/admin/settings');
  const text = page.getByLabel('Returns and refunds');
  await expect(text).toHaveValue('');
  await page.getByRole('button', { name: /^Start with our text for Returns/ }).click();
  await expect(text).toHaveValue(/___/);
  const part = page.locator('#policies').locator('xpath=ancestor-or-self::form[1]');
  await part.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText(/“Returns and refunds” still has a gap/)).toBeVisible();
  await text.fill('We print it again.');
  await part.getByRole('button', { name: /^Save/ }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  expect(await sql(`select policies ->> 'returns' as text from public.settings`)).toEqual([{ text: 'We print it again.' }]);
  await sql(`update public.settings set policies = '{}'`);
});
