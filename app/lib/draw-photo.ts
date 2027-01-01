import { placePhoto, type Crop, type PhotoSize } from '~/domain/crop';
import type { Size } from '~/domain/units';

/** An A3 at 300 dots an inch, and the largest picture an iPhone can draw. No print needs more. */
const LONGEST_SIDE = 4961;
const LARGEST_AREA = 16_000_000;

export function openImage(url: string): Promise<HTMLImageElement> {
  const image = new Image();
  image.src = url;
  return image.decode().then(() => image);
}

function paper(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const pen = canvas.getContext('2d')!;
  // See-through parts of a PNG are paper
  pen.fillStyle = '#fff';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.imageSmoothingQuality = 'high';
  return { canvas, pen };
}

function toJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('The picture could not be written'))), 'image/jpeg', quality),
  );
}

/** How large the copy of a photo is that we print from. */
export function copySize({ width, height }: PhotoSize, longest = LONGEST_SIDE): PhotoSize {
  const scale = Math.min(1, longest / Math.max(width, height), Math.sqrt(LARGEST_AREA / (width * height)));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

/**
 * A clean copy of a photo: the right way up, never larger than a print can use, and without where and
 * when it was taken. Browsers turn an `<img>` by themselves, so its size and its pixels agree.
 */
export async function copyPhoto(image: HTMLImageElement, longest = LONGEST_SIDE, quality = 0.92) {
  const { naturalWidth: width, naturalHeight: height } = image;
  if (!width || !height) throw new Error('An empty picture');
  const size = copySize({ width, height }, longest);
  const { canvas, pen } = paper(size.width, size.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { blob: await toJpeg(canvas, quality), width: canvas.width, height: canvas.height };
}

/** The print as it comes out of the printer, `pixels` wide. */
export async function cutPhoto(image: HTMLImageElement, photo: PhotoSize, frame: Size, crop: Crop, pixels: number): Promise<Blob> {
  const { source, target } = placePhoto(photo, frame, crop);
  const { canvas, pen } = paper(pixels, (pixels * frame.height) / frame.width);
  const onPhoto = image.naturalWidth / photo.width;
  const onPaper = canvas.width / frame.width;
  pen.drawImage(
    image,
    source.x * onPhoto, source.y * onPhoto, source.width * onPhoto, source.height * onPhoto,
    target.x * onPaper, target.y * onPaper, target.width * onPaper, target.height * onPaper,
  );
  return toJpeg(canvas, 0.86);
}
