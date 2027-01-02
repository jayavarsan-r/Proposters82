import { hangs, isListed, type Product } from '../domain/catalogue';

/** What the size tool hangs on its walls: posters that come in every size, from as many collections as there are. */
export type ToolPoster = Pick<Product, 'slug' | 'imageSmall'>;

const MOST = 24;
/** They hang first, because they look good together and from far away. */
const FIRST = ['smoke', 'spider-man-red', 'zoro-red-sun', 'virat-kohli-amber', 'gojo-ink', 'porsche-racing', 'isai', 'heart-hands', 'tanjiro'];
/** The ones in the comparison of the sizes. */
const SAMPLES = { a3: 'smoke', a4: 'virat-kohli-amber', a6: 'winter-is-coming' } as const;

export function toolPosters(products: readonly Product[], first: readonly string[] = FIRST): ToolPoster[] {
  const fit = products.filter((product) => isListed(product) && hangs(product) && product.sizes.length === 3 && !product.enlarged);
  const lists = [...new Set(fit.map(({ collections }) => collections[0]))].map((slug) => fit.filter(({ collections }) => collections[0] === slug));
  const mixed: Product[] = [];
  for (let at = 0; mixed.length < fit.length && at < MOST; at += 1) mixed.push(...lists.flatMap((list) => list[at] ?? []));
  const wanted = first.flatMap((slug) => fit.find((product) => product.slug === slug) ?? []);
  return [...new Set([...wanted, ...mixed])].slice(0, MOST).map(({ slug, imageSmall }) => ({ slug, imageSmall }));
}

/** One poster for each paper size. Another one when the shop does not sell the usual one any more. */
export function sizeSamples(products: readonly Product[]): Record<keyof typeof SAMPLES, string> {
  const listed = products.filter((product) => isListed(product) && hangs(product));
  const pick = (slug: string, at: number) => (listed.find((product) => product.slug === slug) ?? listed[at % listed.length])?.imageSmall ?? '';
  return { a3: pick(SAMPLES.a3, 0), a4: pick(SAMPLES.a4, 1), a6: pick(SAMPLES.a6, 2) };
}

/** What the pictures of the offers are made of, the best known first. Small pictures, at least 12. */
const GIFTS = [
  'boss', 'itachi', 'heart-hands', 'signing-off', 'loki-yellow', 'the-genius', 'ronaldo-7', 'isai-gnani',
  'virat-kohli-goat', 'one-piece-the-crew', 'thalapathy-collage', 'porsche-gt3', 'spider-man-pop', 'dhanush', 'naruto-nine-tails', 'hulk',
];
export const giftPosters = (products: readonly Product[]): string[] =>
  [...new Set([...GIFTS.flatMap((slug) => products.find((product) => product.slug === slug && isListed(product)) ?? []), ...products.filter((product) => isListed(product) && hangs(product)).slice(0, GIFTS.length)])]
    .slice(0, GIFTS.length).map(({ imageSmall }) => imageSmall);
