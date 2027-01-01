import { Link } from 'react-router';
import { CollectionTiles, toTiles } from '~/components/collection-tiles';
import { TopicLinks } from '~/components/topic-links';
import { shopData } from '~/data/index.server';
import { openTopics, toLink } from '~/data/topics';
import { visibleCollections } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/collections';
import styles from './collections.module.css';

export async function loader() {
  const [all, products] = await Promise.all([shopData.collections(), shopData.products()]);
  return { tiles: toTiles(visibleCollections(all, products), products), topics: openTopics(products).map(({ topic }) => toLink(topic)) };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  const tiles = loaderData?.tiles ?? [];
  const description = `${tiles.length} poster collections in A3, A4 and A6: ${tiles.slice(0, 9).map(({ name }) => name).join(', ')} and more. Printed in Tamil Nadu.`;
  return pageMeta({
    title: 'Poster collections: films, cricket, anime, cars and more',
    description,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Collections', to: '/collections' }],
    about: (siteUrl) => [listFacts('Poster collections', description, '/collections', tiles.map(({ slug, name }) => ({ name, to: `/collections/${slug}` })), siteUrl)],
  });
};

export default function Collections({ loaderData: { tiles, topics } }: Route.ComponentProps) {
  return (
    <main className={styles.page}>
      <h1>Collections</h1>
      <CollectionTiles tiles={tiles} eager />
      {topics.length > 0 && (
        <section className={styles.topics} aria-labelledby="topics-title">
          <h2 id="topics-title">Looking for somebody?</h2>
          <TopicLinks topics={topics} label="People, teams and styles" />
          <p><Link to="/posters" className="text-link">All posters by name</Link></p>
        </section>
      )}
    </main>
  );
}
