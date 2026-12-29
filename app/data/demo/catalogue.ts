import type { Collection, Product } from '~/domain/catalogue';

const shareImages = import.meta.glob<string>('/assets/demo-share/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** Made by `npm run share-pictures`. Null for a print or wall that is newer than the last run. */
export const shareImage = (slug: string): string | null =>
  shareImages[`/assets/demo-share/${slug}.jpg`] ?? null;

const files = import.meta.glob<string>('/assets/demo-posters/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
});

function artwork(slug: string): string {
  const url = files[`/assets/demo-posters/${slug}.svg`];
  if (!url) throw new Error(`No demo poster file for "${slug}"`);
  return url;
}

export const demoCollections: Collection[] = [
  { slug: 'motorsport', name: 'Motorsport' },
  { slug: 'tamil-lettering', name: 'Tamil Lettering' },
  { slug: 'local-life', name: 'Local Life' },
  { slug: 'nature', name: 'Nature' },
];

type Design = Omit<Product, 'image' | 'shareImage' | 'sizes' | 'sku'>;

/** These two have details that get lost at A6, so they are sold in A3 and A4 only. */
const NOT_IN_A6 = ['lights-out', 'summa'];

const designs: Design[] = [
  {
    slug: 'lights-out',
    title: 'Lights Out',
    collection: 'motorsport',
    description: 'Five rows of start lights on dark blue, turning red one by one',
    searchWords: ['race', 'start', 'racing', 'karting'],
  },
  {
    slug: 'apex',
    title: 'Apex',
    collection: 'motorsport',
    description: 'Thick black, red and blue track curves with a striped kerb on yellow',
    searchWords: ['race', 'track', 'corner', 'bend', 'karting'],
  },
  {
    slug: 'slipstream',
    title: 'Slipstream',
    collection: 'motorsport',
    description: 'Rounded speed lines in blue, red, white and black on pink',
    searchWords: ['race', 'speed', 'wind', 'karting'],
  },
  {
    slug: 'zha',
    title: 'Zha',
    titleTamil: 'ழ',
    collection: 'tamil-lettering',
    description: 'The Tamil letter zha, huge and yellow with a dark shadow, on blue',
    searchWords: ['letter', 'tamil', 'la', 'lha'],
  },
  {
    slug: 'summa',
    title: 'Summa',
    titleTamil: 'சும்மா',
    collection: 'tamil-lettering',
    description: 'The Tamil word summa, “just like that”, written five times, each one wider',
    searchWords: ['chumma', 'just like that', 'tamil'],
  },
  {
    slug: 'polaam',
    title: 'Polaam',
    titleTamil: 'போலாம்',
    collection: 'tamil-lettering',
    description: 'A big pink arrow above the Tamil word polaam, “let’s go”, on red',
    searchWords: ['polam', 'lets go', 'arrow', 'tamil'],
  },
  {
    slug: 'davara',
    title: 'Davara',
    collection: 'local-life',
    description: 'Filter coffee in a tumbler and davara, seen from above on green',
    searchWords: ['coffee', 'kaapi', 'filter', 'degree', 'காபி'],
  },
  {
    slug: 'sikku',
    title: 'Sikku',
    titleTamil: 'சிக்கு',
    collection: 'local-life',
    description: 'Pink kolam loops winding around yellow dots on dark blue',
    searchWords: ['kolam', 'rangoli', 'கோலம்', 'loops'],
  },
  {
    slug: 'marina-545',
    title: 'Marina 5.45',
    collection: 'local-life',
    description: 'A kite and a red sunrise over blue sea at Marina beach',
    searchWords: ['beach', 'chennai', 'sunrise', 'sea', 'மெரினா'],
  },
  {
    slug: 'vaazhai',
    title: 'Vaazhai',
    titleTamil: 'வாழை',
    collection: 'nature',
    description: 'One large banana leaf with dark ribs on pale green',
    searchWords: ['banana', 'leaf', 'vazhai', 'green'],
  },
  {
    slug: 'mayil',
    title: 'Mayil',
    titleTamil: 'மயில்',
    collection: 'nature',
    description: 'Peacock feather eyes in rows on dark green',
    searchWords: ['peacock', 'feather', 'bird'],
  },
  {
    slug: 'kurinji',
    title: 'Kurinji',
    collection: 'nature',
    description: 'Rows of blue kurinji flowers, two of them red, on pale blue',
    searchWords: ['neelakurinji', 'flower', 'குறிஞ்சி', 'hills'],
  },
];

export const demoProducts: Product[] = designs.map((design, index) => ({
  ...design,
  sku: `PP-${String(index + 1).padStart(3, '0')}`,
  sizes: NOT_IN_A6.includes(design.slug) ? ['a3', 'a4'] : ['a3', 'a4', 'a6'],
  image: artwork(design.slug),
  shareImage: shareImage(design.slug),
}));
