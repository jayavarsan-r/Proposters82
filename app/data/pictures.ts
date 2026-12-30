import type { Product } from '~/domain/catalogue';

const large = import.meta.glob<string>('/assets/posters/*.jpg', { eager: true, query: '?url', import: 'default' });
const small = import.meta.glob<string>('/assets/posters/small/*.jpg', { eager: true, query: '?url', import: 'default' });
const walls = import.meta.glob<string>('/assets/wall-previews/*.jpg', { eager: true, query: '?url', import: 'default' });

function address(files: Record<string, string>, path: string): string {
  const url = files[path];
  if (!url) throw new Error(`No picture at ${path}. Run "npm run import-designs"`);
  return url;
}

/** A design as it is stored: with the name of its picture, such as a3-04, and not its address. */
export type Design = Omit<Product, 'image' | 'imageSmall' | 'shareImage'> & { picture: string };

export function withPictures({ picture, ...design }: Design): Product {
  const image = address(large, `/assets/posters/${picture}.jpg`);
  return { ...design, image, imageSmall: address(small, `/assets/posters/small/${picture}.jpg`), shareImage: image };
}

/** Made by `npm run share-pictures`. Null for a wall that is newer than the last run. */
export const wallPreview = (slug: string): string | null => walls[`/assets/wall-previews/${slug}.jpg`] ?? null;
