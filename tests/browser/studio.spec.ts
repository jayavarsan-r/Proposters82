import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator, type Page } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

/** A poster on the wall. Its name also tells where it hangs. */
const poster = (page: Page, title: string) =>
  page.getByRole('button', { name: new RegExp(`^${title}, A\\d, ₹\\d+, .* from the left`) });
const onWall = (page: Page) => page.locator('[data-print]');
/** The shop's posters. The first place in the list belongs to "Use my photo". */
const tray = (page: Page) =>
  page.getByRole('list', { name: /posters, ₹\d+ each$/ }).getByRole('button').filter({ hasNotText: 'Use my photo' });
const says = (page: Page) => page.getByRole('status').first();
const tab = (page: Page, name: string) => page.getByRole('tab', { name });
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

/** Pit Lane, placed by hand. */
const BY_HAND = '/wall/pit-lane?free=a4_5150_14650_with-great-responsibility.a3_30150_8500_porsche-racing.a4_63850_14650_cr7&space=desk_90000_90000';

async function arrange(page: Page) {
  await page.goto(BY_HAND);
  await expect(poster(page, 'Porsche Racing')).toBeVisible();
}

/** Where every print hangs, in pixels, after they stopped moving. */
async function boxes(page: Page) {
  await page.waitForTimeout(600);
  return onWall(page).evaluateAll((prints) => prints.map((print) => print.getBoundingClientRect().toJSON() as DOMRect));
}

function expectNoOverlap(prints: readonly DOMRect[]) {
  for (const [index, a] of prints.entries()) {
    for (const b of prints.slice(index + 1)) {
      expect(a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1).toBe(true);
    }
  }
}

/** Drags by millimetres on the wall. An A3 is 297 mm wide. */
async function drag(page: Page, print: Locator, dx: number, dy: number) {
  const pixels = (await poster(page, 'Porsche Racing').boundingBox())!.width / 297;
  const box = (await print.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + (dx * pixels) / 2, y + (dy * pixels) / 2, { steps: 4 });
  await page.mouse.move(x + dx * pixels, y + dy * pixels, { steps: 4 });
  await page.mouse.up();
}

test('a ready wall makes room for every poster that is added, and closes up when one goes', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await press(page, 'Add poster');
  await tray(page).first().click();
  await expect(onWall(page)).toHaveCount(4);
  await page.getByRole('radio', { name: 'A6' }).first().check();
  for (let count = 5; count <= 10; count += 1) {
    await tray(page).first().click();
    await expect(onWall(page)).toHaveCount(count);
  }
  expectNoOverlap(await boxes(page));
  await expect(page.getByText(/Fits, .* free each side/)).toBeVisible();
  await poster(page, 'Porsche Racing').click();
  await press(page, 'Remove');
  await expect(says(page)).toHaveText(/^Porsche Racing is off the wall\./);
  await expect(onWall(page)).toHaveCount(9);
  const after = await boxes(page);
  expectNoOverlap(after);
  await page.reload();
  await expect(onWall(page)).toHaveCount(9);
  await press(page, 'Shuffle');
  await expect(says(page)).toHaveText('A new arrangement.');
  const shuffled = await boxes(page);
  expect(shuffled).not.toEqual(after);
  expectNoOverlap(shuffled);
});

test('any poster can change its size, and all of them at once', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await page.getByRole('radio', { name: 'A6' }).check();
  await expect(says(page)).toHaveText('Porsche Racing is now A6. The ₹8 set saving ended.');
  await expect(poster(page, 'Porsche Racing')).toHaveAccessibleName(/^Porsche Racing, A6, ₹20/);
  await press(page, 'Add poster');
  await page.getByRole('group', { name: 'Size of every poster' }).getByRole('radio', { name: 'A4' }).check();
  await expect(says(page)).toHaveText('All posters are A4 now.');
  await expect(page.getByText('₹237', { exact: true })).toBeVisible();
  expectNoOverlap(await boxes(page));
});

test('two posters change places when one is dropped on the other', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  const left = page.getByRole('button', { name: /^Swap the left print/ });
  await expect(left).toHaveAccessibleName(/With Great Responsibility/);
  await left.dragTo(page.getByRole('button', { name: /^Swap the right print/ }));
  await expect(says(page)).toHaveText('With Great Responsibility and CR7 changed places.');
  await expect(left).toHaveAccessibleName(/CR7, A4/);
  await press(page, 'Undo');
  await expect(left).toHaveAccessibleName(/With Great Responsibility/);
});

test('a poster can hang anywhere by hand, and “Tidy up” lines them up again', async ({ page }) => {
  await page.goto('/wall/pit-lane?free=a3_30150_8500_porsche-racing.a4_63850_14650_cr7&space=desk_90000_90000&tidy=1&gap=4');
  await drag(page, poster(page, 'CR7'), 10, 250);
  await expect(says(page)).toHaveText('Now you place them by hand. “Tidy up” lines them up again.');
  await expect(poster(page, 'CR7')).not.toHaveAccessibleName(/14\.65 cm from the top/);
  await press(page, 'Tidy up');
  await expect(says(page)).toHaveText('Everything is lined up again.');
  await expect(page.getByRole('button', { name: 'Shuffle' })).toBeVisible();
});

test('drags a poster, snaps it to a neat place, and undoes and redoes it', async ({ page }) => {
  await arrange(page);
  const print = poster(page, 'CR7');
  await drag(page, print, 0, -63);
  // 6.15 cm up is in line with the top of the A3, and 1.5 mm away from where it was dropped
  await expect(print).toHaveAccessibleName(/63\.85 cm from the left, 8\.5 cm from the top/);
  await press(page, 'Undo');
  await expect(print).toHaveAccessibleName(/14\.65 cm from the top/);
  await page.keyboard.press('ControlOrMeta+Shift+z');
  await expect(print).toHaveAccessibleName(/8\.5 cm from the top/);
  await page.reload();
  await expect(print).toHaveAccessibleName(/8\.5 cm from the top/);
});

test('a bad drop goes back, and says why', async ({ page }) => {
  await arrange(page);
  const print = poster(page, 'CR7');
  const before = await print.getAttribute('aria-label');
  // Half over the A3. With its middle on it, the two would change places
  await drag(page, print, -70, 0);
  await expect(says(page)).toHaveText('Moved back: it covers Porsche Racing.');
  await expect(print).toHaveAttribute('aria-label', before!);
  await drag(page, print, 150, 0);
  await expect(says(page)).toHaveText('Moved back: that is outside the wall.');
  await expect(print).toHaveAttribute('aria-label', before!);
});

test('moves with the buttons and with the keyboard, as one step for Undo', async ({ page }) => {
  await arrange(page);
  const print = poster(page, 'With Great Responsibility');
  await print.click();
  await press(page, 'Move');
  await press(page, 'Down 5 mm');
  await press(page, 'Down 5 mm');
  await expect(print).toHaveAccessibleName(/15\.65 cm from the top/);
  await print.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(print).toHaveAccessibleName(/4\.65 cm from the left/);
  await expect(print).toBeFocused();
  await press(page, 'Undo');
  await expect(print).toHaveAccessibleName(/5\.15 cm from the left, 14\.65 cm from the top/);
});

test('copies and removes, with the price, and says when the set saving ends', async ({ page }) => {
  await arrange(page);
  const price = page.getByText(/^₹\d+$/).last();
  await expect(price).toHaveText('₹249');
  await poster(page, 'CR7').click();
  await press(page, 'Copy');
  await expect(says(page)).toHaveText('CR7 is on the wall.');
  await expect(onWall(page)).toHaveCount(4);
  await expect(price).toHaveText('₹328');
  await press(page, 'Remove');
  await expect(onWall(page)).toHaveCount(3);
  await expect(price).toHaveText('₹249');
  await poster(page, 'CR7').focus();
  await page.keyboard.press('Delete');
  await expect(onWall(page)).toHaveCount(2);
  await expect(says(page)).toHaveText('CR7 is off the wall. The ₹8 set saving ended.');
  await expect(price).toHaveText('₹178');
});

test('starts empty, and says so when a measured wall is full', async ({ page }) => {
  await page.goto('/wall');
  await page.getByRole('link', { name: 'Start empty' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your wall');
  await expect(page.getByRole('button', { name: 'Add wall to bag' })).toBeDisabled();
  await tab(page, 'Wall').click();
  await page.getByLabel('Width').fill('80');
  await page.getByLabel('Width').press('Enter');
  await tab(page, 'Posters').click();
  await page.getByRole('radio', { name: 'A3' }).first().check();
  const full = page.getByText(/^No room for that on a 80 × \d+ cm wall\./);
  for (let count = 1; count <= 8; count += 1) {
    await tray(page).first().click();
    await page.waitForTimeout(50);
    if (await full.isVisible()) break;
    await expect(onWall(page)).toHaveCount(count);
  }
  await expect(full).toBeVisible();
  const hung = await boxes(page);
  expect(hung.length).toBeGreaterThanOrEqual(2);
  expectNoOverlap(hung);
});

test('puts a free wall in the bag, orders it and edits it there', async ({ page }) => {
  await arrange(page);
  await poster(page, 'CR7').click();
  await press(page, 'Remove');
  await press(page, 'Add wall to bag');
  await expect(page.getByRole('heading', { name: 'Pit Lane wall, your version' })).toBeVisible();
  await page.getByLabel('First name').fill('Kavya');
  await page.getByRole('radio', { name: /pick it up/ }).check();
  await press(page, 'Order on WhatsApp');
  await expect(page.getByText(/^Hi Pro Posters! I'd like a wall of 1 A3 and 1 A4 prints, reference .* ₹178, stall pickup\./)).toBeVisible();
  await page.getByRole('link', { name: 'Change my order' }).click();
  await page.getByRole('link', { name: 'Edit Pit Lane wall, your version' }).click();
  await poster(page, 'Porsche Racing').click();
  await press(page, 'Copy');
  await expect(says(page)).toHaveText(/No free space for A3|is on the wall/);
  await press(page, 'Save changes');
  await expect(page).toHaveURL('/cart');
  await expect(page.getByRole('listitem').filter({ has: page.getByRole('heading') })).toHaveCount(1);
});

test('says how much too wide a wall is, and takes a typed width', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await tab(page, 'Wall').click();
  await page.getByText('On a door', { exact: true }).click();
  await expect(page.getByText('4.7 cm too wide for this door')).toBeVisible();
  await expect(page.getByLabel('Width')).toHaveValue('75');
  await page.getByLabel('Width').fill('79.6');
  await page.getByLabel('Width').press('Enter');
  await expect(page.getByText('0.1 cm too wide for this door')).toBeVisible();
  await page.getByLabel('Width').fill('80');
  await page.getByLabel('Height').focus();
  await expect(page.getByText('Fits, 0.15 cm free each side')).toBeVisible();
  await page.getByLabel('Height').fill('7');
  await page.getByLabel('Height').press('Enter');
  await expect(page.getByText('From 20 to 500 cm.')).toBeVisible();
  await page.reload();
  await tab(page, 'Wall').click();
  await expect(page.getByLabel('Width')).toHaveValue('80');
});

test('saves a wall, opens it again, and brings a deleted one back', async ({ page }) => {
  await arrange(page);
  await poster(page, 'CR7').click();
  await press(page, 'Remove');
  await tab(page, 'Save and share').click();
  await page.getByLabel('Save it in this browser as').fill('Bedroom');
  await press(page, 'Save');
  await expect(page.getByText('“Bedroom” is saved in this browser.')).toBeVisible();

  await page.goto('/wall');
  await page.getByRole('link', { name: 'Bedroom' }).click();
  await expect(onWall(page)).toHaveCount(2);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await tab(page, 'Save and share').click();
  await press(page, 'Save again');
  await expect(page.getByRole('list', { name: 'Saved walls' }).getByRole('listitem')).toHaveCount(1);
  await press(page, 'Delete Bedroom');
  await expect(page.getByRole('list', { name: 'Saved walls' }).getByRole('listitem')).toHaveCount(0);
  await press(page, 'Put it back');
  await page.reload();
  await tab(page, 'Save and share').click();
  await expect(page.getByRole('link', { name: 'Bedroom' })).toBeVisible();
});

test('tells when a saved wall has a new price or a poster that is gone', async ({ page }) => {
  const draft = (id: string, link: string) => ({ id, name: id, link, price: 20000 });
  await page.addInitScript((drafts) => {
    localStorage.setItem('pp-drafts', JSON.stringify({ state: { drafts }, version: 0 }));
  }, [draft('old', '/wall/empty?free=a4_0_0_kratos'), draft('gone', '/wall/empty?free=a4_0_0_kratos.a4_30000_0_retired')]);
  await page.goto('/wall');
  await page.getByRole('link', { name: 'old' }).click();
  await expect(page.getByRole('alert')).toHaveText('This wall was ₹200 when you saved it. It is now ₹79.');
  await page.goto('/wall');
  await page.getByRole('link', { name: 'gone' }).click();
  await expect(page.getByRole('alert')).toHaveText('One print in this link is no longer sold. We took it off the wall.');
  await expect(onWall(page)).toHaveCount(1);
});

test('shares a link that holds the layout and nothing personal', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await arrange(page);
  await tab(page, 'Save and share').click();
  await page.getByLabel('Save it in this browser as').fill('Kavya room');
  await press(page, 'Save');
  await press(page, 'Copy link');
  await expect(page.getByText('Copied.')).toBeVisible();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toMatch(/^http:\/\/localhost:3000\/wall\/pit-lane\?free=[a-z0-9_.-]+&space=desk_90000_90000$/);
  await expect(page.getByRole('link', { name: 'Send to my WhatsApp' })).toHaveAttribute(
    'href',
    `https://wa.me/?text=${encodeURIComponent(`My poster wall: ${link}`)}`,
  );
  await page.goto(link);
  await expect(onWall(page)).toHaveCount(3);
});

test('downloads the hanging guide as one PDF page', async ({ page }) => {
  await page.goto('/wall/pit-lane');
  await tab(page, 'Save and share').click();
  const waiting = page.waitForEvent('download');
  await press(page, 'Download the guide');
  const download = await waiting;
  expect(download.suggestedFilename()).toBe('pit-lane-hanging-guide.pdf');
  const text = (await readFile(await download.path())).toString('latin1');
  expect(text.startsWith('%PDF-1.4')).toBe(true);
  expect(text).toContain('Every gap is 4 cm.');
  expect(text).toContain('58.7 cm to the right, 6.15 cm down');
});

test.describe('inside Instagram', () => {
  test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Instagram 350.0.0' });
  test('says how to leave when saving fails, and offers no download that cannot work', async ({ page }) => {
    await page.addInitScript(() => {
      Storage.prototype.setItem = () => {
        throw new DOMException('QuotaExceededError');
      };
    });
    await page.goto('/wall/pit-lane');
    await tab(page, 'Save and share').click();
    await press(page, 'Save');
    await expect(page.getByText(/^This browser did not save it\. Tap the three dots at the top/)).toBeVisible();
    await expect(page.getByRole('list', { name: 'Saved walls' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Download the guide' })).toHaveCount(0);
  });
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  /** Real touches, sent the way the browser gets them from a screen. */
  async function touchScreen(page: Page) {
    const session = await page.context().newCDPSession(page);
    return (type: 'touchStart' | 'touchMove' | 'touchEnd', points: { x: number; y: number }[]) =>
      session.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((point, id) => ({ ...point, id })) });
  }

  test('two fingers zoom the wall without changing it', async ({ page }) => {
    await arrange(page);
    const touch = await touchScreen(page);
    await page.evaluate(() => scrollTo(0, 0));
    const print = poster(page, 'Porsche Racing');
    const before = (await print.boundingBox())!;
    const address = page.url();
    const middle = { x: before.x + before.width / 2, y: before.y + before.height / 2 };
    const fingers = (apart: number) => [{ x: middle.x - apart, y: middle.y }, { x: middle.x + apart, y: middle.y }];
    await touch('touchStart', fingers(30));
    for (const apart of [36, 42, 48, 54, 60]) await touch('touchMove', fingers(apart));
    await touch('touchEnd', []);
    await expect.poll(async () => (await print.boundingBox())!.width / before.width).toBeCloseTo(2, 0);
    expect(page.url()).toBe(address);
    await press(page, 'Zoom out');
    await press(page, 'Zoom out');
    await expect.poll(async () => (await print.boundingBox())!.width).toBeCloseTo(before.width, 0);
  });

  test('one finger moves the chosen poster, and scrolls the page from any other', async ({ page }) => {
    await arrange(page);
    const touch = await touchScreen(page);
    await page.evaluate(() => scrollTo(0, 0));
    const slide = async (print: Locator, dy: number) => {
      const box = (await print.boundingBox())!;
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await touch('touchStart', [{ x, y }]);
      for (const part of [0.25, 0.5, 0.75, 1]) await touch('touchMove', [{ x, y: y + dy * part }]);
      await touch('touchEnd', []);
    };
    // Only a chosen poster moves with a finger
    await poster(page, 'Porsche Racing').tap();
    await page.evaluate(() => scrollTo(0, 0));
    await slide(poster(page, 'Porsche Racing'), 60);
    await expect(poster(page, 'Porsche Racing')).not.toHaveAccessibleName(/8\.5 cm from the top/);
    expect(await page.evaluate(() => scrollY)).toBe(0);
    const other = await poster(page, 'CR7').getAttribute('aria-label');
    await slide(poster(page, 'CR7'), -100);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(20);
    await expect(poster(page, 'CR7')).toHaveAttribute('aria-label', other!);
  });

  for (const name of ['Posters', 'Wall', 'Save and share']) {
    test(`${name} has no accessibility problems, small text or small buttons`, async ({ page }) => {
      await arrange(page);
      await tab(page, name).click();
      if (name === 'Posters') {
        await poster(page, 'CR7').click();
        await press(page, 'Move');
      }
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id }) => id)).toEqual([]);
      const small = await page.evaluate(() => {
        const main = document.querySelector('main')!;
        const seen = [...main.querySelectorAll<HTMLElement>('*')].filter((element) => element.offsetParent && !element.closest('.visually-hidden'));
        const text = seen.filter((element) => element.childNodes.length > 0 && [...element.childNodes].some((node) => node.nodeType === 3 && node.textContent!.trim()) && parseFloat(getComputedStyle(element).fontSize) < 16);
        const targets = seen.filter((element) => element.matches('a, button, label:has(input), input:not([type="radio"])') && !element.matches('[data-print]') && element.getBoundingClientRect().height < 44);
        return [...text, ...targets].map((element) => element.outerHTML.slice(0, 90));
      });
      expect(small).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    });
  }
});
