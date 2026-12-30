import type { Collection, Product } from '~/domain/catalogue';
import type { PosterSize } from '~/domain/sizes';
import vijayWall from '/assets/collections/vijay-wall.webp?url';
import vijayWallSmall from '/assets/collections/vijay-wall-small.webp?url';
import { DESIGNS } from './designs';

const large = import.meta.glob<string>('/assets/posters/*.jpg', { eager: true, query: '?url', import: 'default' });
const small = import.meta.glob<string>('/assets/posters/small/*.jpg', { eager: true, query: '?url', import: 'default' });

function picture(files: Record<string, string>, path: string): string {
  const url = files[path];
  if (!url) throw new Error(`No picture at ${path}. Run "npm run import-designs"`);
  return url;
}

export const demoCollections: Collection[] = [
  // Stars first. To add one: a line here, a wall picture, and the slug on each design in designs.ts.
  {
    slug: 'vijay',
    name: 'Vijay',
    searchWords: ['thalapathy', 'விஜய்', 'தளபதி'],
    star: {
      wall: vijayWall,
      wallSmall: vijayWallSmall,
      wallDescription:
        'A wall of black and white Vijay posters around one large picture made of six sheets, where he laughs with a hand on his forehead',
    },
  },
  { slug: 'cinema', name: 'Cinema' },
  { slug: 'cricket', name: 'Cricket' },
  { slug: 'superheroes', name: 'Superheroes' },
  { slug: 'motorsport', name: 'Motorsport' },
  { slug: 'anime', name: 'Anime & games' },
  { slug: 'football', name: 'Football' },
  { slug: 'devotional', name: 'Devotional' },
  { slug: 'quotes', name: 'Quotes' },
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
  return {
    slug: toSlug(title),
    // The code names the print file, so an order leads straight to it.
    sku: `PP-${file.toUpperCase()}`,
    title,
    collections: collections.split(' '),
    sizes: names.map((name) => name.slice(0, 2) as PosterSize).sort(),
    description,
    searchWords: words.split(' ').filter(Boolean),
    image,
    imageSmall: picture(small, `/assets/posters/small/${file}.jpg`),
    shareImage: image,
  };
});
