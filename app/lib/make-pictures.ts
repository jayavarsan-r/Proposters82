import { FILL, placePhoto } from '~/domain/crop';
import { FINISHED, type PosterSize } from '~/domain/sizes';
import type { Size } from '~/domain/units';
import { PICTURE_WIDTHS } from '~/owner/designs';
import { openImage } from './draw-photo';
import { paperOf } from './own-photos';
import { readFacts, type FileFacts } from './read-file';

/** Below this an A6 is not sharp any more. */
const LEAST_PIXELS = 700;

const write = (canvas: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export interface NewPicture {
  facts: FileFacts;
  madeFor: PosterSize;
  wide: boolean;
  type: 'webp' | 'jpg';
  /** In the order of PICTURE_WIDTHS. */
  pictures: Blob[];
}

/** The paper a file was made for, by its pixels at 300 dots an inch. The owner can correct it. */
const guessPaper = (short: number): PosterSize => (short >= 2900 ? 'a3' : short >= 1800 ? 'a4' : 'a6');

/** How many pixels end up across the short side of the paper, after the file is cut to its shape. */
export const pixelsAcross = ({ width, height }: { width: number; height: number }): number =>
  Math.round(Math.min(width, height, (Math.max(width, height) * FINISHED.a3.width) / FINISHED.a3.height));

/** Makes the three web copies of a print file, cut to paper like the print will be. The file itself stays here. */
export async function makePictures(file: File): Promise<NewPicture> {
  const facts = await readFacts(file);
  if (!facts) throw new Error('This is no PNG or JPEG.');
  if (pixelsAcross(facts) < LEAST_PIXELS) throw new Error('This has too few pixels to print, even as an A6.');
  const url = URL.createObjectURL(file);
  try {
    const image = await openImage(url);
    const wide = image.naturalWidth > image.naturalHeight;
    const paper: Size = paperOf('a3', wide);
    const { source } = placePhoto({ width: image.naturalWidth, height: image.naturalHeight }, paper, FILL);
    const draw = async (width: number, type: string, quality: number) => {
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = Math.round((width * paper.height) / paper.width);
      const pen = canvas.getContext('2d')!;
      pen.fillStyle = '#fff';
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, canvas.width, canvas.height);
      const blob = await write(canvas, type, quality);
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error('This browser could not make the pictures.');
      return blob;
    };
    const webp = await Promise.all(PICTURE_WIDTHS.map((width) => draw(width, 'image/webp', 0.82)));
    // Safari cannot write WebP and gives a PNG instead, which is far too big
    const works = webp.every(({ type }) => type === 'image/webp');
    return {
      facts, wide, madeFor: guessPaper(pixelsAcross(facts)), type: works ? 'webp' : 'jpg',
      pictures: works ? webp : await Promise.all(PICTURE_WIDTHS.map((width) => draw(width, 'image/jpeg', 0.84))),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
