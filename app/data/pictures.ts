import type { Product } from '~/domain/catalogue';

const large = import.meta.glob<string>('/assets/posters/*.webp', { eager: true, query: '?url', import: 'default' });
const small = import.meta.glob<string>('/assets/posters/small/*.webp', { eager: true, query: '?url', import: 'default' });
// Link previews: some apps do not read WebP
const shared = import.meta.glob<string>('/assets/posters/*.jpg', { eager: true, query: '?url', import: 'default' });
const walls = import.meta.glob<string>('/assets/wall-previews/*.jpg', { eager: true, query: '?url', import: 'default' });

function fileOf(files: Record<string, string>, path: string): string {
  const url = files[path];
  if (!url) throw new Error(`No picture at ${path}. Run "npm run import-designs"`);
  return url;
}

/** A design as it is stored: with the name of its picture, such as a3-04, and not its address. */
export type Design = Omit<Product, 'image' | 'imageSmall' | 'shareImage'> & { picture: string };

/** Designs from the portal have their pictures in the public store, under a random name. */
const STORED = /^[0-9a-f-]{36}\.(webp|jpg)$/;
export const isStored = (picture: string) => STORED.test(picture);
/** "<id>.webp" is kept as "<id>/400.webp", 800 and 1600. */
export const storedPicture = (picture: string, width: 400 | 800 | 1600) => picture.replace('.', `/${width}.`);

/** `address` turns the name of a stored picture into its address. The demo has none. */
export function withPictures({ picture, ...design }: Design, address: (path: string) => string = (path) => path): Product {
  if (isStored(picture)) {
    const image = address(storedPicture(picture, 800));
    return { ...design, image, imageSmall: address(storedPicture(picture, 400)), shareImage: image };
  }
  return { ...design, ...bundledPictures(picture) };
}

/** For the portal's lists. Null for a picture that this build does not have. */
export const smallPicture = (picture: string, address: (path: string) => string = (path) => path): string | null =>
  isStored(picture) ? address(storedPicture(picture, 400)) : (small[`/assets/posters/small/${picture}.webp`] ?? null);

/** The largest web copy, to look at closely. */
export const largePicture = (picture: string, address: (path: string) => string = (path) => path): string | null =>
  isStored(picture) ? address(storedPicture(picture, 1600)) : (large[`/assets/posters/${picture}.webp`] ?? null);

function bundledPictures(picture: string): Pick<Product, 'image' | 'imageSmall' | 'shareImage'> {
  return {
    image: fileOf(large, `/assets/posters/${picture}.webp`),
    imageSmall: fileOf(small, `/assets/posters/small/${picture}.webp`),
    shareImage: fileOf(shared, `/assets/posters/${picture}.jpg`),
  };
}

/** Made by `npm run share-pictures`. Null for a wall that is newer than the last run. */
export const wallPreview = (slug: string): string | null => walls[`/assets/wall-previews/${slug}.jpg`] ?? null;
