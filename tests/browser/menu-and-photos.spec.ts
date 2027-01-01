import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { fillBag, savedPosters } from './bag';

const postersButton = (page: Page) => page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Posters' });
const postersMenu = (page: Page) => page.locator('#posters-menu');
const accessibilityProblems = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)]);

test('the posters menu opens under the mouse, closes when it leaves, and leads to a collection', async ({ page }) => {
  await page.goto('/');
  await expect(postersMenu(page)).toBeHidden();
  await postersButton(page).hover();
  await expect(postersMenu(page)).toBeVisible();
  // The click of someone who does not wait for it does not close it again
  await postersButton(page).click();
  await expect(postersMenu(page)).toBeVisible();
  await page.mouse.move(700, 850);
  await expect(postersMenu(page)).toBeHidden();

  await postersButton(page).hover();
  await postersMenu(page).getByRole('link', { name: 'Avengers' }).click();
  await expect(page).toHaveURL('/collections/avengers');
  await page.mouse.move(700, 850);
  await expect(postersMenu(page)).toBeHidden();
});

test('the posters menu works with the keyboard', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/collections/quotes');
  await postersButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(postersButton(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(postersMenu(page)).toBeVisible();
  expect(await accessibilityProblems(page)).toEqual([]);

  await page.keyboard.press('Escape');
  await expect(postersMenu(page)).toBeHidden();
  await expect(postersButton(page)).toBeFocused();

  await page.keyboard.press('Enter');
  await postersMenu(page).getByRole('link', { name: /^A4/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/shop?size=a4');
  await expect(postersMenu(page)).toBeHidden();
});

test('packs, split posters and wall collections are one place in the menu, and one tap apart', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const button = page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Packs & sets' });
  const menu = page.locator('#sets-menu');
  await postersButton(page).hover();
  await expect(postersMenu(page)).toBeVisible();
  await button.hover();
  await expect(menu).toBeVisible();
  await expect(postersMenu(page)).toBeHidden();
  await expect(menu.getByRole('link')).toHaveCount(3);
  expect(await accessibilityProblems(page)).toEqual([]);
  await menu.getByRole('link', { name: /^Split posters/ }).click();
  await expect(page).toHaveURL('/splits');
  await expect(menu).toBeHidden();
  const tabs = page.getByRole('navigation', { name: 'Packs and sets' });
  await expect(tabs.getByRole('link', { name: /^Split posters/ })).toHaveAttribute('aria-current', 'page');
  await tabs.getByRole('link', { name: /^Wall collections/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Wall collections');
});

test('says who runs the shop, and leads to its Instagram from every page', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Two brothers. One idea. Endless walls.');
  await expect(page.getByRole('main').getByRole('link', { name: '@proposters82 on Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/proposters82/');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/proposters82/');
});

test('a laptop has the search in the bar, on every page', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/about');
  const field = page.getByRole('banner').getByRole('searchbox');
  await field.fill('one piece');
  await field.press('Enter');
  await expect(page).toHaveURL('/shop?q=one+piece');
  await expect(page.getByRole('status').filter({ hasText: 'for “one piece”' })).toBeVisible();
  await expect(field).toHaveValue('');
});

for (const width of [768, 1024]) {
  test(`everything in the bar fits at ${width} px, and so does the menu`, async ({ page }) => {
    await page.setViewportSize({ width, height: 768 });
    await fillBag(page, [{ ...savedPosters[2], quantity: 12 }]);
    await page.goto('/shop');
    const bar = (await page.getByRole('banner').locator('> div').first().boundingBox())!;
    const bag = (await page.getByRole('banner').getByRole('link', { name: 'Bag 12' }).boundingBox())!;
    expect(bag.x + bag.width).toBeLessThan(bar.x + bar.width);
    await postersButton(page).click();
    await expect(postersMenu(page)).toBeVisible();
    const menu = (await postersMenu(page).boundingBox())!;
    expect(menu.y + menu.height).toBeLessThanOrEqual(768);
  });
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('one button opens the whole menu', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fillBag(page, [{ ...savedPosters[2], quantity: 12 }]);
    await page.goto('/');
    const button = page.getByRole('button', { name: 'Menu', exact: true });
    const bar = (await page.getByRole('banner').locator('> div').first().boundingBox())!;
    const place = (await button.boundingBox())!;
    expect(place.x + place.width).toBeLessThan(bar.x + bar.width);
    expect(place.width).toBeGreaterThanOrEqual(44);

    const menu = page.getByRole('dialog', { name: 'Menu' });
    await button.click();
    await expect(menu).toBeVisible();
    expect(await accessibilityProblems(page)).toEqual([]);
    expect(await menu.evaluate((element) => element.scrollWidth)).toBe(360);
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await menu.getByRole('link', { name: 'Combo packs' }).click();
    await expect(page).toHaveURL('/packs');
    await expect(menu).toBeHidden();

    await button.click();
    await menu.getByRole('searchbox').fill('messi');
    await menu.getByRole('searchbox').press('Enter');
    await expect(page).toHaveURL('/shop?q=messi');
    await expect(menu).toBeHidden();
    await expect(page.getByRole('status').filter({ hasText: '2 posters for “messi”' })).toBeVisible();
  });

  test('the choice of prints, the phone and the paper are on one screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Get your photos off your phone' });
    await section.evaluate((element) => element.scrollIntoView({ block: 'start' }));
    await expect(section.getByRole('radio', { name: /Poster/ })).toBeInViewport({ ratio: 1 });
    await expect(section.getByRole('group', { name: 'Photos to print' })).toBeInViewport({ ratio: 1 });
  });
});

test('a photo becomes the print that was picked, at true size', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const section = page.getByRole('region', { name: 'Get your photos off your phone' });
  const photo = section.getByRole('button', { name: 'A happy dog on the stairs' });
  await photo.click();
  await expect(photo).toHaveAttribute('aria-pressed', 'true');
  await expect(section.locator('[data-place="card-0"] image').first()).toHaveAttribute('href', /dog/);

  /** How wide it is next to the phone, which is 72 mm. */
  const width = async (place: string) =>
    section.locator(`[data-place="${place}"]`).evaluate((element) => {
      const phone = element.closest('[data-kind]')!.querySelector<HTMLElement>('[role=group]')!.parentElement!;
      return ((element as HTMLElement).offsetWidth / phone.offsetWidth) * 72;
    });
  expect(await width('card-0')).toBeCloseTo(54.6, -0.5);
  await section.getByRole('radio', { name: /Photo strip/ }).check();
  expect(await width('strip-0')).toBeCloseTo(42.2, -0.5);
  await section.getByRole('radio', { name: /Poster/ }).check();
  // Posters hang on a wall, the open photo among them and one size up
  const posters = section.locator('[data-print]');
  await expect(posters).toHaveCount(6);
  await expect(posters.nth(2).locator('img')).toHaveAttribute('src', /dog/);
  const [small, large] = [(await posters.nth(0).boundingBox())!, (await posters.nth(2).boundingBox())!];
  expect(large.width / small.width).toBeCloseTo(297 / 210, 1);
});

test('the photos section shows how it works until someone touches it', async ({ page }) => {
  await page.clock.install();
  await page.goto('/');
  const section = page.getByRole('region', { name: 'Get your photos off your phone' });
  await section.scrollIntoViewIfNeeded();
  await section.evaluate((element) => element.scrollIntoView({ block: 'center' }));
  await expect(async () => {
    await page.clock.runFor(2300);
    await expect(section.getByRole('radio', { name: /Photo strip/ })).toBeChecked({ timeout: 100 });
  }).toPass();
  await section.getByRole('radio', { name: /Polaroid-style/ }).check();
  await page.clock.runFor(12_000);
  await expect(section.getByRole('radio', { name: /Polaroid-style/ })).toBeChecked();
});
