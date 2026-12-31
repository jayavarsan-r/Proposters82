import { describe, expect, it } from 'vitest';
import type { FreePrint } from '~/domain/arrange';
import { checkEdges, describeEdges, EDGE_PIXELS_PER_MM } from '~/domain/edges';
import { rupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { FINISHED, stripFrames } from '~/domain/sizes';
import { readRows, tidyWalls } from '~/domain/tidy';
import { slotSizes, type WallTemplate } from '~/domain/walls';
import { demoShopData } from '~/data/demo';
import { wallOfLink } from '~/lib/wall-link';
import { knowsSecret } from '~/owner/daily.server';
import { missingParts, titleFrom, wordsFrom } from '~/owner/designs';
import { changedParts, phoneNumber, settingsFields } from '~/owner/settings';

const walls = await demoShopData.walls();
const rules = await demoShopData.rules();

describe('the check of the cut', () => {
  const paper = FINISHED.a6;
  const [width, height] = [paper.width, paper.height].map((side) => Math.round((side / 100) * EDGE_PIXELS_PER_MM)) as [number, number];
  /** A picture from a rule that gives each pixel its grey. */
  const picture = (grey: (x: number, y: number) => number) => {
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) data.set([grey(x, y), grey(x, y), grey(x, y), 255], (y * width + x) * 4);
    return { width, height, data };
  };
  const mm = (length: number) => length * EDGE_PIXELS_PER_MM;

  it('finds a white frame that is too thin, on every side', () => {
    const framed = picture((x, y) => (Math.min(x, y, width - 1 - x, height - 1 - y) < mm(2) ? 255 : 30));
    const found = checkEdges(framed, paper);
    expect(found.map(({ side }) => side).sort()).toEqual(['bottom', 'left', 'right', 'top']);
    expect(new Set(found.map(({ what }) => what))).toEqual(new Set(['border']));
    expect(describeEdges(found).length).toBeGreaterThan(0);
  });

  it('finds text near one edge only', () => {
    // Thin dark strokes on white, 2 mm from the top
    const text = picture((x, y) => (y > mm(2) && y < mm(8) && x > mm(30) && x < mm(60) && x % 6 < 3 ? 10 : 245));
    expect(checkEdges(text, paper)).toEqual([{ side: 'top', what: 'detail' }]);
  });

  it('says nothing about a wide frame, plain paper or a photo that runs off', () => {
    expect(checkEdges(picture((x, y) => (Math.min(x, y, width - 1 - x, height - 1 - y) < mm(6) ? 255 : 30)), paper)).toEqual([]);
    expect(checkEdges(picture(() => 200), paper)).toEqual([]);
    expect(checkEdges(picture((x, y) => 128 + 90 * Math.sin(x / 40) * Math.cos(y / 55)), paper)).toEqual([]);
  });
});

describe('a new design', () => {
  it('gets a title from the name of its file', () => {
    expect(titleFrom('thalapathy_red-smoke (2).png')).toBe('Thalapathy red smoke 2');
    expect(titleFrom('smoke.a3.jpg')).toBe('Smoke');
    expect(titleFrom('ரஜினி.png')).toBe('ரஜினி');
    expect(titleFrom('---.png')).toBe('New design');
  });
  it('takes search words with commas, once each, and knows what is missing', () => {
    expect(wordsFrom('red, smoke , ரஜினி\nsmoke,,')).toEqual(['red', 'smoke', 'ரஜினி']);
    expect(missingParts({ description: ' ', collections: [] })).toEqual(['a collection', 'a description']);
    expect(missingParts({ description: 'A man', collections: ['tamil-cinema'] })).toEqual([]);
  });
});

describe('a ready wall made in the portal', () => {
  const shift = (prints: readonly FreePrint[], by: number) => prints.map((print) => ({ ...print, x: print.x + by, y: print.y + by }));

  // One test each, because the shop gets more walls and each takes a moment
  it.each(walls)('is read back as rows, wherever it hangs: $slug', (wall) => {
    const prints = slotSizes(wall).map((size, slot) => ({ design: wall.defaultDesigns[slot]!, size }));
    for (const look of tidyWalls(prints, wall.defaultGap, { over: 'desk', width: 30_000, height: 30_000 })) {
      const read = readRows(shift(look.prints, 700), wall.defaultGap);
      expect(read).not.toBeNull();
      expect([...read!.designs].sort()).toEqual([...wall.defaultDesigns].sort());
    }
  });
  it('is refused once a print is out of line', () => {
    const [look] = tidyWalls(['a', 'b', 'c'].map((design) => ({ design, size: 'a4' as const })), 4000, { over: 'desk', width: 15_000, height: 12_000 });
    expect(readRows(look!.prints, 4000)).not.toBeNull();
    expect(readRows(look!.prints.map((print, at) => (at === 1 ? { ...print, y: print.y + 300 } : print)), 4000)).toBeNull();
  });
  it('keeps old links on the version they were made with', () => {
    const now: WallTemplate = { ...walls[0]!, version: 3 };
    const older: WallTemplate[] = [{ ...walls[0]!, name: 'One' }, { ...walls[0]!, name: 'Two', version: 2 }];
    expect(wallOfLink('', now, older)).toBe(now);
    expect(wallOfLink('?v=2&gap=40', now, older).name).toBe('Two');
    // Links from before there were versions
    expect(wallOfLink('?prints=a.b.c', now, older).name).toBe('One');
    expect(wallOfLink('?v=9', now, older)).toBe(now);
  });
  it('counts the own price of a design', () => {
    const wall = walls.find(({ slug }) => slug === 'pit-lane')!;
    const usual = priceWall(wall, slotSizes(wall), rules);
    const own = priceWall(wall, slotSizes(wall), rules, [{ prices: { a4: rupees(100) } }, undefined, undefined]);
    expect(own.total - usual.total).toBe(rupees(100) - rules.poster.a4);
  });
});

describe('the settings form', () => {
  it('takes phone numbers the way people write them', () => {
    expect(phoneNumber.parse('98765 43210')).toBe('919876543210');
    expect(phoneNumber.parse('+91 98765-43210')).toBe('919876543210');
    expect(phoneNumber.parse('+971 50 123 4567')).toBe('971501234567');
    expect(phoneNumber.parse('  ')).toBeNull();
    for (const wrong of ['12345', 'ask me', '0000000000000000']) expect(phoneNumber.safeParse(wrong).success, wrong).toBe(false);
  });
  it('takes borders with half millimetres and says what is wrong', () => {
    expect(settingsFields.side.parse('3.5')).toBe(350);
    expect(settingsFields.side.parse('3,5')).toBe(350);
    expect(settingsFields.side.safeParse('40').error?.issues[0]?.message).toBe('White at the sides: 2 to 8 mm.');
    expect(settingsFields.closedDays.safeParse('1.5').success).toBe(false);
  });
  it('sends only what changed, whatever order the names are in', () => {
    const now = { a: { x: 1, y: [1, 2] }, b: 'same', c: null };
    expect(changedParts<object>(now, { a: { y: [1, 2], x: 1 }, b: 'same', c: null })).toEqual({});
    expect(changedParts<object>(now, { a: { x: 2, y: [1, 2] }, b: 'same', c: null })).toEqual({ a: { x: 2, y: [1, 2] } });
  });
  it('gives the photos of a strip what the borders leave', () => {
    const { photo, tops } = stripFrames(FINISHED.stripWide, { side: 500, top: 400, gap: 200, bottom: 1000 });
    expect(photo).toEqual({ width: 3220, height: 3000 });
    expect(tops).toEqual([400, 3600, 6800, 10_000]);
  });
});

describe('the secret of the daily job', () => {
  it('opens for nothing else', () => {
    expect(knowsSecret('Bearer a long enough secret', 'a long enough secret')).toBe(true);
    for (const wrong of [null, '', 'Bearer ', 'a long enough secret', 'Bearer a long enough secre', 'bearer a long enough secret']) expect(knowsSecret(wrong, 'a long enough secret'), String(wrong)).toBe(false);
  });
});
