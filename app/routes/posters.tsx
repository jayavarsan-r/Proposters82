import { Link } from 'react-router';
import { Crumbs } from '~/components/crumbs';
import { TopicLinks } from '~/components/topic-links';
import { shopData } from '~/data/index.server';
import { openTopics, toLink, TOPIC_GROUPS, type TopicGroup } from '~/data/topics';
import { isListed, visibleCollections } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { productLink } from '~/lib/shop-link';
import type { Route } from './+types/posters';
import styles from './posters.module.css';

/** Only names and addresses, so a thousand of them stay a light page. */
export async function loader() {
  const [all, collections] = await Promise.all([shopData.products(), shopData.collections()]);
  const products = all.filter(isListed);
  const open = openTopics(all);
  return {
    total: products.length,
    groups: (Object.keys(TOPIC_GROUPS) as TopicGroup[])
      .map((group) => ({ group, name: TOPIC_GROUPS[group], topics: open.filter(({ topic }) => topic.group === group).map(({ topic }) => toLink(topic)) }))
      .filter(({ topics }) => topics.length > 0),
    // Every poster once, in its main collection
    lists: visibleCollections(collections, products)
      .map(({ slug, name }) => ({
        slug,
        name,
        posters: products.filter((product) => product.collections[0] === slug).map((product) => ({ slug: product.slug, title: product.title })).toSorted((a, b) => a.title.localeCompare(b.title, 'en')),
      }))
      .filter(({ posters }) => posters.length > 0),
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'All posters by name',
    description: `The names of all ${loaderData?.total ?? ''} posters in the shop, by collection: Tamil movies, cricket, anime, superheroes, cars, Formula 1, gods, music and more.`,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Posters', to: '/shop' }, { name: 'By name', to: '/posters' }],
  });

/** A plain list of everything. Search engines find every poster here, and so does a person who knows its name. */
export default function Posters({ loaderData: { total, groups, lists } }: Route.ComponentProps) {
  return (
    <main className={styles.page}>
      <Crumbs trail={[{ name: 'Posters', to: '/shop' }]} />
      <h1>All posters by name</h1>
      <p className={styles.lead}>{total} posters. Pick a person, a team or a style, or look through the names below.</p>
      <div className={styles.groups}>
        {groups.map(({ group, name, topics }) => (
          <div key={group}>
            <h2>{name}</h2>
            <TopicLinks topics={topics} label={name} />
          </div>
        ))}
      </div>
      {lists.map(({ slug, name, posters }) => (
        <section key={slug} className={styles.list} aria-labelledby={`list-${slug}`}>
          <h2 id={`list-${slug}`}><Link to={`/collections/${slug}`}>{name}</Link></h2>
          <ul>
            {posters.map((poster) => <li key={poster.slug}><Link to={productLink(poster.slug)}>{poster.title}</Link></li>)}
          </ul>
        </section>
      ))}
    </main>
  );
}
