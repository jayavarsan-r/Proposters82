import { useState } from 'react';
import { PackCard } from '~/components/pack-card';
import packStyles from '~/components/pack-card.module.css';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { slotSizes } from '~/domain/walls';
import { isSplit, printsOf } from '~/lib/packs';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { WALL_ROOMS } from '~/lib/rooms';
import type { Route } from './+types/splits';
import styles from './packs.module.css';

export async function loader() {
  const [walls, products, collections, rules] = await Promise.all([
    shopData.walls(),
    shopData.products(),
    shopData.collections(),
    shopData.rules(),
  ]);
  const splits = walls.filter((wall) => isSplit(wall, products));
  return {
    splits,
    prints: products.filter(({ slug }) => splits.some(({ defaultDesigns }) => defaultDesigns.includes(slug))),
    themes: collections.filter(({ slug }) => splits.some(({ theme }) => theme === slug)).map(({ slug, name }) => ({ slug, name })),
    from: Math.min(...splits.map((split) => priceWall(split, slotSizes(split), rules, printsOf(split, products)).total)),
    rules,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Split posters',
    description: `${loaderData?.splits.map(({ name }) => name).join(', ')}. One big picture on several A4 prints that hang side by side.`,
    image: loaderData?.splits[0]?.shareImage,
    siteUrl: findSiteUrl(matches),
  });

export default function Splits({ loaderData: { splits, prints, themes, from, rules } }: Route.ComponentProps) {
  const [theme, setTheme] = useState<string | null>(null);
  const shown = splits.filter((split) => theme === null || split.theme === theme);
  return (
    <main className={styles.page}>
      <h1>Split posters</h1>
      <p className={styles.lead}>
        One big picture on several A4 prints, from {formatRupees(from)}. Hang them side by side with a small gap, and they
        fill the wall like one large poster. The rooms below show the real size.
      </p>
      <div className={styles.themes} role="group" aria-label="Show one collection">
        {[{ slug: null, name: 'All' }, ...themes].map(({ slug, name }) => (
          <button key={name} type="button" aria-pressed={theme === slug} onClick={() => setTheme(slug)}>
            {name}
          </button>
        ))}
      </div>
      <h2 className="visually-hidden">Split posters in a room</h2>
      <p className="visually-hidden" role="status">
        {shown.length} {shown.length === 1 ? 'split poster' : 'split posters'}
      </p>
      <div className={`${packStyles.cards} ${packStyles.rooms}`}>
        {shown.map((split) => (
          // By its place among all of them, so a poster stays in its room when one collection is chosen
          <PackCard key={split.slug} pack={split} products={prints} rules={rules} room={WALL_ROOMS[splits.indexOf(split) % WALL_ROOMS.length]!} />
        ))}
      </div>
    </main>
  );
}
