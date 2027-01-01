import { useState } from 'react';
import { Link } from 'react-router';
import { PackCard } from '~/components/pack-card';
import packStyles from '~/components/pack-card.module.css';
import { SetTabs } from '~/components/set-tabs';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { slotSizes } from '~/domain/walls';
import { isSplit, printsOf } from '~/lib/packs';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/packs';
import styles from './packs.module.css';

export async function loader() {
  const [walls, products, collections, rules] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.collections(),
    shopData.rules(),
  ]);
  const packs = walls.filter((wall) => wall.pack && !isSplit(wall, products));
  return {
    packs,
    prints: products.filter(({ slug }) => packs.some(({ defaultDesigns }) => defaultDesigns.includes(slug))),
    themes: collections.filter(({ slug }) => packs.some(({ theme }) => theme === slug)).map(({ slug, name }) => ({ slug, name })),
    from: Math.min(...packs.map((pack) => priceWall(pack, slotSizes(pack), rules, printsOf(pack, products)).total)),
    rules,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [];
  const { packs, themes, from } = loaderData;
  const description = `${packs.length} poster combos from ${formatRupees(from)}: ${themes.slice(0, 6).map(({ name }) => name).join(', ')} and more. Each is a set at one price, and you can change any poster in it. Printed in Tamil Nadu.`;
  return pageMeta({
    title: 'Poster combo packs for your wall',
    description,
    image: packs[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Combo packs', to: '/packs' }],
    about: (siteUrl) => [listFacts('Combo packs', description, '/packs', packs.map(({ slug, name }) => ({ name, to: `/wall/${slug}` })), siteUrl)],
  });
};

export default function Packs({ loaderData: { packs, prints, themes, from, rules } }: Route.ComponentProps) {
  const [theme, setTheme] = useState<string | null>(null);
  const shown = packs.filter((pack) => theme === null || pack.theme === theme);
  return (
    <main className={styles.page}>
      <SetTabs />
      <h1>Combo packs</h1>
      <p className={styles.lead}>
        Sets that belong together, from {formatRupees(from)}. Pick a size and add one with one tap. Do you want another
        poster in it? Tap “Change it” and swap, add or remove what you like.
      </p>
      <div className={styles.themes} role="group" aria-label="Show one collection">
        {[{ slug: null, name: 'All' }, ...themes].map(({ slug, name }) => (
          <button key={name} type="button" aria-pressed={theme === slug} onClick={() => setTheme(slug)}>
            {name}
          </button>
        ))}
      </div>
      <h2 className="visually-hidden">Packs</h2>
      <p className="visually-hidden" role="status">
        {shown.length} {shown.length === 1 ? 'pack' : 'packs'}
      </p>
      <div className={packStyles.cards}>
        {shown.map((pack, at) => (
          <PackCard key={pack.slug} pack={pack} products={prints} rules={rules} eager={at < 1} />
        ))}
      </div>
      <div className={`panel ${styles.own}`}>
        <h2>Make your own pack</h2>
        <p>Start with an empty wall and add the posters you want. You see the size and the price as you go.</p>
        <Link to="/wall/empty" className="button">
          Start empty
        </Link>
      </div>
    </main>
  );
}
