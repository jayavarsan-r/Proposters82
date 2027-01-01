import { describe, expect, it } from 'vitest';
import { demoShopData } from '~/data/demo';
import { demoRules } from '~/data/demo/shop';
import { GUIDES, TOOLS } from '~/data/guides';
import { setsLinks } from '~/data/menu';
import { publicPages } from '~/data/public-pages';
import { postersLike } from '~/data/similar';
import { sizeSamples, toolPosters } from '~/data/tool-posters';
import { LEAST_POSTERS, openTopics, TOPICS, topicsIn, topicsOf } from '~/data/topics';
import { isListed, type Product } from '~/domain/catalogue';
import { evenWall, mostThatFit } from '~/domain/even-wall';
import { fileName, pictureAddress, storePath } from '~/domain/picture-address';
import { FINISHED } from '~/domain/sizes';
import { mm } from '~/domain/units';
import { TEXTS } from '~/guides/texts';
import { pageMeta, shorten } from '~/lib/page-meta';
import { aboutPosters, firstSentence, joinWords, posterName, pricesText } from '~/lib/page-words';
import { breadcrumbs, listFacts, posterFacts, shopFacts } from '~/lib/structured-data';

const products = (await demoShopData.products()).filter(isListed);
const like = (part: Partial<Product>): Product => ({ ...products[0]!, searchWords: [], ...part });

describe('the pages of people, teams and styles', () => {
  const open = openTopics(products);

  it('have their own address, and enough posters', () => {
    expect(new Set(TOPICS.map(({ slug }) => slug)).size).toBe(TOPICS.length);
    for (const { slug } of TOPICS) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    expect(open.length).toBeGreaterThan(5);
    for (const { posters } of open) expect(posters.length).toBeGreaterThanOrEqual(LEAST_POSTERS);
  });

  it('take whole words only, so nobody is on a page by accident', () => {
    const named = (title: string, count = LEAST_POSTERS) => openTopics(Array.from({ length: count }, (_, at) => like({ slug: `x-${at}`, title }))).map(({ topic }) => topic.slug);
    expect(named('Kohli at Night')).toContain('virat-kohli');
    expect(named('Kohlistan')).not.toContain('virat-kohli');
    expect(named('Kohli at Night', LEAST_POSTERS - 1)).toEqual([]);
    // "Thala" is two people here, and a skyline is mostly no car
    expect(named('Thala')).toEqual([]);
    expect(named('City Skyline')).not.toContain('nissan-skyline');
  });

  it('are linked from their posters and collections', () => {
    const { topic, posters } = open[0]!;
    expect(topicsOf(posters[0]!, open)).toContain(topic);
    expect(topicsIn({ slug: posters[0]!.collections[0]! }, open)).toContain(topic);
  });

  it('every poster is shown beside some other one', () => {
    const shown = new Set(products.flatMap((product) => postersLike(product, products, open).slice(0, 8)));
    expect(products.filter((product) => !shown.has(product)).map(({ slug }) => slug)).toEqual([]);
  });
});

describe('words for search results', () => {
  it('names a poster with its theme, once', () => {
    expect(posterName({ title: 'Sukuna - Special Grade' }, 'Jujutsu Kaisen')).toBe('Sukuna - Special Grade, Jujutsu Kaisen poster');
    expect(posterName({ title: 'Spider-Man, Leap' }, 'Spider-Man')).toBe('Spider-Man, Leap poster');
    expect(posterName({ title: 'Vel', titleTamil: 'வேல்' })).toBe('Vel வேல் poster');
  });

  it('keeps whole sentences, and always the first', () => {
    expect(shorten(['One.', 'Two.', 'Three.'], 9)).toBe('One. Two.');
    expect(shorten(['A long first one.', 'Two.'], 5)).toBe('A long first one.');
    expect(firstSentence('A car at night. Has a border')).toBe('A car at night.');
    expect(joinWords(['a', 'b', 'c'])).toBe('a, b and c');
  });

  it('takes prices from the rules', () => {
    expect(pricesText(['a3', 'a6'], demoRules)).toBe('A3 ₹99 and A6 ₹20');
    expect(aboutPosters('Anime', products.slice(0, 2), demoRules)).toMatch(/^2 anime posters in .+, from ₹20\. Among them “.+” and “.+”\.$/);
  });
});

describe('facts for search engines', () => {
  const site = 'https://shop.example';

  it('give every size of a poster its own price and address', () => {
    const product = products.find(({ sizes }) => sizes.length === 3)!;
    const facts = posterFacts(product, 'Name', 'About.', demoRules, site) as Record<string, unknown>;
    expect(facts).toMatchObject({ '@type': 'ProductGroup', productGroupID: product.sku, variesBy: 'https://schema.org/size' });
    const sizes = facts.hasVariant as { sku: string; offers: { price: string; priceCurrency: string; url: string } }[];
    expect(sizes.map(({ offers }) => Number(offers.price))).toEqual([99, 79, 20]);
    expect(new Set(sizes.map(({ sku }) => sku)).size).toBe(3);
    expect(new Set(sizes.map(({ offers }) => offers.url)).size).toBe(3);
    for (const { offers } of sizes) expect(offers.url.startsWith(`${site}/product/${product.slug}`)).toBe(true);
    expect(facts.material).toBe('Premium thick board, 300 GSM');
    // We have no reviews, so we claim none
    expect(JSON.stringify(facts)).not.toMatch(/rating|review/i);
  });

  it('say where a page is, and what is in a list', () => {
    expect(breadcrumbs([{ name: 'Posters', to: '/shop' }], site)).toMatchObject({ itemListElement: [{ position: 1, name: 'Home', item: `${site}/` }, { position: 2, name: 'Posters', item: `${site}/shop` }] });
    const list = listFacts('All', 'About', '/x', Array.from({ length: 50 }, (_, at) => ({ name: `${at}`, to: `/${at}` })), site) as { mainEntity: { numberOfItems: number; itemListElement: unknown[] } };
    expect(list.mainEntity.numberOfItems).toBe(50);
    expect(list.mainEntity.itemListElement).toHaveLength(30);
    expect(JSON.stringify(shopFacts(site, { whatsapp: '919876543210', paths: { logo: '/logo.png' } }))).toContain(`${site}/logo.png`);
    expect(shopFacts(site, { whatsapp: null, paths: { logo: '/logo.png' } })[0]).toMatchObject({ sameAs: ['https://www.instagram.com/proposters82/'] });
  });

  it('are left out without the address of the site', () => {
    expect(JSON.stringify(pageMeta({ title: 'A', description: 'B', trail: [{ name: 'C', to: '/c' }] }))).not.toContain('ld+json');
  });
});

describe('addresses of pictures', () => {
  const id = '0f8fad5b-d9cb-469f-a165-70867728950e';

  it('hold the name of the poster, and lead back to the store', () => {
    const address = pictureAddress(`${id}/800.webp`, fileName('Sukuna – Special Grade, poster'));
    expect(address).toBe(`/pictures/${id}/800/sukuna-special-grade-poster.webp`);
    expect(storePath(id, '800', 'sukuna-special-grade-poster.webp')).toBe(`${id}/800.webp`);
    expect(fileName('வேல்')).toBe('poster');
  });

  it.each([[id, '900', 'a.webp'], ['..', '800', 'a.webp'], [id, '800', '../a.webp'], [id, '800', 'a.png'], [`${id}/x`, '800', 'a.webp']])('open nothing else: %s %s %s', (...parts) => {
    expect(storePath(...parts)).toBeNull();
  });
});

describe('guides and tools', () => {
  it('every guide has its text, and links to real pages', async () => {
    expect(Object.keys(TEXTS).toSorted()).toEqual(GUIDES.map(({ slug }) => slug).toSorted());
    const pages = await publicPages(demoShopData);
    for (const { to } of TOOLS) expect(pages).toContain(to);
    for (const { slug } of GUIDES) expect(pages).toContain(`/guides/${slug}`);
    const collections = (await demoShopData.collections()).map(({ slug }) => slug);
    const known = [...TOPICS.map(({ slug }) => slug), ...collections];
    for (const { posters, description } of GUIDES) {
      expect(known.filter((slug) => posters.includes(slug)).length).toBeGreaterThan(0);
      expect(description.length).toBeLessThanOrEqual(165);
    }
  });

  it('even rows stay inside their place, and hang apart', () => {
    for (const over of ['desk', 'bed', 'sofa', 'door'] as const) {
      for (const paper of [FINISHED.a3, FINISHED.a4, FINISHED.a6, FINISHED.card, FINISHED.stripWide]) {
        const width = mm(900);
        const most = mostThatFit(paper, over, width, 4000);
        expect(evenWall(paper, most + 1, over, width, 4000)).toBeNull();
        for (const count of [1, 2, 3, 5, most].filter((one) => one <= most)) {
          const wall = evenWall(paper, count, over, width, 4000)!;
          expect(wall.places).toHaveLength(count);
          const inside = wall.places.every(({ x, y }) => Math.min(x, y, wall.space.width - x - paper.width, wall.space.height - y - paper.height) >= 0);
          const apart = wall.places.every((one, at) =>
            wall.places.slice(at + 1).every((other) => Math.abs(one.x - other.x) >= paper.width + 4000 || Math.abs(one.y - other.y) >= paper.height + 4000),
          );
          expect({ inside, apart }, `${count} over a ${over}`).toEqual({ inside: true, apart: true });
        }
      }
    }
    // Three A4 above a desk hang in a row
    expect(evenWall(FINISHED.a4, 3, 'desk', mm(900), 4000)).toMatchObject({ columns: 3, rows: 1, size: { width: 71000, height: 29700 } });
  });

  it('show posters that come in every size', () => {
    const shown = toolPosters(products);
    expect(shown.length).toBeGreaterThanOrEqual(12);
    for (const { slug } of shown) expect(products.find((product) => product.slug === slug)?.sizes).toHaveLength(3);
    expect(Object.values(sizeSamples(products)).every(Boolean)).toBe(true);
  });
});

it('the menu counts what the three pages show', async () => {
  const [walls, sets] = await Promise.all([demoShopData.walls(), demoShopData.sets()]);
  const links = setsLinks(walls, sets, products, demoRules);
  expect(links.map(({ to }) => to)).toEqual(['/packs', '/splits', '/sets']);
  expect(links[2]).toMatchObject({ count: sets.filter(({ kind }) => kind === 'collection').length });
  for (const { from, images } of links) {
    expect(from).toBeGreaterThan(0);
    expect(images.length).toBeGreaterThan(0);
  }
  expect(setsLinks([], [], products, demoRules)).toEqual([]);
});
