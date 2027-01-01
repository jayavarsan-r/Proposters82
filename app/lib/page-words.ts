import { formatRupees } from '~/domain/money';
import { posterPrice, type Priced, type ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, POSTER_SIZES, type PosterSize } from '~/domain/sizes';

export const joinWords = (words: readonly string[]): string => (words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`);

/** Some of the owner's descriptions end with a full stop and some do not. */
export const sentence = (text: string): string => (/[.!?…]$/.test(text.trim()) ? text.trim() : `${text.trim()}.`);

/** What the picture shows. What comes after that is about borders and print. */
export const firstSentence = (text: string): string => sentence(/^.+?[.!?](?=\s|$)/s.exec(text.trim())?.[0] ?? text);

const letters = (text: string) => text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ');

/** "Sukuna - Special Grade, Jujutsu Kaisen poster". The theme is left out when the title says it. */
export function posterName({ title, titleTamil }: { title: string; titleTamil?: string }, theme?: string): string {
  const own = [title, titleTamil].filter(Boolean).join(' ');
  return !theme || letters(title).includes(letters(theme)) ? `${own} poster` : `${own}, ${theme} poster`;
}

/** "A3 ₹99, A4 ₹79 and A6 ₹20" */
export const pricesText = (sizes: readonly PosterSize[], rules: Pick<ShopRules, 'poster'>, design?: Priced): string =>
  joinWords(sizes.map((size) => `${POSTER_LABEL[size]} ${formatRupees(posterPrice(size, rules, design))}`));

interface Sold extends Priced {
  title: string;
  sizes: readonly PosterSize[];
}

/** The sizes in a list of posters, and what the cheapest costs. */
export function rangeOf(posters: readonly Sold[], rules: Pick<ShopRules, 'poster'>): { sizes: string; from: string } {
  const sizes = POSTER_SIZES.filter((size) => posters.some((poster) => poster.sizes.includes(size)));
  const from = Math.min(...posters.flatMap((poster) => poster.sizes.map((size) => posterPrice(size, rules, poster))));
  return { sizes: joinWords(sizes.map((size) => POSTER_LABEL[size])), from: formatRupees(from) };
}

/** A name in the middle of a sentence. "Anime and game" becomes small, "MS Dhoni" and "Japanese art" do not. */
const SMALL = /^(Anime|Superhero|Movie|Car|Bike|Quote|Cartoon|Portrait|Fine|Cute|Gym|Luxury|Black|Minimalist|Vintage|Motivational|Boxing|Koi|Mountain|Pop|Sunset|Astronaut|Cat|Cricket|Football|Music|Devotional|Travel|Nature|Space|Fantasy|Gaming|Aesthetic|Typography|Web)\b/;
export const inSentence = (name: string): string => (SMALL.test(name) ? name.charAt(0).toLowerCase() + name.slice(1) : name);

/** What a list of posters holds: true for every list, and different on every page. */
export function aboutPosters(name: string, posters: readonly Sold[], rules: Pick<ShopRules, 'poster'>): string {
  const { sizes, from } = rangeOf(posters, rules);
  return `${posters.length} ${inSentence(name)} posters in ${sizes}, from ${from}. Among them ${joinWords(posters.slice(0, 3).map(({ title }) => `“${title}”`))}.`;
}
