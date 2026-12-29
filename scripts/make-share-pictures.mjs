// Makes the 1200 × 630 link previews for the ready walls. A print uses its own picture.
// Run it again after a ready wall changes: npm run share-pictures
import { mkdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const vite = await createServer({
  root,
  configFile: false,
  appType: 'custom',
  logLevel: 'error',
  server: { middlewareMode: true, ws: false },
  resolve: { alias: { '~': `${root}app` } },
});
const { demoProducts } = await vite.ssrLoadModule('/app/data/demo/catalogue.ts');
const { demoWalls } = await vite.ssrLoadModule('/app/data/demo/shop.ts');
const { layoutWall } = await vite.ssrLoadModule('/app/domain/walls.ts');
const { formatSizeCm } = await vite.ssrLoadModule('/app/domain/units.ts');
await vite.close();

const inline = async (path, type) =>
  `data:${type};base64,${(await readFile(`${root}${path}`)).toString('base64')}`;
const font = await inline(
  'node_modules/@fontsource-variable/instrument-sans/files/instrument-sans-latin-wght-normal.woff2',
  'font/woff2',
);
const art = (slug) =>
  inline(demoProducts.find((product) => product.slug === slug).image.split('?')[0].slice(1), 'image/jpeg');

const page = (title, line, prints) => `<!doctype html><style>
@font-face { font-family: Instrument; src: url(${font}); font-weight: 400 700; }
body { margin: 0; width: 1200px; height: 630px; background: #f3f3f1; color: #111; font: 400 30px/1.3 Instrument; }
.text { position: absolute; left: 56px; bottom: 52px; width: 400px; }
h1 { margin: 0 0 14px; font-size: 76px; line-height: 1; font-weight: 500; letter-spacing: -.04em; }
.brand { position: absolute; left: 56px; top: 48px; font-weight: 600; letter-spacing: -.02em; }
img { position: absolute; box-shadow: 0 1px 2px #0003, 0 14px 30px #0002; }
</style><div class="brand">Pro Posters</div><div class="text"><h1>${title}</h1>${line}</div>${prints
  .map(({ src, x, y, width, height }) => `<img src="${src}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px">`)
  .join('')}`;

const folder = `${root}assets/wall-previews`;
await mkdir(folder, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const { slug, name, rows, defaultGap, defaultDesigns } of demoWalls) {
  const { size, prints } = layoutWall(rows, defaultGap);
  const scale = Math.min(640 / size.width, 500 / size.height);
  const left = 500 + (660 - size.width * scale) / 2;
  const top = (630 - size.height * scale) / 2;
  const placed = await Promise.all(
    prints.map(async (print, slot) => ({
      src: await art(defaultDesigns[slot]),
      x: left + print.x * scale,
      y: top + print.y * scale,
      width: print.width * scale,
      height: print.height * scale,
    })),
  );
  await tab.setContent(page(name, formatSizeCm(size), placed), { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `${folder}/${slug}.jpg`, type: 'jpeg', quality: 84 });
}
await browser.close();
console.log(`Made ${demoWalls.length} pictures in assets/wall-previews`);
