import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FIT } from '~/domain/crop';
import { readJpegSize } from '~/domain/photo-file';
import { mayTakePhotos, STORE_FULL, uploadLength } from '~/domain/photo-upload';
import { FINISHED } from '~/domain/sizes';
import { mm } from '~/domain/units';
import { photoUses } from '~/lib/photo-uses';

const MB = 1024 * 1024;

describe('how large a photo has to be for its prints', () => {
  const inch = { width: mm(25.4), height: mm(25.4) };

  it('has 300 dots an inch in the largest print', () => {
    expect(uploadLength({ width: 3000, height: 3000 }, [{ frame: inch, crop: FIT }])).toBe(300);
    const larger = { width: mm(50.8), height: mm(50.8) };
    expect(uploadLength({ width: 3000, height: 3000 }, [{ frame: inch, crop: FIT }, { frame: larger, crop: FIT }])).toBe(600);
  });

  it('never makes a photo bigger', () => {
    expect(uploadLength({ width: 200, height: 100 }, [{ frame: FINISHED.a3, crop: FIT }])).toBe(200);
  });
});

describe('room in the photo store', () => {
  it('takes photos up to the limit and not past it', () => {
    expect(mayTakePhotos(0, 40 * MB)).toBe(true);
    expect(mayTakePhotos(STORE_FULL - 5 * MB, 5 * MB)).toBe(true);
    expect(mayTakePhotos(STORE_FULL - 5 * MB, 5 * MB + 1)).toBe(false);
    expect(mayTakePhotos(STORE_FULL, 0)).toBe(false);
  });
});

describe('the start of a JPEG', () => {
  /** SOI, a comment of 4 bytes, a table that is no picture, then a picture of 551 × 733. */
  const start = [0xff, 0xd8, 0xff, 0xfe, 0, 4, 1, 2, 0xff, 0xc4, 0, 3, 9, 0xff, 0xc0, 0, 17, 8, 0x02, 0xdd, 0x02, 0x27, 3];

  it('gives its size in pixels', () => {
    expect(readJpegSize(Uint8Array.from(start))).toEqual({ width: 551, height: 733 });
  });

  it('is refused when it is cut off, damaged, or another kind of file', () => {
    expect(readJpegSize(Uint8Array.from(start.slice(0, 18)))).toBeNull();
    expect(readJpegSize(Uint8Array.from([0xff, 0xd8, 0xff, 0xfe, 0, 0, 1, 2, 3, 4, 5, 6]))).toBeNull();
    expect(readJpegSize(new Uint8Array(readFileSync('assets/photos/dog.webp').subarray(0, 4096)))).toBeNull();
    expect(readJpegSize(new Uint8Array())).toBeNull();
  });
});

describe('where each photo is printed', () => {
  it('finds a photo in every kind of print, with its own crop', () => {
    const crop = { ...FIT, zoom: 2 };
    const uses = photoUses(
      [
        { kind: 'other', item: { kind: 'poster', design: 'photo-abc', size: 'a4' } },
        { kind: 'other', item: { kind: 'cards', cards: [{ photo: 'one', crop: FIT }, { photo: 'one', crop }] } },
      ] as unknown as Parameters<typeof photoUses>[0],
      [{ id: 'abc', photo: 'one', crop, wide: false }],
      [{ id: 'one', width: 1000, height: 1500 }],
    );
    expect(uses.get('one')).toEqual([
      { frame: FINISHED.a4, crop },
      { frame: FINISHED.cardPhoto, crop: FIT },
      { frame: FINISHED.cardPhoto, crop },
    ]);
  });
});
