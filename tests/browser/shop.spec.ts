import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { bagLink, fillBag } from './bag';

test.use({ viewport: { width: 390, height: 844 } });

const field = (page: Page) => page.getByRole('searchbox', { name: 'Search posters, or type a wall code' });
const prints = (page: Page) => page.locator('main a[href^="/product/"]');
/** A list draws its first 60, and the rest when asked. */
const all = (page: Page) => page.getByText('60 of 297 posters', { exact: true });
const orderButton = (page: Page) => page.getByRole('button', { name: 'Order on WhatsApp' });

test('searches in English and Tamil, and keeps the search in the address', async ({ page }) => {
  await page.goto('/shop');
  await expect(prints(page)).toHaveCount(60);
  await expect(all(page)).toBeVisible();
  await field(page).pressSequentially('luffy');
  await expect(prints(page)).toHaveCount(10);
  await expect(prints(page).first()).toContainText('Luffy');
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
  await expect(page.getByRole('status').first()).toHaveText('297 posters in A6');
  await expect(page.locator('main li', { has: page.locator('a[href^="/product/"]') }).first()).toContainText('A6 ₹20');
  await page.getByRole('link', { name: 'Anime & games' }).click();
  await expect(page).toHaveURL('/collections/anime?size=a6');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Anime & games');
  await expect(page.getByRole('radio', { name: 'A6' })).toBeChecked();
  await expect(prints(page)).toHaveCount(28);
  await prints(page).first().click();
  await expect(page.getByRole('radio', { name: /^A6/ })).toBeChecked();
});

test('Back returns to the same search and the same place in the list', async ({ page }) => {
  await page.goto('/shop');
  await page.getByRole('radio', { name: 'A4' }).check();
  await page.getByRole('button', { name: 'Show 120 more' }).click();
  await expect(prints(page)).toHaveCount(180);
  await page.getByRole('button', { name: 'Show 101 more' }).click();
  await expect(prints(page)).toHaveCount(281);
  const last = prints(page).last();
  // Playwright may scroll a little before it taps, so the page notes where it was at the tap.
  await page.evaluate(() => addEventListener('click', () => sessionStorage.setItem('at-tap', String(scrollY)), true));
  await last.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('The Duality of Tony');
  await page.goBack();
  await expect(page.getByRole('radio', { name: 'A4' })).toBeChecked();
  const atTap = await page.evaluate(() => Number(sessionStorage.getItem('at-tap')));
  // So far down that it needs the whole list again
  expect(atTap).toBeGreaterThan(5000);
  // The browser may round the place by a pixel
  await expect.poll(() => page.evaluate((from) => Math.abs(scrollY - from), atTap)).toBeLessThanOrEqual(1);
});

test('the Shop link clears a search that is only in the address', async ({ page }) => {
  await page.goto('/shop');
  await field(page).fill('kratos');
  await expect(prints(page)).toHaveCount(1);
  await page.getByRole('navigation', { name: 'Shop sections' }).getByRole('link', { name: 'Shop' }).click();
  await expect(field(page)).toHaveValue('');
  await expect(all(page)).toBeVisible();
});

test('typing a wall code opens that wall', async ({ page }) => {
  await page.goto('/');
  // On a phone the bar at the bottom leads to the search
  await page.getByRole('navigation', { name: 'Shop sections' }).getByRole('link', { name: 'Search' }).click();
  await expect(field(page)).toBeFocused();
  await field(page).fill('minigrid');
  await expect(page.getByRole('link', { name: /Mini Grid wall/ })).toBeVisible();
  await field(page).press('Enter');
  await expect(page).toHaveURL('/wall/mini-grid');
});

test('an empty search offers a way out', async ({ page }) => {
  await page.goto('/collections/anime?q=messi');
  await expect(page.getByText('There are 2 matches outside Anime & games.')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
  await page.getByRole('link', { name: 'Search all posters' }).click();
  await expect(prints(page)).toHaveCount(2);
  await expect(prints(page).first()).toContainText('Lionel');
  await field(page).fill('zebra');
  await expect(page.getByRole('link', { name: 'Ask us to make it' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear filters' }).click();
  await expect(all(page)).toBeVisible();
});

test('orders a single print', async ({ page }) => {
  await page.goto('/product/discipline');
  await page.getByRole('radio', { name: /^A6/ }).check();
  await page.getByRole('radio', { name: /^A3/ }).check();
  await expect(page.getByRole('radio', { name: 'A3 29.7 × 42 cm ₹99' })).toBeChecked();
  await expect(page).toHaveURL(/\/product\/discipline\?size=a3$/);
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status').first()).toContainText('Discipline, A3 in your bag.');
  await page.getByRole('link', { name: 'Go to bag' }).click();

  // One A3 is under the delivery minimum, and the page says by how much.
  await expect(page.getByText('Add ₹100 more for delivery, or choose stall pickup.')).toBeVisible();
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'One more' }).click();
  await expect(bagLink(page, 3)).toBeVisible();
  await page.getByLabel('First name').fill('Kavya');
  await page.getByLabel('House number, street and area').fill('12 Sample Street, George Town');
  await page.getByLabel('Town or city').fill('Chennai');
  await page.getByLabel('PIN code').fill('600001');
  await orderButton(page).click();
  await expect(page.getByText(/I'd like 3 A3 prints, reference PP-\w{6}\. ₹346 with delivery\./)).toBeVisible();
});

test('shows a poster in real rooms, to scale and in the chosen size', async ({ page }) => {
  await page.goto('/product/smoke');
  const pictures = page.getByRole('region', { name: 'Pictures of Smoke' });
  const thumbs = page.getByRole('group', { name: 'Choose a picture' }).getByRole('button');
  await expect(thumbs).toHaveCount(5);
  await expect(pictures.getByRole('img', { name: /surrounded by smoke/ })).toBeInViewport();
  const room = pictures.locator('figure').filter({ hasText: 'Living room' });
  const printed = async () => (await room.locator('[data-print] img').boundingBox())!.width;
  // A new size opens the room, because the poster alone would look the same
  await page.getByRole('radio', { name: /^A6/ }).check();
  await expect(room).toBeInViewport({ ratio: 0.9 });
  await expect(room).toContainText('A6, 10.5 × 14.85 cm');
  await expect.poll(printed).toBeGreaterThan(20);
  await page.waitForTimeout(700);
  const small = await printed();
  await page.getByRole('radio', { name: /^A3/ }).check();
  await expect.poll(async () => (await printed()) / small).toBeCloseTo(297 / 105, 1);
  await thumbs.last().click();
  await expect(pictures.getByText('All sizes')).toBeInViewport();
  await expect(thumbs.last()).toHaveAttribute('aria-pressed', 'true');
});

test('says what is known about a poster, and builds a wall around it', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/product/smoke');
  await expect(page.getByText(/From our Tamil cinema collection\. Code PP-A3-15\./)).toBeVisible();
  await page.getByText('Size and print', { exact: true }).click();
  await expect(page.getByText('Square corners, no border added, frame not included')).toBeVisible();
  for (const fact of ['Premium thick board, 300 GSM', 'Neutral finish, neither matte nor glossy']) await expect(page.getByText(fact)).toBeVisible();
  const wall = page.getByRole('region', { name: 'Build a wall around it' });
  await expect(wall.getByRole('button', { name: /^Smoke, A4/ })).toHaveAttribute('aria-pressed', 'true');
  await wall.getByRole('link', { name: 'Open it in the studio' }).click();
  await expect(page.locator('button[data-print=smoke]')).toBeVisible();
});

test('adds a poster from the list with one or two taps', async ({ page }) => {
  await page.goto('/shop?q=kratos');
  await page.getByRole('button', { name: 'Add Kratos to bag' }).click();
  await page.getByRole('group', { name: 'Size of Kratos' }).getByRole('button', { name: /^A4/ }).click();
  await expect(page.getByText('A4 in your bag')).toBeVisible();
  await page.getByRole('radio', { name: 'A6' }).check();
  await page.getByRole('button', { name: 'Add Kratos to bag, A6' }).click();
  await expect(bagLink(page, 2)).toBeVisible();
});

test('puts a combo pack in the bag in another size, and opens it in the studio', async ({ page }) => {
  await page.goto('/packs');
  await expect(page.getByRole('article')).toHaveCount(11);
  await page.getByRole('group', { name: 'Show one collection' }).getByRole('button', { name: 'Cricket' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  const pack = page.getByRole('article', { name: 'Hitman 45' });
  await pack.getByRole('radio', { name: 'All A4' }).check();
  await pack.getByRole('button', { name: /^Add to bag/ }).click();
  await expect(pack.getByRole('status')).toHaveText('Hitman 45 is in your bag.');
  await expect(bagLink(page, 1)).toBeVisible();
  await pack.getByRole('link', { name: /^Change it/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hitman 45');
  await expect(page.locator('[data-print]')).toHaveCount(6);
  await expect(page.locator('[data-print]').first()).toHaveAccessibleName(/, A4, ₹79/);
});

test('shows split posters by collection, and orders one as a set', async ({ page }) => {
  await page.goto('/packs');
  await page.getByRole('navigation', { name: 'Shop', exact: true }).getByRole('link', { name: 'Split posters' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Split posters');
  // Six of the demo, and two sets from the catalogue
  await expect(page.getByRole('article')).toHaveCount(8);
  await page.getByRole('group', { name: 'Show one collection' }).getByRole('button', { name: 'Cars & bikes' }).click();
  await expect(page.getByRole('article')).toHaveCount(2);
  const split = page.getByRole('article', { name: 'Carbon' });
  await expect(split.getByText(/^One picture on 4 A4 prints/)).toBeVisible();
  await expect(split.locator('[data-print]')).toHaveCount(4);
  await split.getByRole('button', { name: /^Add to bag/ }).click();
  await expect(split.getByRole('status')).toHaveText('Carbon is in your bag.');
  await split.getByRole('link', { name: 'Go to bag' }).click();
  await expect(page.getByText('Carbon', { exact: true }).first()).toBeVisible();
  await page.goto('/collections/motorsport');
  await expect(page.getByRole('article', { name: 'Unleash' })).toBeVisible();
});

test('sells a wall collection from its list and its page, and finds it by name', async ({ page }) => {
  await page.goto('/packs');
  await page.getByRole('navigation', { name: 'Shop', exact: true }).getByRole('link', { name: 'Wall collections' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wall collections');
  await expect(page.getByRole('article')).toHaveCount(2);
  // Each picture stays in its own card
  for (const card of await page.getByRole('article').all()) expect((await card.locator('a').first().boundingBox())!.width).toBeLessThanOrEqual((await card.boundingBox())!.width);
  await page.getByRole('group', { name: 'Show one theme' }).getByRole('button', { name: 'Cars' }).click();
  await expect(page.getByRole('article')).toHaveCount(1);
  const garage = page.getByRole('article', { name: 'Sample Garage' });
  await expect(garage.getByText('Mini. 4 A4 and 2 A6 prints, 76.7 × 50.7 cm')).toBeVisible();
  await garage.getByRole('button', { name: /^Add to bag/ }).click();
  await expect(bagLink(page, 1)).toBeVisible();

  await garage.getByRole('link', { name: 'Sample Garage', exact: true }).or(garage.getByRole('link', { name: /^See it big/ })).last().click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sample Garage');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Add to bag ₹329/ }).click();
  await expect(main.getByText('2 × Sample Garage in your bag.')).toBeVisible();
  await expect(bagLink(page, 2)).toBeVisible();
  // The guide is one tap away
  await page.getByRole('button', { name: 'Show the picture with the numbers' }).click();
  await expect(page.getByRole('group', { name: 'Choose a picture' }).getByRole('button').last()).toHaveAttribute('aria-pressed', 'true');

  await main.getByRole('link', { name: 'Go to bag' }).click();
  await expect(page.getByText('4 A4 and 2 A6 prints')).toBeVisible();
  await page.getByRole('button', { name: 'Remove Sample Garage' }).click();
  await expect(page.getByText('4 A4 and 2 A6 prints')).toHaveCount(0);

  await page.goto('/shop?q=garage');
  await expect(page.getByRole('article', { name: 'Sample Garage' })).toBeVisible();
  await page.goto('/sets/nothing-like-it');
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText('Sample Garage');
});

test('says that a small set alone is under the least for delivery', async ({ page }) => {
  await page.goto('/sets/sample-peak-split-2-a3');
  await expect(page.getByText('We deliver from ₹199. Add something to it, or pick it up at our stall.')).toBeVisible();
});

test('crosses out what single posters cost, and says what a set brings with it', async ({ page }) => {
  await page.goto('/sets');
  const cinema = page.getByRole('article', { name: 'Sample Cinema' });
  await expect(cinema.getByText('Save ₹73')).toBeVisible();
  await expect(cinema.getByText(/12 single posters cost ₹712/)).toBeVisible();
  // It saves less than ₹50, so nothing is crossed out
  await expect(page.getByRole('article', { name: 'Sample Garage' }).locator('s')).toHaveCount(0);

  await page.goto('/sets/sample-cinema-wall');
  await expect(page.getByText('You save ₹73. 12 single posters of these sizes cost ₹712.')).toBeVisible();
  await expect(page.getByRole('list', { name: 'Free with it' }).getByRole('listitem')).toHaveText(['Free delivery', '5 surprise Polaroid-style prints']);
  await expect(page.getByRole('heading', { name: 'Free with this set' })).toBeVisible();
  // The delivery and five prints of an own photo cost that much
  await expect(page.getByText(/^Worth ₹\d+\. It comes by itself with your order\.$/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'More gifts' }).getByRole('listitem').first()).toHaveText('2 free mystery postersAdd ₹110 more');
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);
});

test('says how little is missing for the first gift of a small set', async ({ page }) => {
  await page.goto('/sets');
  await expect(page.getByRole('article', { name: 'Sample Garage' }).getByText('Add ₹20 more for free delivery')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Sample Cinema' }).getByText('Free delivery and 5 surprise prints')).toBeVisible();
  await page.goto('/sets/sample-garage-wall');
  await expect(page.getByRole('heading', { name: 'Add ₹20 more, and get free' })).toBeVisible();
  // Under the least that we deliver there is one amount only, and no second one to confuse it
  await page.goto('/sets/sample-peak-split-2-a3');
  await expect(page.getByRole('heading', { name: 'From ₹349, and get free' })).toBeVisible();
});

test('the bag says what is free, and how far the next gift is', async ({ page }) => {
  await fillBag(page, [{ id: 'a', kind: 'poster', design: 'smoke', size: 'a3', quantity: 7 }, { id: 'b', kind: 'poster', design: 'hulk', size: 'a6', quantity: 11 }]);
  await page.goto('/cart');
  const offers = page.getByRole('region', { name: 'Free with your order' });
  await expect(offers.getByRole('status')).toHaveText('Add ₹86 more for 4 free prints of your photos.');
  await expect(offers.getByRole('listitem').filter({ hasText: '2 mystery A4 posters' })).toContainText('yours');
  // The twelfth A6 makes two of them free, so the total goes down
  await page.getByRole('button', { name: 'One more' }).last().click();
  await expect(page.getByText('2 A6 posters free')).toBeVisible();
  await expect(offers.getByRole('status')).toHaveText('Add ₹106 more for 4 free prints of your photos.');
  await page.getByRole('button', { name: 'One more' }).first().click();
  await page.getByRole('button', { name: 'One more' }).first().click();
  await expect(offers.getByRole('status')).toHaveText('You have earned all of them.');
  await expect(page.getByRole('link', { name: /Add 4 of your photos, free/ })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id }) => id)).toEqual([]);

  await page.getByText('I’ll pick it up').or(page.getByText("I'll pick it up")).first().click();
  await page.getByLabel('First name').fill('Kavya');
  await orderButton(page).click();
  await expect(page.getByText(/2 of the A6 prints are free\. My free gifts: 5 surprise Polaroid-style prints and 2 mystery posters\./)).toBeVisible();
  await expect(page.getByText('₹50 off your next order.')).toBeVisible();
});

test('the home page shows every offer', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Hang more, get more for free.' }).getByRole('listitem')).toHaveCount(5);
});

test('counts A6 prints towards the minimum across designs', async ({ page }) => {
  await fillBag(page, [{ id: 'a', kind: 'poster', design: 'hulk', size: 'a6', quantity: 4 }]);
  await page.goto('/product/discipline?size=a6');
  await expect(page.getByText('A6 posters start at 6 pieces. Mix any designs.')).toBeVisible();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status').first()).toContainText('1 more A6 to go, any design.');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('status').first()).toHaveText('2 × Discipline, A6 in your bag.');
});

test('tries a print on a wall, in the size that was chosen', async ({ page }) => {
  await page.goto('/product/discipline?size=a3');
  await page.getByRole('link', { name: 'Try it on a wall' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Double Feature');
  await expect(page.getByRole('button', { name: 'Swap the left print: Discipline, A3, ₹99' })).toHaveAttribute('aria-pressed', 'true');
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
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your wall');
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

test('offers only designs that are sold in the size of the place', async ({ page }) => {
  await page.goto('/wall/double-feature');
  await page.getByRole('button', { name: /^Swap the left print/ }).click();
  await expect(page.getByRole('button', { name: 'Discipline', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'The Whistle', exact: true })).toHaveCount(0);
  await page.getByRole('radio', { name: 'A6' }).check();
  // It comes late in the list, which opens in steps
  for (let step = 0; step < 2; step += 1) await page.getByRole('button', { name: 'More posters' }).click();
  await expect(page.getByRole('button', { name: 'The Whistle', exact: true })).toBeVisible();
});

test('Mini Grid names its prints, and says what is missing for delivery', async ({ page }) => {
  await page.goto('/wall/mini-grid');
  await page.getByRole('button', { name: /^Swap the bottom right print: Worthy, A6/ }).click();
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
