import { data, Link } from 'react-router';
import { PosterBanner } from '~/components/poster-banner';
import { PrintGrid } from '~/components/print-grid';
import { TopicLinks } from '~/components/topic-links';
import { searchName } from '~/data/collection-words';
import { shopData } from '~/data/index.server';
import { openTopics, toLink, TOPIC_GROUPS } from '~/data/topics';
import { hangs } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { aboutPosters, rangeOf } from '~/lib/page-words';
import { topicPath } from '~/lib/shop-link';
import { listFacts } from '~/lib/structured-data';
import { wallWith } from '~/lib/wall-link';
import type { Route } from './+types/topic';
import styles from './topic.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const [products, collections, walls, rules] = await Promise.all([shopData.products(), shopData.collections(), shopData.walls(), shopData.rules()]);
  const open = openTopics(products);
  const found = open.find(({ topic }) => topic.slug === params.slug);
  if (!found) throw data(null, { status: 404 });
  const { topic, posters } = found;
  // The collection that has most of them
  const inside = (slug: string) => posters.filter((poster) => poster.collections.includes(slug)).length;
  const collection = collections.toSorted((a, b) => inside(b.slug) - inside(a.slug))[0]!;
  return {
    topic: toLink(topic),
    group: TOPIC_GROUPS[topic.group],
    posters: [...posters],
    collection: { slug: collection.slug, name: collection.name, search: searchName(collection), of: inside(collection.slug) },
    near: open.filter((other) => other.topic.group === topic.group && other.topic !== topic).map((other) => toLink(other.topic)),
    wall: wallWith(posters.filter(hangs), walls) ?? null,
    prices: rules.poster,
  };
}

const trailOf = ({ collection }: Route.ComponentProps['loaderData']) => [{ name: 'Posters', to: '/shop' }, { name: collection.name, to: `/collections/${collection.slug}` }];

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { topic, posters, prices } = loaderData;
  const { sizes } = rangeOf(posters, { poster: prices });
  const title = `${topic.name} posters in ${sizes}`;
  const description = `${aboutPosters(topic.name, posters, { poster: prices })} Printed in Tamil Nadu.`;
  return pageMeta({
    title,
    description,
    image: posters[0]!.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [...trailOf(loaderData), { name: topic.name, to: topicPath(topic.slug) }],
    about: (siteUrl) => [listFacts(`${topic.name} posters`, description, topicPath(topic.slug), posters.map(({ slug, title: name }) => ({ name, to: `/product/${slug}` })), siteUrl)],
  });
};

/** All posters of one person, team, film or style. They are few, so there is nothing to filter. */
export default function TopicPage({ loaderData }: Route.ComponentProps) {
  const { topic, group, posters, collection, near, wall, prices } = loaderData;
  return (
    <main>
      <PosterBanner title={topic.name} posters={posters} trail={trailOf(loaderData)}>
        {wall && <Link to={wall} className="button">Build this wall</Link>}
      </PosterBanner>
      <div className={styles.page}>
        <h2 className="visually-hidden">{topic.name} posters</h2>
        <PrintGrid products={posters} prices={prices} first />
        <section className={styles.end} aria-labelledby="end-title">
          <h2 id="end-title">{near.length > 0 ? `More: ${group}` : 'More posters'}</h2>
          <p>{aboutPosters(topic.name, posters, { poster: prices })} We print each one in Tamil Nadu after you order.</p>
          <TopicLinks topics={near} label={group} />
          <p><Link to={`/collections/${collection.slug}`} className="text-link">All {collection.name} posters</Link></p>
        </section>
      </div>
    </main>
  );
}
