import type { Collection, Product } from '~/domain/catalogue';
import { sizesToSell, type PosterSize } from '../../domain/sizes';
import { DESIGNS } from './designs';
import printFiles from './print-files.json';

const large = import.meta.glob<string>('/assets/posters/*.jpg', { eager: true, query: '?url', import: 'default' });
const small = import.meta.glob<string>('/assets/posters/small/*.jpg', { eager: true, query: '?url', import: 'default' });

function picture(files: Record<string, string>, path: string): string {
  const url = files[path];
  if (!url) throw new Error(`No picture at ${path}. Run "npm run import-designs"`);
  return url;
}

export const demoCollections: Collection[] = [
  // In shop order. To add one: a line here, and the slug on each design in designs.ts.
  { slug: 'vijay', name: 'Vijay', searchWords: ['thalapathy', 'விஜய்', 'தளபதி'] },
  { slug: 'avengers', name: 'Avengers' },
  { slug: 'dhoni-kohli', name: 'Dhoni & Kohli' },
  { slug: 'cinema', name: 'Tamil cinema', searchWords: ['kollywood', 'film', 'movie'] },
  { slug: 'spider-man', name: 'Spider-Man', searchWords: ['spiderman'] },
  { slug: 'anime', name: 'Anime & games', searchWords: ['manga'] },
  { slug: 'cricket', name: 'Cricket' },
  { slug: 'superheroes', name: 'Superheroes' },
  { slug: 'music', name: 'Music', searchWords: ['songs', 'isai'] },
  { slug: 'hollywood', name: 'Movies & series', searchWords: ['hollywood', 'film', 'series'] },
  { slug: 'football', name: 'Football' },
  { slug: 'motorsport', name: 'Cars & bikes', searchWords: ['motorsport', 'racing'] },
  { slug: 'devotional', name: 'Devotional' },
  { slug: 'quotes', name: 'Quotes', searchWords: ['motivation'] },
];

/** "Loki, Engraved" becomes "loki-engraved". */
const toSlug = (title: string) =>
  title
    .toLowerCase()
    .replace(/[’'.]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

export const demoProducts: Product[] = DESIGNS.map(([files, title, collections, description, words = '']) => {
  const names = files.split(' ');
  const file = names[0]!;
  const image = picture(large, `/assets/posters/${file}.jpg`);
  const pixels: Record<string, number> = printFiles;
  const { sizes, enlarged } = sizesToSell(
    names.map((name) => ({ madeFor: name.slice(0, 2) as PosterSize, pixels: pixels[name] ?? 0 })),
  );
  const sheet = file.startsWith('a4v');
  return {
    slug: toSlug(title),
    // The code names the print file, so an order leads straight to it.
    sku: `PP-${file.toUpperCase()}`,
    title,
    collections: collections.split(' '),
    sizes: sheet ? ['a4'] : sizes,
    ...(!sheet && enlarged.length > 0 && { enlarged }),
    ...(/[wv]$/.test(file) && { wide: true as const }),
    ...(sheet && { sheet: true as const }),
    description,
    searchWords: words.split(' ').filter(Boolean),
    image,
    imageSmall: picture(small, `/assets/posters/small/${file}.jpg`),
    shareImage: image,
  };
});
