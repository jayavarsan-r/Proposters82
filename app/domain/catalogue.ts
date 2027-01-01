import type { Priced } from './pricing';
import type { PosterSize } from './sizes';

export interface Collection {
  slug: string;
  name: string;
  /** Other names people search for. */
  searchWords?: readonly string[];
}

export interface Product extends Priced {
  slug: string;
  sku: string;
  title: string;
  /** The Tamil title, when the design has one. */
  titleTamil?: string;
  /** Slugs. The main one first. */
  collections: readonly string[];
  sizes: readonly PosterSize[];
  /** The sizes above that are bigger than the design was made for. The shop checks these by eye. */
  enlarged?: readonly PosterSize[];
  /** Describes the picture for people who cannot see it. */
  description: string;
  searchWords: readonly string[];
  /** A wide picture. It is sold on its own, because walls only hold upright paper for now. */
  wide?: true;
  /** One sheet of a bigger picture. It hangs on walls, and is never sold or listed alone. */
  sheet?: true;
  /** The customer's own photo, and whether it is on this phone. */
  own?: 'here' | 'missing';
  /** 750 px wide, or 1061 when the picture is wide. */
  image: string;
  /** The same picture at about half that size, for lists. */
  imageSmall: string;
  /** A JPG for link previews. */
  shareImage: string | null;
}

export function visibleCollections(
  collections: readonly Collection[],
  products: readonly Product[],
): Collection[] {
  return collections.filter(({ slug }) => products.some((product) => product.collections.includes(slug)));
}

/** What people can browse and buy on its own. */
export const isListed = (product: Product): boolean => !product.sheet;

/** For pages that only need the name, the sizes and a small picture of every poster, such as the bag. */
export const lighter = (product: Product): Product => ({ ...product, description: '', searchWords: [], image: product.imageSmall, shareImage: null });

/** What can hang on a wall in the studio. */
export const hangs = (product: Product): boolean => !product.wide;
