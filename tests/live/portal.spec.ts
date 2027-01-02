import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '../test';
import { addPrints, fillForm, isWide, openPortal, orderButton, passRobotCheck, PHOTOS, saved, sql, STAND_IN, startClean } from './help';

test.beforeEach(async ({ page }) => {
  await startClean();
  await passRobotCheck(page);
});

const SECRET = 'only for the stand-in';
const files = async () => (await (await fetch(`${STAND_IN}/stand-in/files`)).json()) as string[];
/** Of this test only: the files of earlier ones are still in the stand-in. */
const photosOf = async (reference: string) =>
  (await sql<{ path: string }>('select a.path from public.assets a join public.orders o on o.id = a.order_id where o.reference = $1 order by a.path', [reference])).map(({ path }) => `customer-photos/${path}`);
const referenceOn = async (page: Page) => (await page.getByText(/^Reference/).locator('strong').textContent())!;
const stageOf = async (reference: string) => (await sql<{ stage: string }>('select stage from public.orders where reference = $1', [reference]))[0]!.stage;

async function orderPrints(page: Page, pickup = true) {
  await addPrints(page);
  await fillForm(page, { pickup });
  await page.getByRole('checkbox', { name: /permission to print/ }).check();
  await orderButton(page).click();
  await saved(page);
  return referenceOn(page);
}
async function checkScreen(page: Page, name: string) {
  await expect(page.getByRole('heading', { level: 1 }), name).toBeVisible();
  expect((await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html.slice(0, 120)}`), name).toEqual([]);
  for (const width of [360, 768, 1440, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(await isWide(page), `${name} at ${width} px`).toBe(0);
  }
  const small = await page.locator('main :is(a, button, input:not([type=checkbox], [type=radio], [type=file], [type=hidden]), select, textarea, summary)').evaluateAll((all) =>
    all.filter((one) => one.getClientRects().length > 0 && one.getBoundingClientRect().height < 43.5 && getComputedStyle(one).position !== 'absolute').map((one) => `${one.tagName} "${one.textContent?.trim().slice(0, 40)}" ${Math.round(one.getBoundingClientRect().height)} px`));
  expect(small, name).toEqual([]);
  const tiny = await page.locator('main *').evaluateAll((all) =>
    all.filter((one) => one instanceof HTMLElement && one.getClientRects().length > 0 && [...one.childNodes].some((node) => node.nodeType === 3 && node.textContent?.trim()) && parseFloat(getComputedStyle(one).fontSize) < 16 && !one.closest('[aria-hidden=true], svg')).map((one) => one.outerHTML.slice(0, 120)));
  expect(tiny, name).toEqual([]);
}

test('an order goes from the message to the customer', async ({ page }) => {
  test.setTimeout(90_000);
  const reference = await orderPrints(page);
  await openPortal(page);
  await page.goto(`/admin/orders/${reference}`);
  // The photos come through links that end after ten minutes
  const picture = page.locator('main img[src*="/object/sign/customer-photos/"]').first();
  await expect(picture).toBeVisible();
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'The message arrived' }).click();

  // Nothing is printed before it is paid
  await page.goto('/admin/print');
  await expect(page.getByText('Nothing waits for the printer.')).toBeVisible();
  await page.goto(`/admin/orders/${reference}`, { waitUntil: 'networkidle' });
  await expect(page.getByRole('button', { name: 'Start production' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Record a payment' }).click();
  await expect(page.getByLabel('You received')).toHaveValue('150');
  await page.getByRole('button', { name: 'Save the payment' }).dblclick();
  await expect(page.getByText('₹150 of ₹150 received')).toBeVisible();
  expect(await sql('select amount from public.payments')).toEqual([{ amount: 15000 }]);
  expect(await stageOf(reference)).toBe('confirmed');

  await page.getByRole('link', { name: 'Plan the print sheets' }).click();
  await expect(page.getByRole('heading', { name: '1 sheet' })).toContainText('₹25');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Save the PDF' }).click();
  const pdf = await readFile(await (await download).path());
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect(pdf.toString('latin1')).toContain('/MediaBox [0 0 936 1368]');
  await page.getByRole('button', { name: 'They are printed' }).click();
  await expect(page.getByText('All printed. The orders are in production now.')).toBeVisible();
  expect(await stageOf(reference)).toBe('in_production');

  await page.goto(`/admin/orders/${reference}`);
  await page.getByLabel('Packing costs you').fill('10');
  await page.locator('#sending').getByRole('button', { name: 'Save' }).click();
  for (const step of ['It is packed', 'It is ready for pickup', 'The customer has it']) await page.getByRole('button', { name: step }).click();
  await expect.poll(() => stageOf(reference)).toBe('delivered');
  await page.reload();
  for (const line of ['saved the order', 'recorded ₹150', 'printed it', 'moved it to “Delivered”']) await expect(page.getByText(line).first()).toBeAttached();

  // 150 came in, a sheet cost 25 and packing 10
  await page.goto('/admin/money');
  await expect(page.getByText('left after costs')).toContainText('₹115');
});

test('a new design is checked, published and told to the shop', async ({ page }) => {
  test.setTimeout(60_000);
  await openPortal(page, '/admin/designs');
  const name = `Night ${randomUUID().slice(0, 6)}`;
  await page.locator('header input[type=file]').setInputFiles([{ ...PHOTOS[0]!, name: `${name}.png`, mimeType: 'image/png', buffer: await readFile('tests/stand-in/design.png') }, { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('no picture') }]);
  await expect(page.getByText('Open each one to finish it.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/^broken\.png/)).toBeVisible();
  const [design] = await sql<{ slug: string; picture: string; status: string }>('select slug, picture, status from public.products where title = $1', [name]);
  expect(design!.status).toBe('draft');
  // Only three web copies went out, never the file itself
  expect((await files()).filter((file) => file.startsWith('design-pictures/')).length).toBeGreaterThanOrEqual(3);

  await page.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page.getByText('Too close to the cut').or(page.getByText(/within 4 mm of the edge|within 4 mm of/)).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await page.getByLabel('What the picture shows').fill('A white frame around a dark square');
  await page.getByLabel('Main collection').selectOption({ index: 1 });
  await page.getByLabel('Search words').fill('night, இரவு');
  await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await page.getByLabel('I looked at the cut line').check();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByRole('link', { name: 'See it in the shop' })).toBeVisible();

  await page.getByLabel('A6 price in rupees').fill('25');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByLabel('A6 price in rupees')).toHaveValue('25');

  // The pages of the shop are made by a build, and one button asks for it
  const builds = async () => ((await (await fetch(`${STAND_IN}/stand-in/build`)).json()) as { builds: number }).builds;
  const before = await builds();
  await page.getByRole('button', { name: 'Update the shop' }).click();
  await expect.poll(builds).toBe(before + 1);
  await expect(page.getByText('The shop is being updated.')).toBeVisible();

  await page.getByRole('button', { name: 'Take it out of the shop' }).click();
  await expect(page.getByRole('button', { name: 'Put it back in the shop' })).toBeVisible();
});

test('split posters and collections are priced and published', async ({ page }) => {
  test.setTimeout(150_000);
  const [id, picture, name] = [randomUUID(), `${randomUUID()}.webp`, `Harbour ${randomUUID().slice(0, 6)}`];
  await sql(`insert into public.bundles (id, kind, slug, sku, title, description, category, tier, configuration, width, height, a4, a6, pictures)
    values ($1::uuid, 'collection', $2, $2, $3, 'Boats at night', 'Travel', 'mini', 'Centre: 2 x A4 (1 x 2)', 76700, 50700, 4, 2, $4::jsonb)`,
    [id, id, name, JSON.stringify([{ picture, alt: name }, { picture, alt: `${name}, wall preview` }, { picture, alt: `${name}, how to place it` }])]);
  await openPortal(page, '/admin/sets');
  await checkScreen(page, 'the list of sets');
  await page.getByRole('button', { name: /^Wall collections/ }).click();
  await page.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  for (const text of ['Travel, wall collection, mini', '4 × A4', 'One centre picture on 2 A4 sheets', '2 A4 posters around it', '76.7 × 50.7 cm on the wall', 'No price yet', '0 of 6 are known']) await expect(page.getByText(text)).toBeVisible();
  // One picture at a time. The guide opens by its small copy, and from the text about placing it
  const guide = page.getByRole('img', { name: `${name}, how to place it` });
  const thumbs = page.getByRole('group', { name: 'Choose a picture' }).getByRole('button');
  await expect(thumbs).toHaveCount(3);
  await expect(guide).not.toBeInViewport();
  await page.getByRole('button', { name: 'Show the picture with the numbers' }).click();
  await expect(thumbs.last()).toHaveAttribute('aria-pressed', 'true');
  await thumbs.first().click();
  await expect(thumbs.first()).toHaveAttribute('aria-pressed', 'true');
  await checkScreen(page, 'one set');

  // A wrong name is put right here
  await page.getByLabel('Name', { exact: true }).fill(`${name} at dusk`);
  await page.getByRole('button', { name: 'Save name and words' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${name} at dusk`);
  await expect(page.getByRole('img', { name: `${name} at dusk, how to place it` })).toHaveCount(1);

  // No price, no shop
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Give it a price first.')).toBeVisible();
  await page.getByLabel('Price', { exact: true }).fill('329');
  await page.getByRole('button', { name: 'Save price' }).click();
  await expect(page.getByText('₹329').first()).toBeVisible();
  await page.goto('/admin/sets');
  await page.getByText('Prices by size').click();
  await page.getByRole('textbox', { name: 'Wall collection, Mini: 4 A4 and 2 A6 prints' }).fill('339');
  await page.getByRole('button', { name: 'Save the price of Wall collection, Mini: 4 A4 and 2 A6 prints' }).click();
  await expect.poll(async () => (await sql<{ price: number }>('select price from public.bundles where id = $1::uuid', [id]))[0]!.price).toBe(33900);
  await checkScreen(page, 'the prices of sets');
  await page.getByRole('button', { name: 'Publish the draft with a price' }).click();
  await expect.poll(async () => (await sql<{ status: string }>('select status from public.bundles where id = $1::uuid', [id]))[0]!.status).toBe('published');

  // The shop reads it again within a minute. A page that nobody opened yet is made now.
  await expect(async () => {
    await page.goto(`/sets/${id}`);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(`${name} at dusk`, { timeout: 500 });
  }).toPass({ timeout: 75_000 });
  await expect(page.getByRole('main').getByRole('button', { name: /^Add to bag ₹339/ })).toBeVisible();

  await page.goto(`/admin/sets/${id}`);
  await page.getByRole('button', { name: 'Take out of the shop' }).click();
  await expect(page.getByRole('button', { name: 'Back to draft' })).toBeVisible();
  await sql('delete from public.bundles where id = $1::uuid', [id]);
});

test('a long list of split posters shows 60, then the rest, and Back keeps its place', async ({ page }) => {
  await page.goto('/splits');
  const cards = page.getByRole('main').getByRole('article');
  const more = page.getByRole('button', { name: 'Show 7 more' });
  // Six of the walls, and 61 sets
  await expect(page.getByText('60 of 67 split posters')).toBeVisible();
  await expect(cards).toHaveCount(60);
  await more.click();
  await expect(cards).toHaveCount(67);
  await expect(page.getByRole('button', { name: /^Show \d+ more/ })).toHaveCount(0);

  const last = cards.last().getByRole('link', { name: /Sample Tide 160/ }).first();
  await last.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Sample Tide 160 - 2 Sheet Split Poster (A3)');
  await page.goBack();
  await expect(cards).toHaveCount(67);
  await expect(last).toBeInViewport();

  // One collection is looked through as a whole, and a new choice starts the list again
  const themes = page.getByRole('group', { name: 'Show one collection' });
  await themes.getByRole('button', { name: 'Travel' }).click();
  await expect(cards).toHaveCount(1);
  await themes.getByRole('button', { name: 'All' }).click();
  await expect(cards).toHaveCount(60);
  await expect(more).toBeVisible();
});

test('a set goes from the shop to the print plan', async ({ page }) => {
  test.setTimeout(60_000);
  const name = 'Sample Harbour - 4 Sheet Split Poster (A4)';
  await page.goto('/splits');
  await page.getByRole('article', { name: 'Sample Harbour' }).getByRole('button', { name: /^Add to bag/ }).click();
  await page.getByRole('article', { name: 'Sample Harbour' }).getByRole('link', { name: 'Go to bag' }).click();
  await expect(page.getByRole('link', { name })).toBeVisible();
  await fillForm(page, { pickup: true });
  await orderButton(page).click();
  await saved(page);
  const reference = await referenceOn(page);

  await openPortal(page, `/admin/orders/${reference}`);
  await expect(page.getByRole('heading', { name: `1 × ${name}` })).toBeVisible();
  await expect(page.getByText('4 A4 prints, 42 × 59.4 cm on the wall')).toBeVisible();
  const picture = page.locator('article img[src*="/design-pictures/"]').first();
  expect(await picture.evaluate((image: HTMLImageElement) => image.decode().then(() => image.naturalWidth))).toBeGreaterThan(0);
  await checkScreen(page, 'an order with a set');
  await sql(`update public.orders set payment = 'paid', stage = 'confirmed' where reference = $1`, [reference]);
  // Without its files the planner says so, and leaves no sheet out
  await page.goto('/admin/print');
  await expect(page.getByText(/4 (pieces|prints)/).first()).toBeVisible();
  await expect(page.getByText(/No print file is known/).first()).toBeVisible();
});

test('a wall is built, published twice, and refused while it is out of line', async ({ page }) => {
  test.setTimeout(60_000);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await openPortal(page, '/admin/walls/new');
  await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  const tray = page.locator('#wall-panel ul[aria-labelledby] button');
  for (const [at, count] of [[1, 1], [3, 2], [5, 3]] as const) {
    await page.getByRole('button', { name: 'Add poster' }).click();
    await tray.nth(at).click();
    await expect.poll(async () => (JSON.parse(await page.locator('input[name=wall]').inputValue()) as { defaultDesigns: string[] }).defaultDesigns.length).toBe(count);
  }
  const code = `T${randomUUID().slice(0, 6).toUpperCase()}`;
  await page.getByLabel('Name', { exact: true }).fill(`Wall ${code}`);
  await page.getByLabel('Code for Reels').fill('pitlane');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Another wall has this code.')).toBeVisible();
  await page.getByLabel('Code for Reels').fill(code);
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page).toHaveURL(/walls\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Version 1 is in the shop.')).toBeVisible();
  await page.getByRole('button', { name: 'Copy Reel link' }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://localhost:3100/wall/wall-${code.toLowerCase()}`);

  // A print moved with the keyboard is out of line
  const print = page.locator('[class*=stage] button[aria-label]').first();
  await print.focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByText('These posters were placed by hand.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Publish' })).toBeDisabled();
  await page.getByRole('button', { name: 'Tidy up' }).click();
  await page.getByRole('button', { name: 'Shuffle' }).click();
  await page.getByRole('button', { name: 'Publish' }).click();
  await expect(page.getByText('Version 2 is in the shop.')).toBeVisible();
  expect(await sql('select count(*)::int as versions from public.wall_versions v join public.walls w on w.id = v.wall_id where w.code = $1', [code])).toEqual([{ versions: 2 }]);
  await page.getByRole('button', { name: 'Take it out of the shop' }).click();
  await expect(page).toHaveURL('/admin/walls');
});

test('settings are saved together, and a wrong one is named', async ({ page }) => {
  await openPortal(page, '/admin/settings');
  await page.getByLabel('WhatsApp number').fill('12345');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByRole('alert')).toHaveText('WhatsApp number: 10 digits, or more with a country code.');
  await page.getByLabel('WhatsApp number').fill('98765 00000');
  await page.getByLabel('Sides').fill('4.5');
  await page.getByLabel('Privacy').fill('We keep little.');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  expect(await sql(`select whatsapp_number as whatsapp, rules -> 'stripBorders' ->> 'side' as side, rules -> 'poster' ->> 'a3' as a3, policies ->> 'privacy' as privacy from public.settings`))
    .toEqual([{ whatsapp: '919876500000', side: '450', a3: '9900', privacy: 'We keep little.' }]);
  await page.reload();
  await expect(page.getByLabel('Sides')).toHaveValue('4.5');
  await page.getByLabel('Sides').fill('3');
  await page.getByRole('button', { name: 'Save settings' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
});

test('the daily job is refused without its secret, and deletes photos in time', async ({ page, request }) => {
  const reference = await orderPrints(page);
  const photos = await photosOf(reference);
  expect(photos.length).toBe(3);
  expect(await files()).toEqual(expect.arrayContaining(photos));
  for (const said of ['', 'Bearer wrong', SECRET]) {
    const refused = await request.get('/api/daily', { headers: { Authorization: said } });
    expect(refused.status()).toBe(401);
    expect(await refused.json()).toEqual({ problem: 'Refused.' });
  }
  await sql(`update public.orders set created_at = now() - interval '6 days'`);
  const run = async () => (await request.get('/api/daily', { headers: { Authorization: `Bearer ${SECRET}` } })).json();
  expect(await run()).toMatchObject({ photosDeleted: 0, problems: [], backup: expect.stringMatching(/^pro-posters-/) });
  await sql(`update public.orders set created_at = now() - interval '8 days'`);
  expect(await run()).toMatchObject({ photosDeleted: 3, problems: [], backup: null });
  expect(await run()).toMatchObject({ photosDeleted: 0, problems: [], backup: null });
  expect((await files()).filter((name) => photos.includes(name))).toEqual([]);

  await openPortal(page, `/admin/orders/${reference}`);
  await expect(page.getByText('deleted 3 photos, as promised')).toBeAttached();
  await page.goto('/admin/more');
  await expect(page.getByText(/^Last run on/)).toContainText('no photo was due');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download backup' }).click();
  const backup = JSON.parse(await readFile(await (await download).path(), 'utf8')) as { shop: string; tables: { orders: { reference: string }[] } };
  expect(backup).toMatchObject({ shop: 'Pro Posters', tables: { orders: [{ reference }] } });
});

test('a visitor opens no order, photo or backup', async ({ page, browser }) => {
  const reference = await orderPrints(page);
  const [photo] = await photosOf(reference);
  const visitor = await browser.newContext();
  for (const path of [`/admin/orders/${reference}`, '/admin/money', '/admin/more', '/admin/settings', '/admin/designs']) {
    const answer = await visitor.request.get(`http://localhost:3100${path}`);
    expect(answer.url(), path).toBe('http://localhost:3100/admin/sign-in');
    // The data behind the page is behind the same door
    expect(await (await visitor.request.get(`http://localhost:3100${path}.data`)).text(), path).not.toContain('Kavya');
  }
  for (const [path, body] of [['/admin/photos', { do: 'expect', place: randomUUID(), bytes: 1, width: 1, height: 1 }], ['/admin/designs/add', { do: 'start', type: 'webp' }]] as const) {
    const answer = await visitor.request.post(`http://localhost:3100${path}`, { data: body, maxRedirects: 0 });
    expect(answer.status(), path).toBe(302);
  }
  const key = { apikey: 'sb_publishable_stand_in' };
  for (const path of [`/object/public/${photo}`, `/object/authenticated/${photo}`, `/object/sign/${photo}`]) {
    for (const headers of [{}, key]) expect((await visitor.request.get(`${STAND_IN}/storage/v1${path}`, { headers })).ok(), path).toBe(false);
  }
  await visitor.close();
});

test('the portal is easy to read and to tap on every screen', async ({ page }) => {
  test.setTimeout(120_000);
  const reference = await orderPrints(page);
  await sql(`update public.orders set payment = 'paid', stage = 'confirmed' where reference = $1`, [reference]);
  await openPortal(page);
  const [{ id: design }, { id: wall }] = [(await sql<{ id: string }>(`select id from public.products where slug = 'smoke'`))[0]!, (await sql<{ id: string }>(`select id from public.walls where slug = 'pit-lane'`))[0]!];
  for (const path of ['', '/orders', `/orders/${reference}`, '/print', '/files', '/designs', `/designs/${design}`, '/walls', `/walls/${wall}`, '/walls/new', '/money', '/settings', '/more']) {
    await page.goto(`/admin${path}`);
    await checkScreen(page, `/admin${path}`);
  }
});
