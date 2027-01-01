import { readFileSync } from 'node:fs';
import { expect, test } from '../test';

test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: 'reduce' }));

test('the size tool says what fits, what it costs, and opens the same wall in the studio', async ({ page }) => {
  await page.goto('/');
  const tool = page.getByRole('region', { name: 'How big is it on your wall?' });
  const says = tool.locator('p[role=status]');
  await expect(says).toHaveText(/^3 A4 prints, 71 × 29\.7 cm\. Up to \d+ fit there\.$/);
  await tool.getByRole('radio', { name: /^A3/ }).check({ force: true });
  await expect(says).toContainText('2 A3 prints, 63.4 × 42 cm.');
  await tool.getByRole('radio', { name: 'Sofa' }).check({ force: true });
  await expect(tool.getByText('180 cm')).toBeVisible();
  await tool.getByRole('button', { name: 'One more' }).click();
  await expect(says).toContainText('3 A3 prints');
  await expect(tool.getByText('₹297', { exact: true })).toBeVisible();
  // A narrow place takes fewer, and says so
  await tool.getByRole('slider').fill('40');
  await expect(says).toContainText('More do not fit there.');
  await tool.getByRole('slider').fill('180');
  await expect(says).toContainText('3 A3 prints');
  await tool.getByRole('link', { name: 'Open this wall' }).click();
  await expect(page).toHaveURL(/^http:\/\/[^/]+\/wall\/empty\?/);
  await expect(page.getByText(/^97\.1 × 42 cm\. Fits/)).toBeVisible();
  await expect(page.getByText('₹297', { exact: true }).first()).toBeVisible();
});

test('the size tool says how many small prints an order needs', async ({ page }) => {
  await page.goto('/tools/poster-size');
  await page.getByRole('radio', { name: /^A6/ }).check({ force: true });
  const less = page.getByRole('button', { name: 'One less' });
  while (!(await page.getByText(/You can order from/).isVisible())) await less.click();
  await expect(page.locator('p[role=status]')).toContainText('You can order from 6.');
  await page.getByRole('radio', { name: /^Polaroid-style/ }).check({ force: true });
  await expect(page.getByRole('link', { name: 'Use your photos' })).toHaveAttribute('href', '/customize/prints');
});

test('the photo checker reads a photo here, sends nothing, and hands it to the editor only when asked', async ({ page }) => {
  await page.goto('/tools/photo-check', { waitUntil: 'networkidle' });
  const sent: string[] = [];
  page.on('request', (request) => request.method() !== 'GET' && sent.push(request.url()));
  const file = { name: 'dog.webp', mimeType: 'image/webp', buffer: readFileSync('assets/photos/dog.webp') };
  await page.locator('input[type=file]').setInputFiles({ name: 'note.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('no photo') });
  await expect(page.getByRole('alert')).toHaveText('note.jpg is not a JPEG, PNG or WebP photo.');
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByText('Your photo: 840 × 1120 pixels')).toBeVisible();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('status')).toContainText('A3: 67 dots per inch.');
  await expect(page.getByRole('button', { name: 'Print this photo' })).toHaveCount(0);
  await page.getByRole('radio', { name: /^A6/ }).check({ force: true });
  await expect(page.getByRole('status')).toContainText('Good from a normal distance.');
  await page.getByRole('button', { name: 'Print this photo' }).click();
  await expect(page).toHaveURL('/customize/poster');
  expect(sent).toEqual([]);
});

test('every kind of page tells search engines what it is', async ({ page, request }) => {
  const kinds: [string, RegExp][] = [
    ['/', /OnlineStore.*WebSite/], ['/product/cr7', /Product.*BreadcrumbList/], ['/collections/vijay', /CollectionPage.*BreadcrumbList/], ['/posters/virat-kohli', /CollectionPage.*BreadcrumbList/],
    ['/sets/sample-garage-wall', /Product.*BreadcrumbList/], ['/wall/pit-lane', /Product.*BreadcrumbList/], ['/guides/a3-a4-a6-poster-size', /Article.*BreadcrumbList/], ['/tools/poster-size', /WebApplication.*BreadcrumbList/],
  ];
  for (const [path, types] of kinds) {
    const html = await (await request.get(path)).text();
    const json = /<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s.exec(html)?.[1];
    const things = (JSON.parse(json!) as { '@graph': { '@type': string }[] })['@graph'];
    expect(things.map((thing) => thing['@type']).join(' '), path).toMatch(types);
    expect(html.match(/<h1/g), path).toHaveLength(1);
  }
  // The way back up that is in those facts is also on the page
  await page.goto('/product/cr7');
  await page.getByRole('navigation', { name: 'Where you are' }).getByRole('link', { name: 'Posters' }).click();
  await expect(page).toHaveURL('/shop');
});

test('all posters are linked by name on one page', async ({ page }) => {
  await page.goto('/posters');
  const links = await page.locator('main a[href^="/product/"]').evaluateAll((all) => all.map((one) => one.getAttribute('href')));
  expect(new Set(links).size).toBe(links.length);
  expect(links.length).toBeGreaterThan(290);
});
