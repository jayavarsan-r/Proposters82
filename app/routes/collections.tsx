import { Link } from 'react-router';
import { StarBanner } from '~/components/star-banner';
import { ThemeTiles, toThemes } from '~/components/theme-tiles';
import { shopData } from '~/data/index.server';
import { visibleCollections } from '~/domain/catalogue';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import type { Route } from './+types/collections';
import styles from './collections.module.css';

export async function loader() {
  const [all, products] = await Promise.all([shopData.collections(), shopData.products()]);
  const collections = visibleCollections(all, products);
  return {
    stars: collections.flatMap(({ slug, name, star }) =>
      star ? [{ slug, name, star, count: products.filter((product) => product.collections.includes(slug)).length }] : [],
    ),
    themes: toThemes(collections, products),
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Poster collections',
    description: `${[...(loaderData?.stars ?? []), ...(loaderData?.themes ?? [])].map(({ name }) => name).join(', ')} posters in A3, A4 and A6.`,
    siteUrl: findSiteUrl(matches),
  });

export default function Collections({ loaderData: { stars, themes } }: Route.ComponentProps) {
  return (
    <main>
      <h1 className={styles.title}>Collections</h1>
      {stars.map(({ slug, name, star, count }) => (
        <section key={slug} aria-labelledby={`${slug}-title`}>
          <StarBanner star={star}>
            <h2 id={`${slug}-title`}>{name}</h2>
            <p>{count} posters</p>
            <Link to={`/collections/${slug}`} className="button">
              See {name} posters
            </Link>
          </StarBanner>
        </section>
      ))}
      <section className="section" aria-labelledby="themes-title">
        <div>
          <h2 id="themes-title" className={styles.themes}>
            Themes
          </h2>
          <ThemeTiles themes={themes} />
        </div>
      </section>
    </main>
  );
}
