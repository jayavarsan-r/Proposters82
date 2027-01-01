import { hangs, isListed, type Product } from './catalogue';

/** What an order gets for free on top of what was bought. */
export interface Gifts {
  cards: readonly Product[];
  posters: readonly Product[];
}

/** Not a surprise for just anybody. People who bought from these collections may get more of them. */
const ONLY_IF_BOUGHT = ['devotional', 'indian-actresses'];

interface Order {
  /** The designs in it. */
  bought: readonly string[];
  /** The collections they are from. */
  liked: readonly string[];
  /** Designs whose print file the planner knows. Others are only taken when these run out. */
  printable: readonly string[];
}

/** No design comes twice, and none that was ordered. What can be printed goes first, and then what the customer likes. */
export function pickGifts(
  products: readonly Product[],
  wanted: { cards: number; posters: number },
  { bought, liked, printable }: Order,
  random: () => number = Math.random,
): Gifts {
  const known = new Set(printable);
  const queue = products
    .filter((product) =>
      isListed(product) && !product.own && product.sizes.includes('a4') && !product.enlarged?.includes('a4') && !bought.includes(product.slug) &&
      product.collections.every((slug) => !ONLY_IF_BOUGHT.includes(slug) || liked.includes(slug)))
    // Less than 1 is chance, so it only decides between designs that are equally good
    .map((product) => ({ product, points: Number(known.has(product.slug)) * 2 + Number(product.collections.some((slug) => liked.includes(slug))) + random() }))
    .toSorted((a, b) => b.points - a.points)
    .map(({ product }) => product);
  const posters = queue.slice(0, wanted.posters);
  // A card is upright, and a wide picture would lose most of itself
  return { posters, cards: queue.filter((product) => hangs(product) && !posters.includes(product)).slice(0, wanted.cards) };
}
