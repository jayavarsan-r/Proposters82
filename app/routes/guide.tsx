import { data, Link } from 'react-router';
import { Crumbs } from '~/components/crumbs';
import { PosterFan } from '~/components/poster-fan';
import { PrintGrid } from '~/components/print-grid';
import { loadGuideFacts } from '~/data/guide-page.server';
import { GUIDES } from '~/data/guides';
import { hangs } from '~/domain/catalogue';
import styles from '~/guides/guides.module.css';
import { pagesOf } from '~/guides/parts';
import { TEXTS } from '~/guides/texts';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { articleFacts } from '~/lib/structured-data';
import type { Route } from './+types/guide';

export async function loader({ params }: Route.LoaderArgs) {
  const at = GUIDES.findIndex(({ slug }) => slug === params.slug);
  const guide = GUIDES[at];
  if (!guide) throw data(null, { status: 404 });
  const { pick, ...facts } = await loadGuideFacts();
  const next = [...GUIDES.slice(at + 1), ...GUIDES.slice(0, at)].slice(0, 3);
  return { guide, facts, shown: pick(guide.posters, 8), next: next.map(({ slug, title, description }) => ({ slug, title, description })) };
}

const TRAIL = [{ name: 'Guides and tools', to: '/guides' }];

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { guide, shown } = loaderData;
  const { slug, title, description, written } = guide;
  const path = `/guides/${slug}`;
  return pageMeta({
    title,
    description,
    image: shown[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [...TRAIL, { name: title, to: path }],
    about: (siteUrl) => [articleFacts({ title, description, path, written, image: shown[0]?.image }, siteUrl)],
  });
};

export default function GuidePage({ loaderData: { guide, facts, shown, next } }: Route.ComponentProps) {
  const { answer, Body } = TEXTS[guide.slug]!;
  // Its own posters hang on the walls it draws, and others where those do not reach
  const own = shown.filter(hangs).map(({ slug, imageSmall }) => ({ slug, imageSmall }));
  const known = { rules: facts.rules, posters: [...own, ...facts.posters.filter(({ slug }) => !own.some((one) => one.slug === slug))], pages: pagesOf(facts.topics, facts.collections) };
  return (
    <main>
      <article>
        <header className={`panel ${styles.top}`}>
          <div className={styles.words}>
            <Crumbs trail={TRAIL} />
            <h1>{guide.title}</h1>
            <p>{answer(known)}</p>
          </div>
          <div className={styles.fan}><PosterFan products={shown.filter(hangs)} eager /></div>
        </header>
        <div className={styles.page}>
          <Body facts={known} />
        </div>
      </article>
      <div className={styles.page}>
        {shown.length > 0 && (
          <section aria-labelledby="shown-title" className={styles.more}>
            <h2 id="shown-title">Posters for this</h2>
            <PrintGrid products={shown} prices={facts.rules.poster} />
          </section>
        )}
        <section aria-labelledby="next-title" className={styles.more}>
          <h2 id="next-title">Read next</h2>
          <ul className={styles.cards}>
            {next.map(({ slug, title, description }) => <li key={slug}><Link to={`/guides/${slug}`}><strong>{title}</strong><span>{description}</span></Link></li>)}
          </ul>
        </section>
      </div>
    </main>
  );
}
