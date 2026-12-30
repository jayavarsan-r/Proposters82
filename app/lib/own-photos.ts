import type { Product } from '~/domain/catalogue';
import { FILL, placePhoto, sharpness, type Crop, type PhotoSize } from '~/domain/crop';
import { FINISHED, POSTER_SIZES, type PosterSize } from '~/domain/sizes';
import type { Size } from '~/domain/units';

/**
 * A poster of the customer's own photo is a design like any other, with an address that starts with
 * `photo-`. So the bag, the prices, the walls, drafts and shared links need no second way for it. The
 * address holds a random number. On another phone the place stays, and the picture is missing.
 */
const OWN = /^photo-(wide-)?([a-z0-9]{1,40})$/;

export const ownPhotoSlug = (cut: string, wide: boolean) => `photo-${wide ? 'wide-' : ''}${cut}`;
export const isOwnPhoto = (slug: string) => OWN.test(slug);
export const cutOf = (slug: string): string | null => OWN.exec(slug)?.[2] ?? null;

/** Stands in for a photo that is not on this phone. */
const MISSING = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297"><path fill="#e3e1de" d="M0 0h210v297H0z"/><g fill="none" stroke="#8c8986" stroke-width="5" stroke-linejoin="round"><rect x="62" y="112" width="86" height="72" rx="8"/><path d="m64 172 26-26 20 18 14-12 22 20"/></g></svg>',
)}`;

/** A photo with its crop, ready to be drawn. Null when the photo is not on this phone. */
export interface Picture extends PhotoSize {
  image: string;
  crop: Crop;
}

/** A cut photo, ready to be shown: the picture is what will be printed. */
export interface Cut {
  id: string;
  photo: string;
  crop: Crop;
  wide: boolean;
  /** An address for `<img>`. It works only in this tab. */
  image: string;
}

/** A photo from the box as a print shows it. Null when it is not on this phone. */
export function pictureOf(
  shot: { photo: string; crop: Crop } | null | undefined,
  photos: readonly (PhotoSize & { id: string; image: string; small: string })[],
  small = false,
): Picture | null {
  const photo = photos.find(({ id }) => id === shot?.photo);
  if (!shot || !photo) return null;
  return { image: small ? photo.small : photo.image, width: photo.width, height: photo.height, crop: shot.crop };
}

export const paperOf = (size: PosterSize, wide: boolean): Size => {
  const { width, height } = FINISHED[size];
  return wide ? { width: height, height: width } : { width, height };
};

/** The sizes in which this crop is too coarse to look sharp. */
export const softSizes = (photo: PhotoSize, crop: Crop, wide: boolean): PosterSize[] =>
  POSTER_SIZES.filter((size) => sharpness(placePhoto(photo, paperOf(size, wide), crop)).level === 'soft');

export function ownProduct(slug: string, cut?: Cut, photo?: PhotoSize): Product {
  const wide = slug.startsWith('photo-wide-');
  const image = cut?.image ?? MISSING;
  const soft = cut && photo ? softSizes(photo, cut.crop, wide) : [];
  return {
    slug,
    sku: '',
    title: 'Your photo',
    collections: [],
    sizes: POSTER_SIZES,
    ...(soft.length > 0 && { enlarged: soft }),
    description: 'Your own photo',
    searchWords: [],
    ...(wide && { wide: true as const }),
    own: cut ? 'here' : 'missing',
    image,
    imageSmall: image,
    shareImage: null,
  };
}

/** A design by its address: from the shop, or the customer's own. */
export const findDesign = (slug: string | undefined, products: readonly Product[]): Product | undefined =>
  products.find((product) => product.slug === slug) ?? (slug && isOwnPhoto(slug) ? ownProduct(slug) : undefined);

/** For a new photo: upright paper for an upright photo, and the paper filled. */
export const startCrop = (photo: PhotoSize) => ({ crop: FILL, wide: photo.width > photo.height });
