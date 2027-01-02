import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';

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
  await page.getByRole('tab', { name: 'Wall' }).click();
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
  await page.getByRole('tab', { name: 'Wall' }).click();
  await page.getByRole('radio', { name: 'Mist' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'mist');
  await page.reload({ waitUntil: 'commit' });
  await expect(page.locator('html')).toHaveAttribute('data-paint', 'mist');
  // The page is still loading here, and a tab answers only once its script is there
  await expect(async () => {
    await page.getByRole('tab', { name: 'Wall' }).click();
    await expect(page.getByRole('radio', { name: 'Mist' })).toBeChecked({ timeout: 500 });
  }).toPass();
});

for (const paint of ['Sand', 'Clay', 'Sage', 'Mist']) {
  test(`${paint} keeps enough contrast`, async ({ page }) => {
    await page.goto('/wall/pit-lane');
    await page.getByRole('tab', { name: 'Wall' }).click();
    await page.getByRole('radio', { name: paint }).check();
    const { violations } = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(violations).toEqual([]);
  });
}

/** The turning room of posters, below the wall collections. */
const hallOf = (page: Page) => page.getByRole('region', { name: 'Or pick every poster yourself.' });
const spotlightOf = (page: Page) => page.getByRole('region', { name: 'Put your hero on the wall.' });

for (const [width, height] of [[390, 844], [768, 1024], [1024, 700], [1366, 650], [1440, 900], [1920, 1080]] as const) {
  test(`the first screen shows a wall, its price and its button at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const spotlight = spotlightOf(page);
    await expect(spotlight.getByRole('heading', { level: 1 })).toBeInViewport({ ratio: 1 });
    await expect(spotlight.getByText('₹329')).toBeInViewport({ ratio: 1 });
    await expect(spotlight.getByRole('link', { name: 'See this wall' })).toBeInViewport({ ratio: 1 });
    // The names stand on the room, and nothing makes the page wider than the screen
    const room = (await spotlight.locator('img').last().boundingBox())!;
    const names = (await spotlight.getByRole('group', { name: 'Show one wall' }).boundingBox())!;
    expect(names.y + names.height).toBeLessThanOrEqual(room.y + room.height + 1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  });
}

test('the next wall comes by itself, until someone picks one', async ({ page }) => {
  await page.goto('/');
  const spotlight = spotlightOf(page);
  const open = spotlight.getByRole('group', { name: 'Show one wall' }).locator('[aria-pressed=true]');
  await expect(open).toHaveText('Sample Garage');
  await expect(open).toHaveText('Sample Cinema', { timeout: 12_000 });
  // It is dear enough to bring gifts, and costs less than its posters one by one
  await expect(spotlight.getByRole('list', { name: 'Free with it' }).getByRole('listitem')).toHaveText(['Free delivery', '5 surprise Polaroid-style prints, free']);
  await expect(spotlight.locator('s')).toHaveText('₹712');
  await spotlight.getByRole('button', { name: 'Sample Garage' }).click();
  await expect(open).toHaveText('Sample Garage');
  await expect(spotlight.getByRole('button', { name: 'Change the walls by themselves' })).toBeVisible();
  await page.waitForTimeout(7500);
  await expect(open).toHaveText('Sample Garage');
  await spotlight.getByRole('link', { name: 'See this wall' }).click();
  await expect(page).toHaveURL('/sets/sample-garage-wall');
});

for (const [width, height] of [[360, 740], [390, 844], [768, 1024], [1024, 700], [1366, 650], [1440, 900], [1920, 1080]] as const) {
  test(`the words of the hall stay clear of the posters at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const hall = hallOf(page);
    await hall.evaluate((section) => section.scrollIntoView());
    await expect(hall.getByRole('link', { name: 'Build your wall' })).toBeInViewport({ ratio: 1 });
    const { words, posters } = await hall.evaluate((section) => {
      const box = (element: Element) => element.getBoundingClientRect().toJSON() as DOMRect;
      const cards = [...section.querySelectorAll<HTMLElement>('a[href^="/product/"]')];
      return {
        words: [...section.querySelectorAll('h2, h2 + p, h2 ~ div a')].map(box),
        posters: cards.filter((card) => getComputedStyle(card).visibility === 'visible').map(box),
      };
    });
    expect(words).toHaveLength(4);
    expect(posters.length).toBeGreaterThan(4);
    for (const word of words) {
      for (const poster of posters) {
        expect(word.bottom <= poster.top + 1 || word.right < poster.left || word.left > poster.right).toBe(true);
      }
    }
  });
}

test('the hall goes to the next theme once every poster has gone by', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  // It turns only while someone can see it
  await hallOf(page).evaluate((section) => section.scrollIntoView());
  const themes = hallOf(page).getByRole('group', { name: 'Show one collection' });
  const open = themes.locator('[aria-pressed=true]');
  await expect(open).toHaveText('Vijay');
  await page.clock.runFor(8_000);
  await expect(open).toHaveText('Vijay');
  // The pictures of the next theme have to be there first
  await page.waitForLoadState('networkidle');
  await page.clock.runFor(13_000);
  await expect(open).toHaveText('Avengers');
});

test('the hall shows the theme that is picked, stops when asked, and opens it', async ({ page }) => {
  await page.goto('/');
  const hall = hallOf(page);
  await hall.getByRole('button', { name: 'Dhoni & Kohli' }).click();
  await expect(hall.getByRole('button', { name: 'Dhoni & Kohli' })).toHaveAttribute('aria-pressed', 'true');
  await hall.getByRole('button', { name: 'Stop the moving posters' }).click();
  await expect(hall.getByRole('button', { name: 'Move the posters' })).toBeVisible();
  await hall.getByRole('link', { name: 'See all 15 Dhoni & Kohli posters' }).click();
  await expect(page).toHaveURL('/collections/dhoni-kohli');
  await expect(page.getByRole('status').first()).toHaveText('15 posters');
});

test('the wall on the home page fills by itself until someone touches it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Build your wall' }).click();
  const wall = page.getByRole('region', { name: 'Add a poster. The wall makes room.' });
  await expect(wall).toBeInViewport();
  const hung = wall.getByRole('list', { name: 'Posters for this wall' }).locator('[aria-pressed=true]');
  await expect.poll(() => hung.count(), { timeout: 10_000 }).toBeGreaterThan(4);
  await hung.first().click();
  const left = await hung.count();
  await page.waitForTimeout(1600);
  await expect(hung).toHaveCount(left);
});

test('builds a wall on the home page and goes on in the studio', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const wall = page.getByRole('region', { name: 'Add a poster. The wall makes room.' });
  const choices = wall.getByRole('list', { name: 'Posters for this wall' });
  await expect(wall.getByText('1 A3 and 2 A4 prints, 75.7 × 42 cm')).toBeVisible();
  await choices.getByRole('button').nth(3).click();
  await expect(wall.getByRole('status')).toContainText('₹356 2 A3 and 2 A4 prints');
  await wall.getByRole('button', { name: 'Study desk' }).click();
  await expect(wall.getByRole('button', { name: 'Study desk' })).toHaveAttribute('aria-pressed', 'true');
  await wall.getByRole('button', { name: 'Shuffle' }).click();
  await wall.getByRole('link', { name: 'Open it in the studio' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your wall');
  await expect(page.locator('[data-print]')).toHaveCount(4);
  await expect(page.getByText('₹356', { exact: true })).toBeVisible();
});

test('fills the whole wall with one theme', async ({ page }) => {
  await page.goto('/wall/star-wall');
  await page.getByRole('group', { name: 'Show one theme' }).getByRole('button', { name: 'Superheroes' }).click();
  await page.getByRole('button', { name: 'Fill the whole wall with Superheroes' }).click();
  await expect(page.getByRole('status').first()).toHaveText('The wall is now all Superheroes.');
  const designs = () => page.locator('[data-print]').evaluateAll((prints) => prints.map((print) => (print as HTMLElement).dataset.print));
  const filled = await designs();
  expect(new Set(filled).size).toBe(13);
  expect(filled).not.toContain('heart-hands');
  await page.reload();
  await expect.poll(designs).toEqual(filled);
  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await expect(page.getByText('₹575').first()).toBeVisible();
});

test('changes to another layout, and shows which one is open', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/wall/double-feature');
  const layouts = page.getByRole('navigation', { name: 'Layouts' });
  await expect(layouts.getByRole('link', { name: 'Double Feature' })).toBeInViewport({ ratio: 1 });
  await layouts.getByRole('link', { name: 'Mini Grid' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mini Grid');
  await expect(page.locator('[data-print]')).toHaveCount(6);
  await expect(layouts.getByRole('link', { name: 'Mini Grid' })).toHaveAttribute('aria-current', 'page');
});

test('a star page opens a wall of only that star', async ({ page }) => {
  await page.goto('/collections/vijay');
  await page.getByRole('link', { name: 'Build this wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Thalapathy');
  await expect(page.locator('[data-print]')).toHaveCount(22);
});

test('collections shows every collection, and one opens from the home page', async ({ page }) => {
  await page.goto('/collections');
  await expect(page.locator('main li a[href^="/collections/"]')).toHaveCount(14);
  // People, teams and styles with enough posters have a page too
  await page.getByRole('region', { name: 'Looking for somebody?' }).getByRole('link', { name: /^Virat Kohli/ }).click();
  await expect(page).toHaveURL('/posters/virat-kohli');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Virat Kohli');
  await page.goto('/');
  await page.getByRole('link', { name: /^Football/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Football');
  await expect(page.getByRole('status').first()).toHaveText('8 posters');
});

test('demo mode is labelled and stays out of search engines', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Demo', { exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
});

test('says when a page does not exist', async ({ page }) => {
  expect((await page.goto('/no-such-page'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page does not exist.');
});

test('the demo has no owner login', async ({ page, request }) => {
  for (const path of ['/admin', '/admin/sign-in', '/admin/code']) {
    expect((await page.goto(path))?.status()).toBe(404);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('No login here.');
  }
  expect((await request.post('/api/orders/finish', { data: { checkout: 'x' } })).status()).toBe(404);
});
