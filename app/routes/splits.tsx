import { useState } from 'react';
import { PackCard } from '~/components/pack-card';
import packStyles from '~/components/pack-card.module.css';
import { SetCard } from '~/components/set-card';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { toCard } from '~/domain/sets';
import { slotSizes } from '~/domain/walls';
import { isSplit, printsOf } from '~/lib/packs';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { WALL_ROOMS } from '~/lib/rooms';
import type { Route } from './+types/splits';
import styles from './packs.module.css';

export async function loader() {
  const [walls, sets, products, collections, rules] = await Promise.all([
    shopData.walls(),
    shopData.sets(),
    shopData.products(),
    shopData.collections(),
    shopData.rules(),
  ]);
  const splits = walls.filter((wall) => isSplit(wall, products));
  const sold = sets.filter(({ kind }) => kind === 'split').map(toCard);
  const nameOf = (theme: string | undefined) => collections.find(({ slug }) => slug === theme)?.name ?? '';
  return {
    /** With the name of its collection, which the sets below have too. */
    splits: splits.map((split) => ({ split, category: nameOf(split.theme) })),
    sets: sold,
    prints: products.filter(({ slug }) => splits.some(({ defaultDesigns }) => defaultDesigns.includes(slug))),
    themes: [...new Set([...splits.map(({ theme }) => nameOf(theme)), ...sold.map(({ category }) => category)])].filter(Boolean).toSorted(),
    from: Math.min(...splits.map((split) => priceWall(split, slotSizes(split), rules, printsOf(split, products)).total), ...sold.map(({ price }) => price)),
    rules,
  };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) =>
  pageMeta({
    title: 'Split posters',
    description: `${(loaderData?.splits.length ?? 0) + (loaderData?.sets.length ?? 0)} split posters. One big picture on several A4 or A3 prints that hang side by side. Printed in Tamil Nadu.`,
    image: loaderData?.splits[0]?.split.shareImage,
    siteUrl: findSiteUrl(matches),
  });

export default function Splits({ loaderData: { splits, sets, prints, themes, from, rules } }: Route.ComponentProps) {
  const [theme, setTheme] = useState<string | null>(null);
  const isShown = ({ category }: { category: string }) => theme === null || category === theme;
  const shown = splits.filter(isShown);
  const shownSets = sets.filter(isShown);
  const count = shown.length + shownSets.length;
  return (
    <main className={styles.page}>
      <h1>Split posters</h1>
      <p className={styles.lead}>
        One big picture on several A4 or A3 prints, from {formatRupees(from)}. Hang them side by side with a small gap, and they
        fill the wall like one large poster. The rooms below show the real size.
      </p>
      <div className={styles.themes} role="group" aria-label="Show one collection">
        {[null, ...themes].map((one) => (
          <button key={one ?? 'all'} type="button" aria-pressed={theme === one} onClick={() => setTheme(one)}>
            {one ?? 'All'}
          </button>
        ))}
      </div>
      <h2 className="visually-hidden">Split posters in a room</h2>
      <p className="visually-hidden" role="status">
        {count} {count === 1 ? 'split poster' : 'split posters'}
      </p>
      <div className={`${packStyles.cards} ${packStyles.rooms}`}>
        {shown.map(({ split }) => (
          // By its place among all of them, so a poster stays in its room when one collection is chosen
          <PackCard key={split.slug} pack={split} products={prints} rules={rules} room={WALL_ROOMS[splits.findIndex((other) => other.split === split) % WALL_ROOMS.length]!} />
        ))}
        {shownSets.map((set) => <SetCard key={set.slug} set={set} rules={rules} />)}
      </div>
    </main>
  );
}
