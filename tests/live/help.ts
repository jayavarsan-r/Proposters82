import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';

export const STAND_IN = 'http://127.0.0.1:54329';

/** Looks into the database, past every access rule. */
export async function sql<Row = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<Row[]> {
  const answer = await fetch(`${STAND_IN}/stand-in/sql`, { method: 'POST', body: JSON.stringify({ sql: text, params }) });
  if (!answer.ok) throw new Error(await answer.text());
  return (await answer.json()) as Row[];
}

export const startClean = () =>
  sql(`with a as (delete from public.orders), b as (delete from public.checkout_sessions), c as (delete from public.request_limits),
       d as (delete from storage.objects), e as (delete from public.print_sheets), f as (delete from public.job_runs)
       update public.settings set whatsapp_number = '919876543210', rules = jsonb_set(rules, '{poster,a3}', '9900')`);

/** Stands in for Cloudflare's script: a new token each time, and never the same one twice. */
export const passRobotCheck = (page: Page) =>
  page.route('https://challenges.cloudflare.com/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `(() => {
        let give;
        const next = () => setTimeout(() => give('human-' + Math.random()), 50);
        window.turnstile = { render: (box, options) => { give = options.callback; next(); return 'one'; }, reset: next, remove() {} };
      })()`,
    }),
  );

const sample = (name: string) => ({ name: `${name}.webp`, mimeType: 'image/webp', buffer: readFileSync(`assets/photos/${name}.webp`) });
export const PHOTOS = [sample('graduation'), sample('dog'), sample('sunset')];

/** Ten Polaroid-style prints of three photos, through the real page. */
export async function addPrints(page: Page) {
  await page.goto('/customize/prints');
  await expect(page.getByText('Choose photos')).toBeVisible();
  await page.locator('input[type=file]').first().setInputFiles(PHOTOS);
  await page.getByRole('button', { name: 'Add copies to make 10' }).click();
  await page.getByLabel('Caption in the white border').fill('Bruno');
  await page.getByRole('button', { name: 'Add 10 prints to bag' }).click();
  await expect(page).toHaveURL('/cart');
}

export async function fillForm(page: Page, { pickup = false } = {}) {
  if (pickup) await page.getByRole('radio', { name: /pick it up/ }).check();
  await page.getByLabel('First name').fill('Kavya');
  if (pickup) return;
  await page.getByLabel('House number, street and area').fill('12 Sample Street, George Town');
  await page.getByLabel('Town or city').fill('Chennai');
  await page.getByLabel('PIN code').fill('600001');
}
export const orderButton = (page: Page) => page.getByRole('button', { name: 'Order on WhatsApp' });
export const saved = (page: Page) => expect(page.getByRole('heading', { level: 1 })).toHaveText('Your order is saved.', { timeout: 15_000 });
/** Through the whole sign-in, as an owner who connects an app for the first time. */
export async function openPortal(page: Page, path = '/admin') {
  await fetch(`${STAND_IN}/stand-in/forget-apps`);
  await page.goto('/admin/sign-in');
  await page.getByLabel('Email').fill('owner@example.com');
  await page.getByLabel('Password').fill('only for the stand-in');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('button', { name: 'Connect my app' }).click();
  const secret = await page.getByText(/^[A-Z2-7]{32}$/).textContent();
  await page.getByLabel('6-digit code from your app').fill((await (await fetch(`${STAND_IN}/stand-in/code?secret=${secret}`)).json()) as string);
  await page.getByRole('button', { name: 'Go to the portal' }).click();
  await expect(page).toHaveURL('/admin');
  if (path !== '/admin') await page.goto(path);
}
export const isWide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
