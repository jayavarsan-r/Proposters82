import { isListed, type Collection, type Product } from '../domain/catalogue';

/**
 * What people type into a search engine: a person, a team, a car, a film or a style. Each one has a page of its own
 * with the posters that name it, in their title or in the owner's search words. So nobody has to guess who is on a
 * poster, and a new poster finds its pages by itself.
 */
export interface Topic {
  slug: string;
  /** Reads well before the word "posters". */
  name: string;
  group: TopicGroup;
  /** Any one of these is enough. Only words that mean nothing else in this shop: "Shelby" is also a car, and "Thala" is Ajith and Dhoni. */
  words: readonly string[];
}

export const TOPIC_GROUPS = {
  stars: 'Tamil stars and music',
  cricket: 'Cricket',
  football: 'Football',
  racing: 'Cars, bikes and racing',
  anime: 'Anime and games',
  heroes: 'Heroes and villains',
  screen: 'Films and series',
  gods: 'Gods',
  styles: 'Styles and places',
} as const;
export type TopicGroup = keyof typeof TOPIC_GROUPS;

/** Fewer than one full row is no page. */
export const LEAST_POSTERS = 4;

const topic = (group: TopicGroup, slug: string, name: string, ...words: string[]): Topic => ({ slug, name, group, words: words.length > 0 ? words : [name] });

export const TOPICS: readonly Topic[] = [
  topic('stars', 'ajith', 'Ajith', 'ajith', 'ajith kumar'),
  topic('stars', 'rajinikanth', 'Rajinikanth', 'rajinikanth', 'rajini'),
  topic('stars', 'kamal-haasan', 'Kamal Haasan', 'kamal haasan', 'kamal'),
  topic('stars', 'suriya', 'Suriya'),
  topic('stars', 'dhanush', 'Dhanush'),
  topic('stars', 'sivakarthikeyan', 'Sivakarthikeyan'),
  topic('stars', 'vijay-sethupathi', 'Vijay Sethupathi', 'vijay sethupathi', 'sethupathi'),
  topic('stars', 'vadivelu', 'Vadivelu'),
  topic('stars', 'keerthy-suresh', 'Keerthy Suresh', 'keerthy suresh', 'keerthy'),
  topic('stars', 'ilaiyaraaja', 'Ilaiyaraaja'),
  topic('stars', 'ar-rahman', 'A.R. Rahman', 'rahman'),
  topic('stars', 'anirudh', 'Anirudh'),
  topic('stars', 'bts', 'BTS'),
  topic('stars', 'blackpink', 'Blackpink'),

  topic('cricket', 'ms-dhoni', 'MS Dhoni', 'dhoni', 'msd'),
  topic('cricket', 'virat-kohli', 'Virat Kohli', 'kohli'),
  topic('cricket', 'rohit-sharma', 'Rohit Sharma', 'rohit'),
  topic('cricket', 'sachin-tendulkar', 'Sachin Tendulkar', 'sachin', 'tendulkar'),
  topic('cricket', 'csk', 'CSK', 'csk', 'chennai super kings'),
  topic('cricket', 'rcb', 'RCB', 'rcb', 'royal challengers'),

  topic('football', 'ronaldo', 'Cristiano Ronaldo', 'ronaldo', 'cr7'),
  topic('football', 'messi', 'Lionel Messi', 'messi'),
  topic('football', 'neymar', 'Neymar'),

  topic('racing', 'ferrari', 'Ferrari'),
  topic('racing', 'porsche', 'Porsche'),
  topic('racing', 'bmw', 'BMW'),
  topic('racing', 'mclaren', 'McLaren'),
  topic('racing', 'red-bull-racing', 'Red Bull Racing', 'red bull'),
  topic('racing', 'ford-mustang', 'Ford Mustang', 'mustang'),
  topic('racing', 'nissan-skyline', 'Nissan Skyline GT-R', 'nissan skyline', 'skyline gt-r', 'skyline r34'),
  topic('racing', 'toyota-supra', 'Toyota Supra', 'supra'),
  topic('racing', 'jdm', 'JDM car', 'jdm'),
  topic('racing', 'ayrton-senna', 'Ayrton Senna', 'senna'),
  topic('racing', 'motogp', 'MotoGP'),

  topic('anime', 'naruto', 'Naruto'),
  topic('anime', 'one-piece', 'One Piece', 'one piece', 'luffy', 'zoro'),
  topic('anime', 'dragon-ball', 'Dragon Ball', 'dragon ball', 'goku', 'vegeta'),
  topic('anime', 'demon-slayer', 'Demon Slayer', 'demon slayer', 'tanjiro'),
  topic('anime', 'jujutsu-kaisen', 'Jujutsu Kaisen', 'jujutsu kaisen', 'jujutsu', 'gojo', 'sukuna'),
  topic('anime', 'attack-on-titan', 'Attack on Titan'),
  topic('anime', 'solo-leveling', 'Solo Leveling'),
  topic('anime', 'death-note', 'Death Note'),
  topic('anime', 'gta', 'GTA', 'gta', 'grand theft auto'),
  topic('anime', 'god-of-war', 'God of War', 'god of war', 'kratos'),

  topic('heroes', 'batman', 'Batman'),
  topic('heroes', 'joker', 'Joker'),
  topic('heroes', 'superman', 'Superman'),
  topic('heroes', 'iron-man', 'Iron Man', 'iron man', 'tony stark'),
  topic('heroes', 'captain-america', 'Captain America'),
  topic('heroes', 'thor', 'Thor'),
  topic('heroes', 'loki', 'Loki'),
  topic('heroes', 'hulk', 'Hulk'),
  topic('heroes', 'wolverine', 'Wolverine'),
  topic('heroes', 'deadpool', 'Deadpool'),
  topic('heroes', 'doctor-doom', 'Doctor Doom'),
  topic('heroes', 'miles-morales', 'Miles Morales'),

  topic('screen', 'peaky-blinders', 'Peaky Blinders', 'peaky blinders', 'thomas shelby', 'tommy shelby'),
  topic('screen', 'breaking-bad', 'Breaking Bad', 'breaking bad', 'heisenberg'),
  topic('screen', 'better-call-saul', 'Better Call Saul'),
  topic('screen', 'money-heist', 'Money Heist'),
  topic('screen', 'stranger-things', 'Stranger Things'),
  topic('screen', 'fight-club', 'Fight Club'),
  topic('screen', 'the-godfather', 'The Godfather', 'godfather'),

  topic('gods', 'murugan', 'Lord Murugan', 'murugan'),
  topic('gods', 'hanuman', 'Lord Hanuman', 'hanuman'),
  topic('gods', 'krishna', 'Lord Krishna', 'krishna'),
  topic('gods', 'shiva', 'Lord Shiva', 'shiva', 'sivan'),
  topic('gods', 'ganesha', 'Lord Ganesha', 'ganesha', 'pillaiyar', 'vinayagar'),

  topic('styles', 'black-and-white', 'Black and white', 'black and white', 'monochrome'),
  topic('styles', 'minimalist', 'Minimalist', 'minimalist', 'minimal'),
  topic('styles', 'vintage', 'Vintage'),
  topic('styles', 'motivational', 'Motivational', 'motivational', 'motivation'),
  topic('styles', 'gym', 'Gym', 'gym', 'bodybuilding'),
  topic('styles', 'boxing', 'Boxing'),
  topic('styles', 'samurai', 'Samurai'),
  topic('styles', 'mount-fuji', 'Mount Fuji'),
  topic('styles', 'koi-fish', 'Koi fish', 'koi'),
  topic('styles', 'mountains', 'Mountain', 'mountains'),
  topic('styles', 'pop-art', 'Pop art'),
  topic('styles', 'sunset', 'Sunset'),
  topic('styles', 'italy', 'Italy'),
  topic('styles', 'astronaut', 'Astronaut'),
  topic('styles', 'cats', 'Cat', 'cat', 'cats'),
];

/** Lower case, and one space for everything that is no letter or number. */
const plain = (text: string) => ` ${text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim()} `;

const named = new WeakMap<Product, string>();
function textOf(product: Product): string {
  let text = named.get(product);
  if (text === undefined) named.set(product, (text = plain([product.title, ...product.searchWords].join(' '))));
  return text;
}
const isAbout = ({ words }: Topic, product: Product) => words.some((word) => textOf(product).includes(plain(word)));

export interface FilledTopic {
  topic: Topic;
  posters: readonly Product[];
}

const filled = new WeakMap<readonly Product[], FilledTopic[]>();

/** The topics with enough posters for a page, each with its posters. Worked out once for every list. */
export function openTopics(products: readonly Product[]): FilledTopic[] {
  let open = filled.get(products);
  if (!open) {
    const sold = products.filter(isListed);
    open = TOPICS.map((topic) => ({ topic, posters: sold.filter((product) => isAbout(topic, product)) })).filter(({ posters }) => posters.length >= LEAST_POSTERS);
    filled.set(products, open);
  }
  return open;
}

/** What a poster is about, the narrowest first: "Naruto" says more than "Vintage". */
export const topicsOf = (product: Product, open: readonly FilledTopic[]): Topic[] =>
  open.filter(({ posters }) => posters.includes(product)).toSorted((a, b) => Number(a.topic.group === 'styles') - Number(b.topic.group === 'styles') || a.posters.length - b.posters.length).map(({ topic }) => topic);

/** The topics that mostly belong to this collection, the biggest first. */
export const topicsIn = ({ slug }: Pick<Collection, 'slug'>, open: readonly FilledTopic[]): Topic[] =>
  open
    .map(({ topic, posters }) => ({ topic, inside: posters.filter(({ collections }) => collections.includes(slug)).length, all: posters.length }))
    .filter(({ inside, all }) => inside >= LEAST_POSTERS && inside >= all / 2)
    .toSorted((a, b) => b.inside - a.inside)
    .map(({ topic }) => topic);

/** What links need. Pages hold no more of a topic than this. */
export const toLink = ({ slug, name }: Topic) => ({ slug, name });
export type TopicLink = ReturnType<typeof toLink>;
