import type { Collection, Product } from '~/domain/catalogue';
import { ENLARGE_DPI, FINISHED, sizesToSell, type PosterSize } from '../../domain/sizes';
import { withPictures, type Design } from '../pictures';
import { DESIGNS } from './designs';
import printFiles from './print-files.json';
import { splitDesigns } from './splits';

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

/** Also what `npm run fill-database` puts into an empty database. */
export const demoDesigns: Design[] = [...DESIGNS, ...splitDesigns].map(([files, title, collections, description, words = '']) => {
  const names = files.split(' ');
  const file = names[0]!;
  const pixels: Record<string, number> = printFiles;
  const { sizes, enlarged } = sizesToSell(
    names.map((name) => ({ madeFor: name.slice(0, 2) as PosterSize, pixels: pixels[name] ?? 0 })),
  );
  // Sheets of one big picture: a4v is The Big Picture, a4s are the others
  const sheet = /^a4[vs]/.test(file);
  const soft = sheet && (pixels[file] ?? 0) / (FINISHED.a4.width / 2540) < ENLARGE_DPI;
  return {
    slug: toSlug(title),
    // The code names the print file, so an order leads straight to it.
    sku: `PP-${file.toUpperCase()}`,
    title,
    collections: collections.split(' '),
    sizes: sheet ? ['a4'] : sizes,
    ...(!sheet && enlarged.length > 0 && { enlarged }),
    ...(soft && { enlarged: ['a4' as const] }),
    ...(/[wv]$/.test(file) && { wide: true as const }),
    ...(sheet && { sheet: true as const }),
    description,
    searchWords: words.split(' ').filter(Boolean),
    picture: file,
  };
});

export const demoProducts: Product[] = demoDesigns.map((design) => withPictures(design));
