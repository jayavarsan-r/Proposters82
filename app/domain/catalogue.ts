import type { PosterSize } from './sizes';

export interface Collection {
  slug: string;
  name: string;
}

export interface Product {
  slug: string;
  sku: string;
  title: string;
  /** The Tamil title, when the design has one. */
  titleTamil?: string;
  collection: string;
  sizes: readonly PosterSize[];
  /** Describes the picture for people who cannot see it. */
  description: string;
  searchWords: readonly string[];
  /** 750 px wide. */
  image: string;
  /** The same picture, 400 px wide, for lists. */
  imageSmall: string;
  /** A JPG for link previews. */
  shareImage: string | null;
}

export function visibleCollections(
  collections: readonly Collection[],
  products: readonly Product[],
): Collection[] {
  return collections.filter(({ slug }) => products.some((product) => product.collection === slug));
}
