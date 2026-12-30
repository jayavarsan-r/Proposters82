import { PRINT_DPI } from './sizes';
import type { Size } from './units';

/** The pixels of a photo, once it stands the right way up. */
export interface PhotoSize {
  width: number;
  height: number;
}

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Which part of a photo is printed. It says nothing about pixels or paper, so it stays right when the
 * photo is made smaller, and for A3, A4 and A6 alike.
 */
export interface Crop {
  /** `fill` covers the paper and cuts the rest. `fit` shows the whole photo and leaves margins. */
  fit: 'fill' | 'fit';
  /** In percent. 100 just covers the paper. */
  zoom: number;
  /** The point of the photo in the middle of the paper, in ten-thousandths of its width and height. */
  x: number;
  y: number;
}

export const FILL: Crop = { fit: 'fill', zoom: 100, x: 5000, y: 5000 };
export const FIT: Crop = { fit: 'fit', zoom: 100, x: 5000, y: 5000 };
export const MOST_ZOOM = 400;

export interface PlacedPhoto {
  /** The part of the photo that is used, in its own pixels. */
  source: Rect;
  /** Where that part goes on the paper, in Hmm from the top left of the frame. */
  target: Rect;
}

const clamp = (value: number, least: number, most: number) => Math.min(Math.max(value, least), Math.max(least, most));

/**
 * The one crop rule of the shop. The editor, the wall, the bag and the print file all draw what this
 * says, so what people see is what they get.
 */
export function placePhoto(photo: PhotoSize, frame: Size, crop: Crop): PlacedPhoto {
  if (crop.fit === 'fit') {
    const scale = Math.min(frame.width / photo.width, frame.height / photo.height);
    const width = photo.width * scale;
    const height = photo.height * scale;
    return {
      source: { x: 0, y: 0, width: photo.width, height: photo.height },
      target: { x: (frame.width - width) / 2, y: (frame.height - height) / 2, width, height },
    };
  }
  const scale = (Math.max(frame.width / photo.width, frame.height / photo.height) * crop.zoom) / 100;
  const width = Math.min(frame.width / scale, photo.width);
  const height = Math.min(frame.height / scale, photo.height);
  return {
    source: {
      x: clamp((photo.width * crop.x) / 10000 - width / 2, 0, photo.width - width),
      y: clamp((photo.height * crop.y) / 10000 - height / 2, 0, photo.height - height),
      width,
      height,
    },
    target: { x: 0, y: 0, width: frame.width, height: frame.height },
  };
}

/** The same picture, with its middle where it really is. So the next move answers at once at an edge. */
function settle(photo: PhotoSize, frame: Size, crop: Crop): Crop {
  const { source } = placePhoto(photo, frame, crop);
  return {
    ...crop,
    x: Math.round(((source.x + source.width / 2) / photo.width) * 10000),
    y: Math.round(((source.y + source.height / 2) / photo.height) * 10000),
  };
}

/** Pushes the photo across the paper. 1 is the full width or height of the paper. */
export function moveCrop(photo: PhotoSize, frame: Size, crop: Crop, right: number, down: number): Crop {
  if (crop.fit === 'fit') return crop;
  const { source } = placePhoto(photo, frame, crop);
  return settle(photo, frame, {
    ...crop,
    x: ((source.x + source.width / 2 - right * source.width) / photo.width) * 10000,
    y: ((source.y + source.height / 2 - down * source.height) / photo.height) * 10000,
  });
}

/** Comes closer or steps back. The middle stays where it is, as far as the edges allow. */
export function zoomCrop(photo: PhotoSize, frame: Size, crop: Crop, zoom: number): Crop {
  return settle(photo, frame, { ...crop, zoom: Math.round(clamp(zoom, 100, MOST_ZOOM)) });
}

/** Below this a print looks soft, and the customer is asked first. */
export const LEAST_PPI = 150;

export interface Sharpness {
  /** Photo pixels in an inch of paper. */
  ppi: number;
  level: 'sharp' | 'fine' | 'soft';
}

export function sharpness({ source, target }: PlacedPhoto): Sharpness {
  const ppi = Math.floor(source.width / (target.width / 2540));
  return { ppi, level: ppi >= PRINT_DPI ? 'sharp' : ppi >= LEAST_PPI ? 'fine' : 'soft' };
}
