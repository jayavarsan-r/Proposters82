import { CollectionTiles, toTiles } from '~/components/collection-tiles';
import { shopData } from '~/data/index.server';
import { visibleCollections } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/collections';
import styles from './collections.module.css';

export async function loader() {
  const [all, products] = await Promise.all([shopData.collections(), shopData.products()]);
  return { tiles: toTiles(visibleCollections(all, products), products) };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Poster collections',
    description: `${loaderData?.tiles.map(({ name }) => name).join(', ')} posters in A3, A4 and A6.`,
    siteUrl: findSiteUrl(matches),
  });

export default function Collections({ loaderData: { tiles } }: Route.ComponentProps) {
  return (
    <main className={styles.page}>
      <h1>Collections</h1>
      <CollectionTiles tiles={tiles} />
    </main>
  );
}
