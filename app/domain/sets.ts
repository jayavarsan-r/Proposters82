import type { Paise } from './money';
import { POSTER_SIZES, type PosterSize } from './sizes';
import type { Hmm } from './units';
import { countSizes } from './walls';

/**
 * A split poster or a wall collection from the owner's catalogue: several sheets sold as one thing, at one price.
 * It is no wall, so nobody changes what is in it.
 */
export interface ShopSet {
  slug: string;
  sku: string;
  kind: 'split' | 'collection';
  /** How big a collection is. Null for a split poster. */
  tier: 'mini' | 'standard' | 'premium' | 'ultimate' | null;
  title: string;
  description: string;
  searchWords: readonly string[];
  /** In words, such as "Japanese Art". */
  category: string;
  /** In words, such as "4 sheets (2 x 2)". */
  configuration: string;
  /** All of it on the wall. */
  width: Hmm;
  height: Hmm;
  sheets: Record<PosterSize, number>;
  /** The main one first. */
  pictures: readonly SetPicture[];
  price: Paise;
}
/** The same picture in three widths: 400, 800 and 1600 px. */
export interface SetPicture {
  alt: string;
  small: string;
  medium: string;
  large: string;
}

/** What a list, the search and the bag need of a set. There are many, so no more than that. */
export type SetCard = Omit<ShopSet, 'description' | 'configuration' | 'pictures'> & { image: Pick<SetPicture, 'small' | 'medium'> };

export const KIND_LABEL = { split: 'Split poster', collection: 'Wall collection' } as const;
export const TIER_LABEL = { mini: 'Mini', standard: 'Standard', premium: 'Premium', ultimate: 'Ultimate' } as const;

/** "Wall collection, Mini". */
export const kindOf = ({ kind, tier }: Pick<ShopSet, 'kind' | 'tier'>) => (tier ? `${KIND_LABEL[kind]}, ${TIER_LABEL[tier]}` : KIND_LABEL[kind]);

/** "4 A4 and 2 A6 prints". */
export const sheetsText = ({ sheets }: Pick<ShopSet, 'sheets'>) => countSizes(POSTER_SIZES.flatMap((size) => Array.from({ length: sheets[size] }, () => size)));
export const countSheets = ({ sheets }: Pick<ShopSet, 'sheets'>): number => sheets.a3 + sheets.a4 + sheets.a6;

/** The title of a split poster ends with its sheets. Next to a line that says them, the name alone will do. */
export const shortTitle = ({ title }: Pick<ShopSet, 'title'>) => title.replace(/ - \d+ Sheet Split Poster \(A[346]\)$/, '');
/** For the order message, where only the name tells what it is. */
export const fullTitle = ({ title, kind }: Pick<ShopSet, 'title' | 'kind'>) => (kind === 'collection' ? `${title} wall collection` : title);

const ON_WALL = 'wall preview';
/** The end of the text of the picture with a number on every sheet. */
export const GUIDE = 'how to place it';

/** What a picture shows, from the end of its text: "Shelby, wall preview" is one on a wall. */
export function pictureName(alt: string, title: string): string {
  const what = alt.startsWith(`${title}, `) ? alt.slice(title.length + 2) : '';
  return { '': 'The whole set', [ON_WALL]: 'On a wall', layout: 'Sizes and places', [GUIDE]: 'How to place it' }[what] ?? 'Picture';
}

/** What a collection holds: "Centre: 2 x A4 (1 x 2)" is one picture on two A4 sheets, and the rest hangs around it. */
export function partsOf({ configuration, sheets }: Pick<ShopSet, 'configuration' | 'sheets'>): { centre: { size: PosterSize; sheets: number }; around: Record<PosterSize, number> } | null {
  const [, count, paper] = /^Centre: (\d+) x (A[346])\b/.exec(configuration) ?? [];
  const size = POSTER_SIZES.find((one) => one === paper?.toLowerCase());
  if (!count || !size || sheets[size] < Number(count)) return null;
  return { centre: { size, sheets: Number(count) }, around: { ...sheets, [size]: sheets[size] - Number(count) } };
}

/** The first picture of it on a wall, where its size can be seen. */
export const wallPicture = ({ pictures }: Pick<ShopSet, 'pictures'>): SetPicture => pictures.find(({ alt }) => alt.endsWith(`, ${ON_WALL}`)) ?? pictures[0]!;

/** A set in a list is shown on a wall. */
export function toCard({ slug, sku, kind, tier, title, searchWords, category, width, height, sheets, price, pictures }: ShopSet): SetCard {
  const { small, medium } = wallPicture({ pictures });
  return { slug, sku, kind, tier, title, searchWords, category, width, height, sheets, price, image: { small, medium } };
}

/** Others like this one: first of its kind and theme, then of its theme, then of its kind. */
export function setsLike(set: ShopSet, all: readonly ShopSet[]): ShopSet[] {
  const near = (other: ShopSet) => Number(other.category === set.category) * 2 + Number(other.kind === set.kind);
  return all.filter((other) => other.slug !== set.slug && near(other) > 0).toSorted((a, b) => near(b) - near(a));
}
