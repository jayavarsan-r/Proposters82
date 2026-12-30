import { LARGEST_PHOTO } from '~/domain/photo-file';
import { uploadLength, type PhotoUse } from '~/domain/photo-upload';
import type { ReadyPhoto } from '~/orders/order';
import { copyPhoto, openImage } from './draw-photo';
import type { Photo } from './photo-box';

export type ReadyFile = ReadyPhoto & { file: Blob };

/** Kept while the page is open, so a second try does not draw every photo again. */
const kept = new Map<string, ReadyFile>();

/** Only a very detailed large photo needs the second or third. */
const QUALITIES = [0.92, 0.85, 0.72];

async function makeReady(photo: Photo, uses: readonly PhotoUse[]): Promise<ReadyFile> {
  const longest = uploadLength(photo, uses);
  const key = `${photo.id} ${longest}`;
  const known = kept.get(key);
  if (known) return known;

  const own = await (await fetch(photo.image)).blob();
  let made = { blob: own, width: photo.width, height: photo.height };
  if (longest < Math.max(photo.width, photo.height) || own.size > LARGEST_PHOTO) {
    const image = await openImage(photo.image);
    for (const quality of QUALITIES) {
      made = await copyPhoto(image, longest, quality);
      if (made.blob.size <= LARGEST_PHOTO) break;
    }
  }
  const ready = { photo: photo.id, file: made.blob, bytes: made.blob.size, width: made.width, height: made.height };
  kept.set(key, ready);
  return ready;
}

/** Makes every photo of an order as small as its largest print allows. One after the other: phones are small. */
export async function readyPhotos(photos: readonly Photo[], uses: ReadonlyMap<string, readonly PhotoUse[]>): Promise<ReadyFile[]> {
  const ready: ReadyFile[] = [];
  for (const photo of photos) {
    const places = uses.get(photo.id);
    if (places) ready.push(await makeReady(photo, places));
  }
  return ready;
}
