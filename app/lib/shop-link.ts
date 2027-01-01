import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';

export interface ShopFilters {
  query: string;
  /** Null shows every size. */
  size: PosterSize | null;
}

export const isPosterSize = (value: string | null): value is PosterSize =>
  value !== null && Object.hasOwn(POSTER_LABEL, value);

/** The address of the shop with its search and filters. A collection is part of the path. */
export function shopLink({ query, size }: ShopFilters, collection?: string): string {
  const search = new URLSearchParams();
  if (query.trim()) search.set('q', query.trim());
  if (size) search.set('size', size);
  const path = collection ? `/collections/${collection}` : '/shop';
  return search.size > 0 ? `${path}?${search}` : path;
}

export function readShopLink(search: string): ShopFilters {
  const params = new URLSearchParams(search);
  const size = params.get('size');
  return { query: (params.get('q') ?? '').slice(0, 80), size: isPosterSize(size) ? size : null };
}

export const productLink = (slug: string, size?: PosterSize | null) =>
  size ? `/product/${slug}?size=${size}` : `/product/${slug}`;

/** All posters of a person, a team or a style. */
export const topicPath = (slug: string) => `/posters/${slug}`;
