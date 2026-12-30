import { readFileSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { fillBag, savedWall } from './bag';

const sample = (name: string) => ({
  name: `${name}.webp`,
  mimeType: 'image/webp',
  buffer: readFileSync(`assets/photos/${name}.webp`),
});
const THREE = [sample('graduation'), sample('dog'), sample('sunset')];
const heic = { name: 'IMG_1.HEIC', mimeType: 'image/heic', buffer: Buffer.from('\0\0\0\x18ftypheic\0\0\0\0', 'latin1') };
const text = { name: 'note.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('not a photo at all') };

type TestFile = ReturnType<typeof sample>;
const pick = (page: Page, files: TestFile | TestFile[]) =>
  page.locator('input[type=file]').first().setInputFiles(files);

/** The part of the photo a print shows, as it is drawn. */
const cropOf = (page: Page, selector: string) => page.locator(`${selector} svg svg`).first().getAttribute('viewBox');

/** A phone photo: stored on its side, with a note to turn it, and made in one place only. */
async function sidewaysJpeg(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 400, height: 300 });
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = '#c00';
    pen.fillRect(0, 0, 400, 300);
    pen.fillStyle = '#00c';
    pen.fillRect(0, 0, 200, 300);
    return canvas.toDataURL('image/jpeg').split(',')[1]!;
  });
  const jpeg = Buffer.from(base64, 'base64');
  // Exif with one entry: orientation 6, "turn it a quarter to the right"
  const exif = Buffer.from('457869660000' + '4d4d002a00000008' + '0001' + '0112000300000001' + '00060000' + '00000000', 'hex');
  const head = Buffer.from([0xff, 0xe1, 0, exif.length + 2]);
  return { name: 'turned.jpg', mimeType: 'image/jpeg', buffer: Buffer.concat([jpeg.subarray(0, 2), head, exif, jpeg.subarray(2)]) };
}

async function orderNow(page: Page) {
  await page.getByLabel('First name').fill('Kavya');
  await page.getByLabel('House number, street and area').fill('12 Sample Street, George Town');
  await page.getByLabel('Town or city').fill('Chennai');
  await page.getByLabel('PIN code').fill('600001');
  await page.getByRole('button', { name: 'Order on WhatsApp' }).click();
}

test('many photos become prints with captions and copies', async ({ page }) => {
  await page.goto('/customize/prints');
  await expect(page.getByText('Choose photos')).toBeVisible();
  await pick(page, [...THREE, heic, text]);
  await expect(page.getByRole('heading', { name: 'Print 1 of 3' })).toBeVisible();
  await expect(page.getByText('IMG_1.HEIC is an iPhone HEIC photo')).toBeVisible();
  await expect(page.getByText('note.jpg is not a JPEG, PNG or WebP photo.')).toBeVisible();

  await page.getByRole('button', { name: 'Print 2, 1 copy' }).click();
  await page.getByLabel('Caption in the white border').fill('Bruno');
  await page.getByRole('slider', { name: 'Zoom' }).fill('150');
  await page.getByRole('button', { name: 'Photo 2. Arrow keys' }).press('ArrowLeft');
  const crop = await cropOf(page, '[data-away="0"]');
  await page.getByRole('button', { name: 'Add copies to make 10' }).click();

  // The phone closes the page: nothing is lost
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Print 1 of 3' })).toBeVisible();
  await page.getByRole('button', { name: 'Print 2, 3 copies' }).click();
  await expect(page.getByLabel('Caption in the white border')).toHaveValue('Bruno');
  expect(await cropOf(page, '[data-away="0"]')).toBe(crop);

  await page.getByRole('button', { name: 'Add 10 prints to bag' }).click();
  await expect(page.getByText('10 prints from 3 photos')).toBeVisible();
  await expect(page.getByRole('listitem').getByText('₹150')).toBeVisible();
  // The bag shows the same part of the photo as the editor
  expect(await cropOf(page, '[data-card="1"]')).toBe(crop);

  await page.getByRole('link', { name: 'Edit Polaroid-style prints' }).click();
  await page.getByRole('button', { name: 'Print 1, 4 copies' }).click();
  await page.getByRole('button', { name: 'One more' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('11 prints from 3 photos')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Polaroid-style prints' })).toHaveCount(1);
});

test('photos stay out of local storage, stand upright and lose their notes', async ({ page }) => {
  await page.goto('/customize/prints');
  await expect(page.getByText('Choose photos')).toBeVisible();
  await pick(page, await sidewaysJpeg(page));
  await expect(page.getByRole('heading', { name: 'Print 1 of 1' })).toBeVisible();
  const kept = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve) => {
      const open = indexedDB.open('pp-photos');
      open.onsuccess = () => resolve(open.result);
    });
    const [photo] = await new Promise<{ width: number; height: number; full: Blob }[]>((resolve) => {
      const all = database.transaction('photos').objectStore('photos').getAll();
      all.onsuccess = () => resolve(all.result);
    });
    const image = await createImageBitmap(photo!.full);
    const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
    const pen = canvas.getContext('2d')!;
    pen.drawImage(image, 0, 0);
    const start = new TextDecoder('latin1').decode(await photo!.full.slice(0, 200).arrayBuffer());
    return {
      size: [photo!.width, photo!.height, image.width, image.height],
      top: [...pen.getImageData(150, 20, 1, 1).data.slice(0, 3)],
      exif: start.includes('Exif'),
      local: JSON.stringify(localStorage),
    };
  });
  // The left half was blue. Turned to the right, that is the top
  expect(kept.size).toEqual([300, 400, 300, 400]);
  expect(kept.top[2]).toBeGreaterThan(150);
  expect(kept.top[0]).toBeLessThan(60);
  expect(kept.exif).toBe(false);
  expect(kept.local).not.toMatch(/data:|blob:/);
});

test('a photo follows the mouse and never leaves paper bare', async ({ page }) => {
  await page.goto('/customize/prints');
  await expect(page.getByText('Choose photos')).toBeVisible();
  await pick(page, THREE);
  await page.getByRole('slider', { name: 'Zoom' }).fill('200');
  const [x, y, width] = (await cropOf(page, '[data-away="0"]'))!.split(' ').map(Number);
  const box = (await page.getByRole('button', { name: 'Photo 1. Arrow keys' }).boundingBox())!;
  const drag = async (dx: number, dy: number) => {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 4 });
    await page.mouse.up();
  };
  await drag(box.width / 4, 0);
  const moved = (await cropOf(page, '[data-away="0"]'))!.split(' ').map(Number);
  // A quarter of the paper to the right shows a quarter more of the left
  expect(moved[0]).toBeCloseTo(x! - width! / 4, -1);
  expect(moved[1]).toBeCloseTo(y!, -1);
  await drag(box.width, box.height);
  const corner = (await cropOf(page, '[data-away="0"]'))!.split(' ').map(Number);
  expect(corner[0]).toBeGreaterThanOrEqual(0);
  expect(corner[0]).toBeLessThan(1);
  expect(corner[1]).toBeGreaterThanOrEqual(0);
});

test('a strip needs four photos, in the order you want', async ({ page }) => {
  await page.goto('/customize/strip');
  await expect(page.getByText('Choose 4 photos')).toBeVisible();
  await pick(page, THREE);
  await page.getByRole('button', { name: 'Add 3 strips to bag' }).click();
  await expect(page.getByText('Space 4 is empty.')).toBeVisible();
  await page.getByRole('button', { name: 'Put in space 4: photo 1, in use' }).click();

  const order = () => page.evaluate(() => JSON.parse(localStorage.getItem('pp-unfinished')!).state.strip.shots.map((shot: { photo: string }) => shot.photo) as string[]);
  const [a, b, c, again] = await order();
  expect(again).toBe(a);
  await page.getByRole('button', { name: 'Move down: Photo 1' }).click();
  await expect.poll(order).toEqual([b, a, c, a]);
  await page.getByRole('button', { name: 'Move up: Photo 3' }).click();
  await expect.poll(order).toEqual([b, c, a, a]);

  const grips = page.locator('ol li > span');
  await grips.first().scrollIntoViewIfNeeded();
  const from = (await grips.nth(0).boundingBox())!;
  const to = (await grips.nth(2).boundingBox())!;
  await page.mouse.move(from.x + 20, from.y + 20);
  await page.mouse.down();
  await page.mouse.move(to.x + 20, to.y + 30, { steps: 8 });
  await page.mouse.up();
  await expect.poll(order).toEqual([c, a, b, a]);

  await page.getByLabel('Caption at the bottom').fill('Batch of 2026');
  await page.getByRole('button', { name: 'Add 3 strips to bag' }).click();
  await expect(page.getByText('3 strips, 4 photos each')).toBeVisible();
  await expect(page.getByRole('listitem').getByText('₹99')).toBeVisible();
});

test('a small photo is not printed large without asking', async ({ page }) => {
  await page.goto('/customize/poster');
  await expect(page.getByText('Choose a photo')).toBeVisible();
  await pick(page, sample('dog'));
  // 840 pixels are 101 an inch on A4, and 200 on A6
  await expect(page.getByText('This will look soft.')).toBeVisible();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByText('Read the note about the sharpness first.')).toBeVisible();
  await page.getByRole('button', { name: 'Make it A6' }).click();
  await expect(page.getByText('This will look soft.')).toHaveCount(0);
  await page.getByRole('radio', { name: 'A3' }).check({ force: true });
  await page.getByRole('button', { name: 'Print anyway' }).click();
  await page.getByRole('radio', { name: 'Whole photo' }).check({ force: true });
  await page.getByRole('button', { name: 'Print anyway' }).click();
  await page.getByRole('button', { name: 'On a wall' }).click();
  await expect(page.locator('[data-print="own"]')).toBeVisible();
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('heading', { name: 'Your photo, A3' })).toBeVisible();
  await expect(page.getByText('A little soft up close in this size.')).toBeVisible();

  await page.getByRole('link', { name: 'Edit Your photo, A3' }).click();
  await expect(page.getByRole('radio', { name: 'Whole photo' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Save changes' })).toBeVisible();
});

test('four photos next to a wall, up to the message', async ({ page }) => {
  await fillBag(page);
  await page.goto('/cart');
  await page.getByRole('link', { name: /Add 4 of your photos for ₹49/ }).click();
  await expect(page.getByText('Choose 4 photos')).toBeVisible();
  await pick(page, THREE);
  await page.getByRole('button', { name: 'Add 4 prints to bag' }).click();
  await expect(page.getByText('Pick 1 more photo.')).toBeVisible();
  await page.getByRole('button', { name: 'Print photo 2, in use' }).click();
  await page.getByRole('button', { name: 'Add 4 prints to bag' }).click();
  await expect(page.getByRole('link', { name: /Add 4 of your photos/ })).toHaveCount(0);

  await orderNow(page);
  const rights = page.getByRole('checkbox', { name: /These photos are mine/ });
  await expect(rights).toBeFocused();
  await expect(page.getByText('Tick this first.')).toBeVisible();
  await expect(page.getByText('We delete them 14 days after delivery')).toBeVisible();
  await rights.check();
  await page.getByRole('button', { name: 'Order on WhatsApp' }).click();
  await expect(page.getByText(/I'd like Pit Lane and 4 photo prints, reference PP-\w{6}\. ₹347 with delivery/)).toBeVisible();
});

test('a design request asks for a quote and never says ₹0', async ({ page }) => {
  await page.goto('/customize/design');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByText('Tell us a little more first')).toBeVisible();
  await page.getByRole('radio', { name: 'A whole wall' }).check({ force: true });
  await page.getByLabel('Words on it').fill('Appa at 60');
  await page.getByRole('button', { name: 'Add to bag' }).click();
  await expect(page.getByRole('heading', { name: 'A design made for you' })).toBeVisible();
  await expect(page.getByText('Quote needed').first()).toBeVisible();
  await expect(page.getByText('₹0')).toHaveCount(0);
  // No photo, so nothing to give permission for
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  await orderNow(page);
  await expect(page.getByText(/I'd like a custom design, reference PP-\w{6}\. I need a quote for the design\./)).toBeVisible();
});

test('an own photo hangs on a wall, and stays out of the link', async ({ page, browser }) => {
  await page.goto('/wall/pit-lane');
  await page.getByRole('button', { name: 'Use my photo' }).click();
  const dialog = page.getByRole('dialog', { name: 'Use my photo' });
  await expect(dialog.getByRole('button', { name: 'Hang it on the wall' })).toBeDisabled();
  await pick(page, sample('rooftop'));
  await dialog.getByRole('button', { name: 'Print anyway' }).click();
  await dialog.getByRole('button', { name: 'Hang it on the wall' }).click();
  await expect(dialog).toHaveCount(0);
  const hung = page.locator('button[data-print^="photo-"]');
  await expect(hung).toHaveCount(1);
  await expect(page).toHaveURL(/prints=[\w-]+\.photo-[a-z0-9]+\./);
  expect(page.url()).not.toMatch(/blob|data:/);

  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(hung).toHaveCount(0);
  await page.getByRole('button', { name: 'Redo' }).click();
  await page.reload();
  await expect(hung.locator('img')).toHaveAttribute('src', /^blob:/);

  const elsewhere = await browser.newContext();
  const other = await elsewhere.newPage();
  await other.goto(page.url());
  await expect(other.getByText('Photos stay on their phone, so you see an empty place.')).toBeVisible();
  await expect(other.locator('button[data-print^="photo-"] img')).toHaveAttribute('src', /^data:image\/svg/);
  await elsewhere.close();

  await page.getByRole('button', { name: 'Add wall to bag' }).click();
  await expect(page.getByText('Your photo, A3')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /These photos are mine/ })).toBeVisible();
});

test('a wall grows around an own photo', async ({ page }) => {
  await page.goto('/customize/poster');
  await expect(page.getByText('Choose a photo')).toBeVisible();
  await pick(page, sample('path'));
  await page.getByRole('radio', { name: 'A6' }).check({ force: true });
  await page.getByRole('button', { name: 'Build a wall around it' }).click();
  // It cuts the poster out of the photo first, which takes a busy computer a while
  await expect(page).toHaveURL(/\/wall\/empty\?free=a6_/, { timeout: 15_000 });
  await expect(page.locator('button[data-print^="photo-"]')).toHaveCount(1);
});

test('the bag says when a photo is gone from this phone', async ({ page }) => {
  await page.goto('/customize/strip');
  await expect(page.getByText('Choose 4 photos')).toBeVisible();
  await pick(page, [...THREE, sample('shore')]);
  await page.getByRole('button', { name: 'Add 3 strips to bag' }).click();
  await expect(page).toHaveURL(/\/cart\/?$/);
  await page.goto('/customize');
  await page.getByRole('button', { name: 'Take off photo 1' }).click();
  await expect(page.getByRole('button', { name: /Take off photo/ })).toHaveCount(3);
  await page.goto('/cart');
  await expect(page.getByText('A photo is not on this phone any more.')).toBeVisible();
  await orderNow(page);
  await expect(page).toHaveURL(/\/cart\/?$/);
  await page.getByRole('link', { name: 'Edit Photo strip' }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Space 1 is empty.')).toBeVisible();
});

test('works in a browser that keeps nothing, and says so', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: { open: () => { throw new Error('no'); } } });
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (iPhone) Instagram 300.0' });
  });
  await page.goto('/customize/prints');
  await expect(page.getByText('Choose photos')).toBeVisible();
  await pick(page, THREE);
  await expect(page.getByRole('heading', { name: 'Print 1 of 3' })).toBeVisible();
  await expect(page.getByText(/This browser does not keep photos.*Open in browser/)).toBeVisible();
});

test('there is no calendar until it has a price', async ({ page }) => {
  expect((await page.goto('/customize/calendar'))?.status()).toBe(404);
  await page.goto('/customize');
  await expect(page.getByText('Photo calendar')).toHaveCount(0);
});

for (const width of [360, 390, 768, 1440]) {
  test(`editors with photos fit and pass the checks at ${width} px`, async ({ page }) => {
    test.slow();
    await page.setViewportSize({ width, height: 844 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await fillBag(page, [savedWall]);
    await page.goto('/customize/prints');
    await expect(page.getByText('Choose photos')).toBeVisible();
    await pick(page, [...THREE, sample('path'), sample('shore'), heic]);
    const check = async (name: string) => {
      const button = page.locator('.button', { hasText: name });
      await expect(button).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth), name).toBe(width);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [id, nodes.map(({ html }) => html)]), name).toEqual([]);
    };
    await check('Add 5 prints');
    await page.goto('/customize/strip');
    for (const photo of [1, 2, 3, 4]) await page.getByRole('button', { name: new RegExp(`photo ${photo}$`) }).click();
    await check('Add 3 strips');
    await page.goto('/customize/poster');
    await page.getByRole('button', { name: 'Print photo 3' }).click();
    await check('Add to bag');
    await page.goto('/customize/design');
    await page.getByRole('button', { name: 'Use photo 1' }).click();
    await check('Add to bag');
    await page.goto('/wall/pit-lane');
    await page.getByRole('button', { name: 'Use my photo' }).click();
    await page.getByRole('button', { name: 'Hang photo 1' }).click();
    await check('Hang it on the wall');
  });
}
