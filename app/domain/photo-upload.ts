import { placePhoto, type Crop, type PhotoSize } from './crop';
import { PRINT_DPI } from './sizes';
import type { Size } from './units';

const MB = 1024 * 1024;

/** The most one order may send, after its photos were made smaller. */
export const MOST_UPLOADED = 40 * MB;
/** The free plan ends at 1 GB. The owner is warned first, and then photos come by WhatsApp. */
export const STORE_NEARLY_FULL = 700 * MB;
export const STORE_FULL = 900 * MB;

export const mayTakePhotos = (used: number, adding: number): boolean => used < STORE_FULL && used + adding <= STORE_FULL;

/** One place where a photo is printed. */
export interface PhotoUse {
  frame: Size;
  crop: Crop;
}

/**
 * How long the long side of a photo has to be, so that no print of it has more than 300 dots an inch.
 * The largest print decides. A photo never gets bigger.
 */
export function uploadLength(photo: PhotoSize, uses: readonly PhotoUse[]): number {
  const scales = uses.map(({ frame, crop }) => {
    const { source, target } = placePhoto(photo, frame, crop);
    return (PRINT_DPI * target.width) / 2540 / source.width;
  });
  return Math.floor(Math.max(photo.width, photo.height) * Math.min(1, Math.max(...scales)));
}
