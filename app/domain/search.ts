import { isListed, type Collection, type Product } from './catalogue';
import type { SetCard } from './sets';
import type { WallTemplate } from './walls';

/** Lower case, without accents or apostrophes. Tamil vowel signs stay. */
const plain = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '').normalize('NFC').toLowerCase();

const splitWords = (text: string) => plain(text).split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean);

/** "PP-003", "pp 003" and "PP003" are the same code. */
const compact = (text: string) => splitWords(text).join('');

/**
 * Tamil words have many English spellings: vaazhai, vazhai, valai. This brings them to one form.
 * It is only for comparing, never for showing.
 */
const foldSpelling = (word: string) =>
  word
    .replace(/zh/g, 'l')
    .replace(/ee/g, 'i')
    .replace(/oo/g, 'u')
    .replace(/([bdgkpt])h/g, '$1')
    .replace(/^ch/, 's')
    .replace(/w/g, 'v')
    .replace(/(.)\1+/g, '$1');

const foldedWords = (texts: readonly string[]) => texts.flatMap(splitWords).map(foldSpelling);

interface Words {
  title: string[];
  about: string[];
  picture: string[];
}
/** The words of every poster, kept from one letter typed to the next. A new list of collections starts them again. */
const kept = new WeakMap<readonly Collection[], WeakMap<Product, Words>>();

function wordsOf(product: Product, collections: readonly Collection[]): Words {
  let words = kept.get(collections);
  if (!words) kept.set(collections, (words = new WeakMap()));
  let own = words.get(product);
  if (!own) {
    const names = collections.filter(({ slug }) => product.collections.includes(slug)).flatMap(({ name, searchWords = [] }) => [name, ...searchWords]);
    own = {
      title: foldedWords([product.title, product.titleTamil ?? '']),
      about: foldedWords([...product.searchWords, ...names, product.slug, ...product.sizes]),
      picture: foldedWords([product.description]),
    };
    words.set(product, own);
  }
  return own;
}

export interface CatalogueMatches {
  /** Best match first. In the shop's own order when nothing was typed. */
  products: Product[];
  walls: WallTemplate[];
  sets: SetCard[];
}

interface Catalogue {
  products: readonly Product[];
  collections: readonly Collection[];
  walls: readonly WallTemplate[];
  sets?: readonly SetCard[];
}

/** Every word typed has to match something, so more words always narrow the list. */
export function searchCatalogue(query: string, catalogue: Catalogue): CatalogueMatches {
  const asked = splitWords(query).map(foldSpelling);
  const products = catalogue.products.filter(isListed);
  if (asked.length === 0) return { products, walls: [], sets: [] };
  const code = compact(query);

  const score = (product: Product): number => {
    if (code.length >= 4 && compact(product.sku).startsWith(code)) return 100;
    const { title, about, picture } = wordsOf(product, catalogue.collections);
    let total = 0;
    for (const word of asked) {
      const starts = (other: string) => other.startsWith(word);
      const contains = (other: string) => word.length >= 3 && other.includes(word);
      if (title.some(starts)) total += 4;
      else if (about.some(starts)) total += 3;
      else if ([...title, ...about].some(contains)) total += 2;
      else if (picture.some(starts)) total += 1;
      else return 0;
    }
    return total;
  };

  return {
    products: products
      .map((product) => ({ product, points: score(product) }))
      .filter(({ points }) => points > 0)
      .sort((a, b) => b.points - a.points)
      .map(({ product }) => product),
    walls: catalogue.walls.filter((wall) => {
      const words = foldedWords([wall.name, wall.code]);
      return asked.every((word) => words.some((other) => other.startsWith(word)));
    }),
    sets: (catalogue.sets ?? []).filter((set) => {
      if (code.length >= 4 && compact(set.sku).startsWith(code)) return true;
      const words = foldedWords([set.title, set.category, ...set.searchWords, set.kind === 'collection' ? 'wall collection' : 'split poster']);
      return asked.every((word) => words.some((other) => other.startsWith(word)));
    }),
  };
}

/** The wall whose code was typed in full, in any case and with any spaces or dashes. */
export function findWallByCode(
  typed: string,
  walls: readonly WallTemplate[],
): WallTemplate | undefined {
  const code = compact(typed);
  return code === '' ? undefined : walls.find((wall) => compact(wall.code) === code);
}
