import type { MetaDescriptor } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { posterPrice, type ShopRules } from '~/domain/pricing';
import type { ShopSet } from '~/domain/sets';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import type { Hmm, Size } from '~/domain/units';
import { productLink } from './shop-link';
import { INSTAGRAM, PAPER } from './shop-words';

/**
 * The facts of a page in the words of schema.org, so that search engines and assistants read prices and sizes
 * without guessing. Only what the page itself says. There are no ratings, because nobody has rated anything here,
 * and no delivery prices: Google only understands whole countries in India, and we deliver in one state.
 */
export type Thing = Exclude<Extract<MetaDescriptor, { 'script:ld+json': unknown }>['script:ld+json'], unknown[]>;

export const graph = (things: readonly Thing[]): Thing => ({ '@context': 'https://schema.org', '@graph': [...things] });

const ref = (siteUrl: string, name: string) => ({ '@id': `${siteUrl}/#${name}` });
const BRAND = { '@type': 'Brand', name: 'Pro Posters' };

/** The shop itself. Other pages only point to it. */
export function shopFacts(siteUrl: string, { whatsapp, paths }: { whatsapp: string | null; paths: { logo: string } }): Thing[] {
  return [
    {
      '@type': 'OnlineStore',
      ...ref(siteUrl, 'shop'),
      name: 'Pro Posters',
      url: `${siteUrl}/`,
      logo: { '@type': 'ImageObject', url: siteUrl + paths.logo, width: 512, height: 512 },
      description: 'A print shop in Tamil Nadu, India, that sells wall posters in A3, A4 and A6, split posters, wall collections and prints of your own photos.',
      address: { '@type': 'PostalAddress', addressRegion: 'Tamil Nadu', addressCountry: 'IN' },
      areaServed: { '@type': 'State', name: 'Tamil Nadu' },
      currenciesAccepted: 'INR',
      sameAs: [INSTAGRAM.url],
      ...(whatsapp && {
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer service', telephone: `+${whatsapp}`, url: `${siteUrl}/contact`, availableLanguage: ['en', 'ta'] },
      }),
    },
    { '@type': 'WebSite', ...ref(siteUrl, 'site'), name: 'Pro Posters', url: `${siteUrl}/`, inLanguage: 'en-IN', publisher: ref(siteUrl, 'shop') },
  ];
}

export const breadcrumbs = (trail: readonly { name: string; to: string }[], siteUrl: string): Thing => ({
  '@type': 'BreadcrumbList',
  itemListElement: [{ name: 'Home', to: '/' }, ...trail].map(({ name, to }, at) => ({ '@type': 'ListItem', position: at + 1, name, item: siteUrl + to })),
});

const centimetres = (value: Hmm) => ({ '@type': 'QuantitativeValue', value: Number((value / 1000).toFixed(2)), unitCode: 'CMT' });
const measures = ({ width, height }: Size) => ({ width: centimetres(width), height: centimetres(height) });
const full = (path: string, siteUrl: string) => new URL(path, siteUrl).href;
const inRupees = (paise: number) => (paise / 100).toFixed(2);

const offer = (siteUrl: string, path: string, price: number, least?: number) => ({
  '@type': 'Offer',
  url: siteUrl + path,
  price: inRupees(price),
  priceCurrency: 'INR',
  availability: 'https://schema.org/InStock',
  itemCondition: 'https://schema.org/NewCondition',
  seller: ref(siteUrl, 'shop'),
  ...(least && least > 1 && { eligibleQuantity: { '@type': 'QuantitativeValue', minValue: least } }),
});

/** A poster, with one offer for each size. `name` is what the page calls it. */
export function posterFacts(product: Product, name: string, about: string, rules: Pick<ShopRules, 'poster' | 'minimumPieces'>, siteUrl: string): Thing {
  const shared = { description: about, image: [full(product.image, siteUrl)], brand: BRAND, material: PAPER };
  const one = (size: PosterSize, path: string) => {
    const { width, height } = FINISHED[size];
    return {
      sku: `${product.sku}-${POSTER_LABEL[size]}`,
      size: POSTER_LABEL[size],
      ...measures(product.wide ? { width: height, height: width } : { width, height }),
      offers: offer(siteUrl, path, posterPrice(size, rules, product), size === 'a6' ? rules.minimumPieces.a6 : undefined),
    };
  };
  const [only] = product.sizes;
  if (product.sizes.length === 1) return { '@type': 'Product', name, ...shared, ...one(only!, productLink(product.slug)) };
  return {
    '@type': 'ProductGroup',
    name,
    ...shared,
    url: siteUrl + productLink(product.slug),
    productGroupID: product.sku,
    variesBy: 'https://schema.org/size',
    hasVariant: product.sizes.map((size) => ({ '@type': 'Product', name: `${name}, ${POSTER_LABEL[size]}`, description: about, image: full(product.image, siteUrl), ...one(size, productLink(product.slug, size)) })),
  };
}

/** A split poster or a wall collection: one thing at one price. */
export const setFacts = (set: ShopSet, name: string, siteUrl: string): Thing => ({
  '@type': 'Product',
  name,
  description: set.description,
  image: set.pictures.map(({ large }) => full(large, siteUrl)),
  sku: set.sku,
  brand: BRAND,
  category: set.category,
  material: PAPER,
  ...measures(set),
  offers: offer(siteUrl, `/sets/${set.slug}`, set.price),
});

/** A ready wall or a combo pack. People can change what hangs on it, and this is its price as it is shown. */
export const wallFacts = (wall: { slug: string; code: string; shareImage: string | null }, name: string, about: string, size: Size, price: number, siteUrl: string): Thing => ({
  '@type': 'Product',
  name,
  description: about,
  ...(wall.shareImage && { image: [full(wall.shareImage, siteUrl)] }),
  sku: wall.code,
  brand: BRAND,
  ...measures(size),
  offers: offer(siteUrl, `/wall/${wall.slug}`, price),
});

/** More would only repeat the page. */
const MOST_IN_LIST = 30;

/** A page that is a list: a collection, a topic, all sets. */
export const listFacts = (name: string, description: string, path: string, items: readonly { name: string; to: string }[], siteUrl: string): Thing => ({
  '@type': 'CollectionPage',
  name,
  description,
  url: siteUrl + path,
  isPartOf: ref(siteUrl, 'site'),
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: items.length,
    itemListElement: items.slice(0, MOST_IN_LIST).map((item, at) => ({ '@type': 'ListItem', position: at + 1, name: item.name, url: siteUrl + item.to })),
  },
});

export const articleFacts = ({ title, description, path, written, image }: { title: string; description: string; path: string; written: string; image?: string | undefined }, siteUrl: string): Thing => ({
  '@type': 'Article',
  headline: title,
  description,
  url: siteUrl + path,
  mainEntityOfPage: siteUrl + path,
  datePublished: written,
  dateModified: written,
  inLanguage: 'en-IN',
  ...(image && { image: [full(image, siteUrl)] }),
  author: { '@type': 'Organization', name: 'Pro Posters', url: `${siteUrl}/about` },
  publisher: ref(siteUrl, 'shop'),
});

/** A tool that runs on the page and costs nothing. */
export const toolFacts = (name: string, description: string, path: string, siteUrl: string): Thing => ({
  '@type': 'WebApplication',
  name,
  description,
  url: siteUrl + path,
  applicationCategory: 'UtilitiesApplication',
  operatingSystem: 'Any',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  provider: ref(siteUrl, 'shop'),
});
