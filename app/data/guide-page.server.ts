import { isListed, visibleCollections, type Product } from '../domain/catalogue';
import { shopData } from './index.server';
import { sizeSamples, toolPosters } from './tool-posters';
import { openTopics, toLink } from './topics';

/** What the guides and the tools are made of: the prices of today, some posters, and which pages there are. */
export async function loadGuideFacts() {
  const [products, collections, rules] = await Promise.all([shopData.products(), shopData.collections(), shopData.rules()]);
  const open = openTopics(products);
  const listed = products.filter(isListed);
  return {
    rules,
    posters: toolPosters(products),
    samples: sizeSamples(products),
    topics: open.map(({ topic }) => toLink(topic)),
    collections: visibleCollections(collections, products).map(({ slug, name }) => ({ slug, name })),
    /** Posters of these topics and collections, some of each in turn. */
    pick(names: readonly string[], most: number): Product[] {
      const lists = names.map((name) => open.find(({ topic }) => topic.slug === name)?.posters ?? listed.filter((product) => product.collections.includes(name)));
      const mixed = Array.from({ length: most }, (_, at) => lists.flatMap((list) => list[at] ?? [])).flat();
      return [...new Set(mixed)].slice(0, most);
    },
  };
}
