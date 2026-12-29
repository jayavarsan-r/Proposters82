// Makes the 1200 × 630 link previews for the demo prints and walls.
// Run it again after a demo design or ready wall changes: npm run share-pictures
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
const fonts = 'node_modules/@fontsource-variable/anek-tamil/files/anek-tamil';
const [latin, tamil] = await Promise.all(
  ['latin', 'tamil'].map((part) => inline(`${fonts}-${part}-standard-normal.woff2`, 'font/woff2')),
);
const art = (slug) => inline(`assets/demo-posters/${slug}.svg`, 'image/svg+xml');

const page = (title, line, prints) => `<!doctype html><style>
@font-face { font-family: Anek; src: url(${latin}); font-weight: 100 800; font-stretch: 75% 125%; }
@font-face { font-family: Anek; src: url(${tamil}); font-weight: 100 800; font-stretch: 75% 125%; unicode-range: U+0B80-0BFF; }
body { margin: 0; width: 1200px; height: 630px; background: #ffc2d4; color: #10142b; font: 600 32px/1.3 Anek; }
.text { position: absolute; left: 56px; top: 0; bottom: 0; width: 440px; display: grid; align-content: center; gap: 14px; }
h1 { margin: 0; font-size: 104px; line-height: .95; font-weight: 800; font-stretch: 75%; letter-spacing: -.015em; }
.brand { position: absolute; left: 56px; top: 44px; font-weight: 800; font-stretch: 125%; }
img { position: absolute; box-shadow: 0 2px 2px #10142b47, 0 10px 22px #10142b29; }
i { position: absolute; height: 26px; background: #1a3fe8; transform: rotate(-2deg); }
</style><div class="brand">Pro Posters</div><div class="text"><h1>${title}</h1><div>${line}</div></div>${prints
  .map(
    ({ src, x, y, width, height }) =>
      `<img src="${src}" style="left:${x}px;top:${y}px;width:${width}px;height:${height}px"><i style="left:${x + width * 0.34}px;top:${y - 13}px;width:${width * 0.32}px"></i>`,
  )
  .join('')}`;

const pictures = await Promise.all([
  ...demoProducts.map(async ({ slug, title, titleTamil }) => {
    const height = 530;
    const width = (height * 210) / 297;
    return [slug, page(title, titleTamil ?? 'Original design', [{ src: await art(slug), x: 700, y: 56, width, height }])];
  }),
  ...demoWalls.map(async ({ slug, name, rows, defaultGap, defaultDesigns }) => {
    const { size, prints } = layoutWall(rows, defaultGap);
    const scale = Math.min(620 / size.width, 500 / size.height);
    const left = 520 + (640 - size.width * scale) / 2;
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
    return [slug, page(name, `Ready wall, ${formatSizeCm(size)}`, placed)];
  }),
]);

await mkdir(`${root}assets/demo-share`, { recursive: true });
const browser = await chromium.launch();
const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
for (const [slug, html] of pictures) {
  await tab.setContent(html, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: `${root}assets/demo-share/${slug}.jpg`, type: 'jpeg', quality: 84 });
}
await browser.close();
console.log(`Made ${pictures.length} pictures in assets/demo-share`);
