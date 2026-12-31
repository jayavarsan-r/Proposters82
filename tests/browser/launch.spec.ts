import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';

/** Tab until this has the focus. */
async function tabTo(page: Page, name: RegExp, role = '', most = 90) {
  for (let step = 0; step < most; step += 1) {
    await page.keyboard.press('Tab');
    const now = await page.evaluate(() => {
      const one = document.activeElement as HTMLInputElement;
      const label = one.getAttribute('aria-label') ?? (one.labels?.[0] ?? one).textContent ?? '';
      const { outlineStyle, outlineWidth } = getComputedStyle(one);
      // A radio button that is drawn as something else shows its focus on what is drawn
      const drawn = one.closest('label') && getComputedStyle(one.closest('label')!).outlineStyle !== 'none';
      return { label: label.trim(), role: one.tagName.toLowerCase(), seen: (outlineStyle !== 'none' && outlineWidth !== '0px') || Boolean(drawn), box: one.getBoundingClientRect().toJSON() as DOMRect };
    });
    if (name.test(now.label) && now.role.includes(role)) {
      expect(now.seen, `focus on "${now.label}" can be seen`).toBe(true);
      return;
    }
  }
  throw new Error(`Never reached ${String(name)}`);
}

test('an order with the keyboard alone', async ({ page }) => {
  await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
  await tabTo(page, /^Skip to the page$/, 'a', 1);
  await page.keyboard.press('Enter');
  await tabTo(page, /^Swap the left print/, 'button', 20);
  await page.keyboard.press('Enter');
  await tabTo(page, /^All$/, 'button', 30);
  // The list of posters is one stop, and the arrow keys move inside it
  const list = page.getByRole('list', { name: 'Swap it for' });
  await tabTo(page, new RegExp(`^${await list.locator('[data-stop]').first().getAttribute('aria-label')}$`), 'button', 30);
  await expect(page.getByText('Arrow keys go from poster to poster.')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowLeft');
  await expect(list.locator('[data-stop]').nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/prints=/);
  await tabTo(page, /Add wall to bag/, 'button', 5);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/cart');
  await tabTo(page, /First name/, 'input');
  await page.keyboard.type('Kavya');
  await tabTo(page, /House number/, 'textarea');
  await page.keyboard.type('12 Sample Street, George Town');
  await tabTo(page, /Town or city/, 'input');
  await page.keyboard.type('Chennai');
  await tabTo(page, /PIN code/, 'input');
  await page.keyboard.type('600001');
  await tabTo(page, /Order on WhatsApp/, 'button');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/order-sent');
  await expect(page.getByText(/^Hi Pro Posters!/)).toBeVisible();
});

test.describe('at 200% zoom', () => {
  // What a laptop of 1440 px shows then
  test.use({ viewport: { width: 720, height: 450 }, deviceScaleFactor: 2 });
  for (const path of ['/', '/shop', '/collections/vijay', '/product/cr7', '/wall/pit-lane', '/wall/empty', '/packs', '/splits', '/sets', '/sets/sample-garage-wall', '/customize/prints', '/cart', '/returns']) {
    test(`${path} fits and can be read`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path, { waitUntil: 'networkidle' });
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      // Nothing that stays in place may take more than half of the little height there is
      const kept = await page.evaluate(() => [...document.querySelectorAll('body *')].filter((one) => ['fixed', 'sticky'].includes(getComputedStyle(one).position) && one.getClientRects().length > 0)
        .map((one) => one.getBoundingClientRect()).filter(({ top, bottom, width }) => width > 300 && bottom > 0 && top < innerHeight).reduce((sum, { height }) => sum + Math.min(height, innerHeight), 0));
      expect(kept).toBeLessThan(450 * 0.62);
      expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id }) => id)).toEqual([]);
    });
  }
});

test('the help pages lead to each other, and from the bag', async ({ page }) => {
  await page.goto('/cart');
  await page.goto('/wall/pit-lane');
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await page.getByRole('navigation', { name: 'Before you order' }).getByRole('link', { name: 'Returns and refunds' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Damaged, wrong or late');
  const tabs = page.getByRole('navigation', { name: 'Help pages' });
  await expect(tabs.getByRole('link', { name: 'Returns' })).toHaveAttribute('aria-current', 'page');
  await tabs.getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your photos stay yours');
  await page.getByRole('link', { name: 'Ask us' }).click();
  await expect(page).toHaveURL('/contact');
  await expect(page.getByRole('link', { name: 'Open WhatsApp' })).toHaveAttribute('href', /^https:\/\/wa\.me\/917603824404\?text=/);
});

test('the pages hold to their own rule about what they load', async ({ page }) => {
  const broken: string[] = [];
  page.on('console', (message) => message.text().includes('Content Security Policy') && broken.push(message.text()));
  for (const path of ['/', '/shop', '/product/cr7', '/wall/pit-lane', '/customize/prints', '/cart', '/contact']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    await expect(page.locator('meta[http-equiv="Content-Security-Policy"]')).toHaveCount(1);
  }
  expect(broken).toEqual([]);
  // The rule works: a script from somewhere else does not run
  await page.evaluate(() => document.head.append(Object.assign(document.createElement('script'), { src: 'https://example.com/x.js' })));
  await expect.poll(() => broken.length).toBe(1);
});

test('the demo tells search engines nothing about its pages', async ({ request }) => {
  expect(await (await request.get('/robots.txt')).text()).toBe('User-agent: *\nAllow: /\n');
  expect(await (await request.get('/sitemap.xml')).text()).not.toContain('<loc>');
});

test.describe('with long Tamil names', () => {
  test.use({ viewport: { width: 360, height: 800 } });
  // The second word is longer than most, and cannot be broken at a space
  const LONG = 'தளபதி பிறந்தநாள்கொண்டாட்டச்சுவரொட்டி சிறப்புத் தொகுப்பு';
  for (const path of ['/', '/shop', '/collections', '/product/cr7', '/wall/pit-lane', '/packs', '/splits', '/sets', '/sets/sample-garage-wall', '/wall', '/cart']) {
    test(`${path} keeps its layout`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      if (path === '/cart') {
        await page.goto('/wall/pit-lane', { waitUntil: 'networkidle' });
        await page.getByRole('button', { name: 'Add wall to bag' }).click();
        await expect(page).toHaveURL('/cart');
      } else await page.goto(path, { waitUntil: 'networkidle' });
      const cut = await page.evaluate((long) => {
        const names = [...document.querySelectorAll<HTMLElement>('main :is(h1, h2, h3, li a, li a > :first-child, nav a)')].filter((one) => one.getClientRects().length > 0 && getComputedStyle(one).display !== 'inline');
        // Some posters stick out of their tile on purpose, so only what the name adds counts
        const before = names.map((one) => one.scrollWidth - one.clientWidth);
        for (const one of names) for (const node of one.childNodes) if (node.nodeType === 3 && /[a-z]{3}/i.test(node.textContent!)) node.textContent = long;
        return names.filter((one, at) => one.scrollWidth - one.clientWidth > Math.max(1, before[at]!) && getComputedStyle(one).overflowX === 'visible').map((one) => `${one.tagName}.${one.className} ${one.scrollWidth} > ${one.clientWidth}`);
      }, LONG);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      expect([...new Set(cut)]).toEqual([]);
    });
  }
});
