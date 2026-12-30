import { describe, expect, it } from 'vitest';
import { demoShopData } from '~/data/demo';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { monthGrid } from '~/domain/calendar';
import { FILL, FIT, moveCrop, placePhoto, sharpness, zoomCrop } from '~/domain/crop';
import { rupees } from '~/domain/money';
import { checkPhotoFile } from '~/domain/photo-file';
import { captionHeight, countCopies, describeCards, describeStrips } from '~/domain/photo-prints';
import { FINISHED } from '~/domain/sizes';
import { bagSchema, countBag, photosFor, type BagItem } from '~/lib/bag';
import { findDesign, ownPhotoSlug, softSizes } from '~/lib/own-photos';
import { fillCopies, piecesShort } from '~/lib/photo-items';
import { readWallLink, startingWall, wallLink } from '~/lib/wall-link';
import { prepareOrder } from '~/orders/prepare.server';

const products = await demoShopData.products();

/** A phone's usual 12 megapixels, upright and on its side. */
const upright = { width: 3024, height: 4032 };
const wide = { width: 4032, height: 3024 };
const centre = ({ x, width }: { x: number; width: number }) => x + width / 2;

describe('crop', () => {
  it('fills the paper, and cuts only what does not fit', () => {
    const { source, target } = placePhoto(wide, FINISHED.a4, FILL);
    expect(target).toEqual({ x: 0, y: 0, ...FINISHED.a4 });
    expect(source.height).toBe(3024);
    expect(source.width / source.height).toBeCloseTo(210 / 297, 6);
    expect(centre(source)).toBeCloseTo(2016, 6);
  });

  it('shows the whole photo with even margins', () => {
    const { source, target } = placePhoto(wide, FINISHED.a4, FIT);
    expect(source).toEqual({ x: 0, y: 0, ...wide });
    expect(target.width).toBe(FINISHED.a4.width);
    expect(target.width / target.height).toBeCloseTo(4 / 3, 6);
    expect(target.y * 2 + target.height).toBeCloseTo(FINISHED.a4.height, 6);
  });

  it('never shows paper beside a photo that fills', () => {
    for (const photo of [upright, wide, { width: 900, height: 900 }]) {
      for (const frame of [FINISHED.a3, FINISHED.cardPhoto, { width: 3620, height: 2800 }]) {
        for (const [x, y] of [[0, 0], [10000, 10000], [0, 10000]] as const) {
          for (const zoom of [100, 130, 400]) {
            const { source } = placePhoto(photo, frame, { fit: 'fill', zoom, x, y });
            expect(source.x).toBeGreaterThanOrEqual(0);
            expect(source.y).toBeGreaterThanOrEqual(0);
            expect(source.x + source.width).toBeLessThanOrEqual(photo.width + 1e-6);
            expect(source.y + source.height).toBeLessThanOrEqual(photo.height + 1e-6);
            expect(source.width / source.height).toBeCloseTo(frame.width / frame.height, 6);
          }
        }
      }
    }
  });

  it('moves with the finger, and turns back at once at the edge', () => {
    // Half a paper to the right shows what is to the left
    const moved = moveCrop(wide, FINISHED.a4, FILL, 0.5, 0);
    expect(placePhoto(wide, FINISHED.a4, moved).source.x).toBeLessThan(placePhoto(wide, FINISHED.a4, FILL).source.x);
    const far = moveCrop(wide, FINISHED.a4, FILL, 9, 0);
    expect(placePhoto(wide, FINISHED.a4, far).source.x).toBeCloseTo(0, 0);
    const back = moveCrop(wide, FINISHED.a4, far, -0.1, 0);
    expect(placePhoto(wide, FINISHED.a4, back).source.x).toBeGreaterThan(100);
  });

  it('keeps whole numbers, and zooms between once and four times', () => {
    const crop = moveCrop(upright, FINISHED.a3, zoomCrop(upright, FINISHED.a3, FILL, 233.4), 0.123, -0.456);
    expect(Object.values(crop).filter((value) => typeof value === 'number').every(Number.isInteger)).toBe(true);
    expect(zoomCrop(upright, FINISHED.a3, FILL, 20).zoom).toBe(100);
    expect(zoomCrop(upright, FINISHED.a3, FILL, 900).zoom).toBe(400);
  });
});

describe('sharpness', () => {
  it('comes from the cropped area, not from the whole photo', () => {
    // 3024 px over 210 mm would be 366. The crop to A4 keeps 2851 of them
    expect(sharpness(placePhoto(upright, FINISHED.a4, FILL))).toEqual({ ppi: 344, level: 'sharp' });
    expect(sharpness(placePhoto(wide, FINISHED.a3, FILL)).ppi).toBe(182);
    expect(sharpness(placePhoto(wide, FINISHED.a3, FILL)).level).toBe('fine');
    expect(sharpness(placePhoto(wide, FINISHED.a3, { ...FILL, zoom: 200 })).level).toBe('soft');
  });

  it('warns below 150 and not at 150', () => {
    const photo = (width: number) => ({ width, height: width * 1.42 });
    // A6 is 105 mm wide: 620.08 px at 150
    expect(sharpness(placePhoto(photo(621), FINISHED.a6, FILL)).level).toBe('fine');
    expect(sharpness(placePhoto(photo(616), FINISHED.a6, FILL)).level).toBe('soft');
  });
});

describe('photo files', () => {
  const bytes = (...parts: (number | string)[]) =>
    new Uint8Array(parts.flatMap((part) => (typeof part === 'string' ? [...part].map((letter) => letter.charCodeAt(0)) : [part])));
  const jpeg = bytes(0xff, 0xd8, 0xff, 0xe1, 0, 0, 0, 0, 0, 0, 0, 0);

  it('goes by what is in the file, not by its name', () => {
    expect(checkPhotoFile(jpeg, 5_000_000)).toBeNull();
    expect(checkPhotoFile(bytes(0x89, 'PNG', 13, 10, 26, 10, 0, 0, 0, 13), 100)).toBeNull();
    expect(checkPhotoFile(bytes('RIFF', 1, 2, 3, 4, 'WEBP'), 100)).toBeNull();
    expect(checkPhotoFile(bytes('GIF89a', 0, 0, 0, 0, 0, 0), 100)).toBe('notPhoto');
    expect(checkPhotoFile(bytes('<svg xmlns="'), 100)).toBe('notPhoto');
    expect(checkPhotoFile(new Uint8Array(), 0)).toBe('notPhoto');
  });

  it('knows an iPhone photo, so it can say what to do', () => {
    for (const brand of ['heic', 'heix', 'mif1']) expect(checkPhotoFile(bytes(0, 0, 0, 24, 'ftyp', brand), 100)).toBe('heic');
    expect(checkPhotoFile(bytes(0, 0, 0, 24, 'ftypisom'), 100)).toBe('notPhoto');
  });

  it('takes up to 10 MB', () => {
    expect(checkPhotoFile(jpeg, 10 * 1024 * 1024)).toBeNull();
    expect(checkPhotoFile(jpeg, 10 * 1024 * 1024 + 1)).toBe('tooBig');
  });
});

describe('photo prints', () => {
  it('counts pieces, not photos', () => {
    const cards = [{ copies: 3 }, { copies: 1 }, { copies: 8 }];
    expect(countCopies(cards)).toBe(12);
    expect(describeCards(cards)).toBe('12 prints from 3 photos');
    expect(describeCards([{ copies: 1 }])).toBe('1 print from 1 photo');
    expect(describeStrips(3)).toBe('3 strips, 4 photos each');
    expect(describeStrips(1)).toBe('1 strip, 4 photos');
  });

  it('writes a long caption smaller, so it stays on the paper', () => {
    const width = FINISHED.cardPhoto.width;
    expect(captionHeight('Us', width)).toBe(480);
    const long = captionHeight('Marina beach, December 2026', width);
    expect(long).toBeLessThan(480);
    expect(long).toBeGreaterThan(200);
    // Tamil letters are wider
    expect(captionHeight('சென்னை கடற்கரை மாலை நேரம்', width)).toBeLessThan(captionHeight('chennai kadarkarai maalai', width) + 60);
  });
});

describe('calendar', () => {
  it('puts every day under its weekday, Sunday first', () => {
    // 1 January 2027 is a Friday
    const january = monthGrid(2027, 1);
    expect(january[0]).toEqual([null, null, null, null, null, 1, 2]);
    expect(january.at(-1)).toEqual([31, null, null, null, null, null, null]);
    expect(january).toHaveLength(6);
  });

  it('knows how long February is', () => {
    const days = (year: number) => monthGrid(year, 2).flat().filter((day) => day !== null).length;
    expect([2026, 2027, 2028, 2100].map(days)).toEqual([28, 28, 29, 28]);
    // February 2026 starts on a Sunday and needs exactly four rows
    expect(monthGrid(2026, 2)).toHaveLength(4);
  });

  it('agrees with the computer’s own calendar for ten years', () => {
    for (let year = 2026; year < 2036; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        for (const week of monthGrid(year, month)) {
          expect(week).toHaveLength(7);
          week.forEach((day, column) => {
            if (day !== null) expect(new Date(Date.UTC(year, month - 1, day)).getUTCDay()).toBe(column);
          });
        }
      }
    }
  });
});

describe('photo prints in the bag', () => {
  const shot = (photo: string) => ({ photo, crop: FILL });
  const card = (photo: string, copies = 1) => ({ ...shot(photo), caption: '', copies });
  const cards = (...copies: number[]): BagItem => ({ id: `c${copies.length}`, kind: 'cards', cards: copies.map((many, index) => card(`p${index}`, many)) });
  const strips = (quantity: number): BagItem => ({ id: 's', kind: 'strip', shots: ['a', 'b', 'a', 'c'].map(shot), caption: 'Us', quantity });
  const four: BagItem = { id: 'f', kind: 'addOn', cards: ['a', 'a', 'b', 'c'].map((photo) => ({ ...card(photo), copies: 1 as const })) };
  const request: BagItem = { id: 'r', kind: 'request', format: 'A3 poster', style: 'Retro', text: 'Appa 60', colours: '', notes: 'For Kavya', photos: ['a'] };
  const pitLane: BagItem = { id: 'w', kind: 'wall', wall: 'pit-lane', gap: 4000, designs: ['dhanush', 'smoke', 'kratos'] };
  const order = (items: BagItem[], total: number, more = {}) =>
    prepareOrder({ items, handover: 'delivery', firstName: 'Kavya', address: '12 Sample Street', town: 'Chennai', pin: '600001', mayPrint: true, shownTotal: rupees(total), ...more }, demoShopData);
  const message = async (items: BagItem[], total: number, more = {}) => {
    const result = await order(items, total, more);
    return result.status === 'ready' ? result.order.message : result;
  };

  it('costs what the contract says', async () => {
    expect(await order([cards(5, 4)], 135 + 49)).toEqual({ status: 'refused', message: expect.stringContaining('Add 1 more Polaroid-style print.') });
    expect(await message([cards(5, 5)], 150, { handover: 'pickup' })).toContain("I'd like 10 Polaroid-style prints, reference");
    expect(await message([pitLane, four], 347)).toContain("I'd like Pit Lane and 4 photo prints, reference");
    expect(await message([pitLane, strips(3)], 397)).toContain("I'd like Pit Lane and 3 photo strips, reference");
    expect(await message([pitLane, request], 298)).toContain("I'd like Pit Lane and a custom design, reference");
  });

  it('counts the same kind together, also from two editors', async () => {
    expect(await message([cards(5), { ...cards(5), id: 'other' }], 150, { handover: 'pickup' })).toContain('10 Polaroid-style prints, reference');
    expect(await message([request, { ...request, id: 'r2' }], 0)).toContain('2 custom designs, reference');
    expect(countBag([cards(3, 4), four, strips(2), request])).toBe(7 + 4 + 2 + 1);
  });

  it('never says what is on a photo, or who it is for', async () => {
    const text = await message([request, strips(3)], 99 + 49, { shownTotal: rupees(148) });
    expect(text).not.toMatch(/Appa|Kavya|Us\b/);
  });

  it('asks whether the photos may be printed, and only then', async () => {
    expect(await order([pitLane, strips(3)], 397, { mayPrint: false })).toMatchObject({ status: 'fieldErrors', errors: { mayPrint: expect.any(String) } });
    expect(await order([pitLane], 298, { mayPrint: undefined })).toMatchObject({ status: 'ready' });
    const poster: BagItem = { id: 'p', kind: 'poster', design: ownPhotoSlug('abc', false), size: 'a3', quantity: 3 };
    expect(await order([poster], 297 + 49, { mayPrint: false })).toMatchObject({ status: 'fieldErrors' });
    expect(await message([poster], 297 + 49)).toContain('3 A3 prints');
    const wall = { ...pitLane, designs: ['dhanush', ownPhotoSlug('abc', false), 'kratos'] };
    expect(await order([wall], 298, { mayPrint: false })).toMatchObject({ status: 'fieldErrors' });
  });

  it('does not take more than four prints for the price of four', () => {
    const more = { ...four, cards: four.kind === 'addOn' ? four.cards.map((one) => ({ ...one, copies: 20 })) : [] };
    expect(bagSchema.safeParse([more]).success).toBe(false);
    expect(bagSchema.safeParse([{ ...strips(3), shots: [shot('a')] }]).success).toBe(false);
    expect(bagSchema.safeParse([four, strips(3), cards(1), request]).success).toBe(true);
  });

  it('keeps the calendar out of the shop until it has a price', async () => {
    const calendar: BagItem = { id: 'k', kind: 'calendar', year: 2027, shots: Array.from({ length: 12 }, () => shot('a')), quantity: 1 };
    expect(await order([calendar], 0, { handover: 'pickup' })).toEqual({ status: 'refused', message: expect.stringContaining('not on sale') });
    const priced = { ...demoShopData, rules: async () => ({ ...demoRules, calendar: rupees(399) }) };
    const sold = await prepareOrder({ items: [calendar], handover: 'delivery', firstName: 'K', address: '12 Sample Street', town: 'Chennai', pin: '600001', mayPrint: true, shownTotal: rupees(399) }, priced);
    expect(sold.status).toBe('ready');
  });

  it('says how many are missing, next to what is in the bag', () => {
    const line = { kind: 'card', quantity: 4 } as const;
    expect(piecesShort([], line, demoRules)).toBe(6);
    expect(piecesShort([cards(5), pitLane], line, demoRules)).toBe(1);
    expect(piecesShort([cards(5)], line, demoRules, 'c1')).toBe(6);
    expect(fillCopies([{ copies: 1 }, { copies: 1 }, { copies: 4 }], 10).map(({ copies }) => copies)).toEqual([3, 3, 4]);
  });
});

describe('own photos as designs', () => {
  const slug = ownPhotoSlug('abc123', false);

  it('hangs on walls and comes back from a link, without the picture', () => {
    const wall = demoWalls.find((one) => one.slug === 'pit-lane')!;
    const start = startingWall(wall);
    const link = wallLink(wall, { ...start, designs: ['dhanush', slug, 'kratos'] });
    const back = readWallLink(link.slice(link.indexOf('?')), wall, products);
    expect(back.designs[1]).toBe(slug);
    expect(back.missing).toBe(0);
    expect(findDesign(slug, products)).toMatchObject({ own: 'missing', title: 'Your photo' });
    // A photo on its side does not fit the upright places
    const wide = link.replace(slug, ownPhotoSlug('abc123', true));
    expect(readWallLink(wide.slice(wide.indexOf('?')), wall, products).missing).toBe(1);
  });

  it('warns in the sizes that would look soft', () => {
    expect(softSizes({ width: 1200, height: 1700 }, FILL, false)).toEqual(['a3', 'a4']);
    expect(softSizes(upright, FILL, false)).toEqual([]);
  });

  it('knows which photo a bag item needs', () => {
    const cuts = [{ id: 'abc123', photo: 'p1' }];
    const poster: BagItem = { id: 'p', kind: 'poster', design: slug, size: 'a4', quantity: 1 };
    expect(photosFor(poster, cuts)).toEqual(['p1']);
    expect(photosFor(poster, [])).toEqual([null]);
    expect(photosFor({ ...poster, design: 'dhanush' }, cuts)).toEqual([]);
  });
});
