import { Link } from 'react-router';
import { GUIDES, TOOLS } from '~/data/guides';
import styles from '~/guides/guides.module.css';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/guides';

const DESCRIPTION = 'Free tools and short guides for walls with posters: sizes, layouts, how to hang them, photo quality, and ideas for F1, anime and Tamil movie rooms.';

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: 'Poster guides and free tools',
    description: DESCRIPTION,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Guides and tools', to: '/guides' }],
    about: (siteUrl) => [listFacts('Guides and tools', DESCRIPTION, '/guides', [...GUIDES.map(({ slug, title }) => ({ name: title, to: `/guides/${slug}` })), ...TOOLS.map(({ name, to }) => ({ name, to }))], siteUrl)],
  });

export default function Guides() {
  return (
    <main className={styles.list}>
      <h1>Guides and tools</h1>
      <p className={styles.lead}>Plan your wall before you buy. The tools are free and need no login.</p>
      <h2>Free tools</h2>
      <ul className={styles.cards} data-tone="dark">
        {TOOLS.map(({ to, name, about }) => <li key={to}><Link to={to}><strong>{name}</strong><span>{about}</span></Link></li>)}
      </ul>
      <h2>Guides</h2>
      <ul className={styles.cards}>
        {GUIDES.map(({ slug, title, description }) => <li key={slug}><Link to={`/guides/${slug}`}><strong>{title}</strong><span>{description}</span></Link></li>)}
      </ul>
    </main>
  );
}
