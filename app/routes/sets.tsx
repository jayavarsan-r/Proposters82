import { useState } from 'react';
import { Link } from 'react-router';
import { Further, useFurther } from '~/components/further';
import packStyles from '~/components/pack-card.module.css';
import { SetCard } from '~/components/set-card';
import { SetTabs } from '~/components/set-tabs';
import { shopData } from '~/data/index.server';
import { formatRupees } from '~/domain/money';
import { toCard } from '~/domain/sets';
import { findSiteUrl, pageMeta } from '~/lib/page-meta';
import { listFacts } from '~/lib/structured-data';
import type { Route } from './+types/sets';
import styles from './packs.module.css';

export async function loader() {
  const [all, rules] = await Promise.all([shopData.sets(), shopData.rules()]);
  const sets = all.filter(({ kind }) => kind === 'collection');
  // Small ones first, and of one price the newest first. The shop keeps them in the order they came
  return { sets: sets.toReversed().toSorted((a, b) => a.price - b.price).map(toCard), rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  const sets = loaderData?.sets ?? [];
  const description = `${sets.length} poster sets for a whole wall${sets[0] ? `, from ${formatRupees(sets[0].price)}` : ''}: A3, A4 and A6 posters that belong together, and a guide to hang them. Printed in Tamil Nadu.`;
  return pageMeta({
    title: 'Poster sets for a whole wall',
    description,
    image: sets[0]?.image.medium,
    siteUrl: findSiteUrl(matches),
    trail: [{ name: 'Wall collections', to: '/sets' }],
    about: (siteUrl) => [listFacts('Wall collections', description, '/sets', sets.map(({ slug, title }) => ({ name: title, to: `/sets/${slug}` })), siteUrl)],
  });
};

export default function Sets({ loaderData: { sets, rules } }: Route.ComponentProps) {
  const [theme, setTheme] = useState<string | null>(null);
  const { most, more, restart } = useFurther();
  const shown = sets.filter(({ category }) => theme === null || category === theme);
  const themes = [...new Set(sets.map(({ category }) => category))].toSorted();
  return (
    <main className={styles.page}>
      <SetTabs />
      <h1>Wall collections</h1>
      {sets.length === 0 ? (
        <p className={styles.lead}>There are none in the shop just now. <Link to="/packs">See our combo packs</Link></p>
      ) : (
        <>
          <p className={styles.lead}>
            A whole wall at one price, from {formatRupees(sets[0]!.price)}. The posters in it belong together, and a guide
            shows where each one goes. From {formatRupees(rules.delivery.freeFrom)} the delivery is free.
          </p>
          <div className={styles.themes} role="group" aria-label="Show one theme">
            {[null, ...themes].map((one) => (
              <button key={one ?? 'all'} type="button" aria-pressed={theme === one} onClick={() => { setTheme(one); restart(); }}>{one ?? 'All'}</button>
            ))}
          </div>
          <h2 className="visually-hidden">Collections on a wall</h2>
          <p className="visually-hidden" role="status">{shown.length} {shown.length === 1 ? 'wall collection' : 'wall collections'}</p>
          <div className={`${packStyles.cards} ${packStyles.rooms}`}>
            {shown.slice(0, most).map((set, at) => <SetCard key={set.slug} set={set} rules={rules} eager={at < 2} />)}
          </div>
          <Further most={most} all={shown.length} name="collections" onMore={more} />
        </>
      )}
    </main>
  );
}
