import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { fillBag } from '../browser/bag';
import { fillForm, isWide, orderButton, passRobotCheck, saved, sql, STAND_IN, startClean } from './help';

test.beforeEach(startClean);

const PASSWORD = 'only for the stand-in';
async function signIn(page: Page, email = 'owner@example.com', password = PASSWORD) {
  await page.goto('/admin');
  await expect(page).toHaveURL('/admin/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
const codeNow = async (secret: string) => (await (await fetch(`${STAND_IN}/stand-in/code?secret=${secret}`)).json()) as string;
async function checkScreen(page: Page) {
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([]);
  for (const width of [360, 768, 1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await isWide(page), `${width} px`).toBe(0);
    // The shop's tabs would lie over the buttons here
    await expect(page.getByRole('navigation', { name: 'Shop sections' })).toHaveCount(0);
  }
}

test('an owner connects an app, sees orders, and needs the code again next time', async ({ page }) => {
  await passRobotCheck(page);
  await fillBag(page);
  await page.goto('/cart');
  await fillForm(page);
  await orderButton(page).click();
  await saved(page);
  const reference = (await page.getByText(/^Reference/).locator('strong').textContent())!;

  await fetch(`${STAND_IN}/stand-in/forget-apps`);
  await signIn(page, 'owner@example.com', 'a wrong password');
  await expect(page.getByRole('alert')).toHaveText('The email or the password is not right.');
  await checkScreen(page);
  await signIn(page);
  await expect(page).toHaveURL('/admin/code');
  // The password alone opens nothing
  await page.goto('/admin');
  await expect(page).toHaveURL('/admin/code');

  await page.getByRole('button', { name: 'Connect my app' }).click();
  await expect(page.getByRole('img', { name: 'QR code for your authenticator app' })).toBeVisible();
  await checkScreen(page);
  const secret = (await page.getByText(/^[A-Z2-7]{32}$/).textContent())!;
  const code = page.getByLabel('6-digit code from your app');
  await code.fill('000000');
  await page.getByRole('button', { name: 'Go to the portal' }).click();
  await expect(page.getByRole('alert')).toContainText('That code is not right.');
  await code.fill(await codeNow(secret));
  await page.getByRole('button', { name: 'Go to the portal' }).click();

  await expect(page).toHaveURL('/admin');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Today');
  await page.goto('/admin/orders');
  await expect(page.getByRole('link', { name: reference })).toContainText('₹298');
  await expect(page.getByRole('link', { name: reference })).toContainText('Awaiting message');
  await checkScreen(page);
  const cookie = (await page.context().cookies()).find(({ name }) => name === 'pp-owner')!;
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax' });

  // On a phone it is behind "More"
  await page.getByRole('link', { name: 'More' }).click();
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL('/admin/sign-in');
  await signIn(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enter your code');
  await expect(page.getByRole('button', { name: 'Connect my app' })).toHaveCount(0);
  // Nobody with the password can connect an app of their own
  await page.request.post('/admin/code', { form: { step: 'connect' }, headers: { Origin: 'http://localhost:3100' } });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Enter your code');
  await page.getByLabel('6-digit code from your app').fill(await codeNow(secret));
  await page.getByRole('button', { name: 'Go to the portal' }).click();
  await expect(page).toHaveURL('/admin');
});

test('a login that is not on the list gets nowhere', async ({ page }) => {
  await sql(`insert into auth.users (email, password) values ('stranger@example.com', $1) on conflict do nothing`, [PASSWORD]);
  await signIn(page, 'stranger@example.com');
  await expect(page.getByRole('alert')).toHaveText('This login is not on the owner list.');
  await page.goto('/admin');
  await expect(page).toHaveURL('/admin/sign-in');
});

test('a made-up session is no session', async ({ page, context }) => {
  const forged = Buffer.from(JSON.stringify({ access: 'a.b.c', refresh: 'x', ends: 4_000_000_000 })).toString('base64');
  await context.addCookies([{ name: 'pp-owner', value: encodeURIComponent(forged), url: 'http://localhost:3100' }]);
  await page.goto('/admin');
  await expect(page).toHaveURL('/admin/sign-in');
});
