import { useState } from 'react';
import { data, Link } from 'react-router';
import packStyles from '~/components/pack-card.module.css';
import { SetGifts } from '~/components/offers';
import { SetCard } from '~/components/set-card';
import { SetListing } from '~/components/set-listing';
import { shopData } from '~/data/index.server';
import { giftPosters } from '~/data/tool-posters';
import { formatRupees, type Paise } from '~/domain/money';
import { quoteBag } from '~/domain/pricing';
import { countSheets, setsLike, sheetsText, toCard } from '~/domain/sets';
import { formatSizeCm } from '~/domain/units';
import { MOST_OF_ONE, useBag } from '~/lib/bag';
import { findSiteUrl, pageMeta, shorten, type Crumb } from '~/lib/page-meta';
import { firstSentence } from '~/lib/page-words';
import { setFacts } from '~/lib/structured-data';
import type { Route } from './+types/set';
import page from './product.module.css';

export async function loader({ params }: Route.LoaderArgs) {
  const [sets, products, rules] = await Promise.all([shopData.sets(), shopData.products(), shopData.rules()]);
  const set = sets.find(({ slug }) => slug === params.slug);
  if (!set) throw data(null, { status: 404 });
  return { set, more: setsLike(set, sets).slice(0, 3).map(toCard), giftPrints: giftPosters(products).slice(0, 7), rules };
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: 'Page not found | Pro Posters' }];
  const { set } = loaderData;
  // The title of a split poster already says what it is
  const name = set.kind === 'collection' ? `${set.title}, ${countSheets(set)} poster wall collection` : set.title;
  return pageMeta({
    title: name,
    description: shorten([firstSentence(set.description), `${sheetsText(set)}, ${formatSizeCm(set)} on the wall, for ${formatRupees(set.price)}.`, 'Printed in Tamil Nadu.']),
    image: set.pictures[0]!.medium,
    siteUrl: findSiteUrl(matches),
    trail: [...trailOf(set), { name: set.title, to: `/sets/${set.slug}` }],
    about: (siteUrl) => [setFacts(set, name, siteUrl)],
  });
};

const trailOf = ({ kind }: { kind: 'split' | 'collection' }): Crumb[] => [kind === 'split' ? { name: 'Split posters', to: '/splits' } : { name: 'Wall collections', to: '/sets' }];

export default function SetPage({ loaderData: { set, more, giftPrints, rules } }: Route.ComponentProps) {
  const list = set.kind === 'split' ? { to: '/splits', name: 'All split posters' } : { to: '/sets', name: 'All wall collections' };
  // What it brings when it is ordered alone. A small set alone may be under the least that we deliver
  const quote = quoteBag([{ kind: 'set', set, quantity: 1 }], 'delivery', rules);
  return (
    <main>
      <SetListing key={set.slug} set={set} rules={rules} trail={trailOf(set)} gifts={<SetGifts quote={quote} rules={rules} posters={giftPrints} />}>
        <AddSet set={set} minimum={quote.blockers.some(({ reason }) => reason === 'belowMinimumOrder') ? rules.delivery.minimumOrder : null} />
      </SetListing>
      {more.length > 0 && (
        <section className="section" aria-labelledby="more-title">
          <div>
            <div className={page.moreHeading}>
              <h2 id="more-title">More like this</h2>
              <Link to={list.to} className="text-link">{list.name}</Link>
            </div>
            <div className={`${packStyles.cards} ${packStyles.rooms}`}>
              {more.map((other) => <SetCard key={other.slug} set={other} rules={rules} />)}
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

/** `minimum` is the least that we deliver, when this set alone is under it. */
function AddSet({ set, minimum }: Pick<Route.ComponentProps['loaderData'], 'set'> & { minimum: Paise | null }) {
  const [added, setAdded] = useState(false);
  const { items, addSet } = useBag();
  const inBag = items.find((item) => item.kind === 'set' && item.set === set.slug);
  const quantity = inBag?.kind === 'set' ? inBag.quantity : 0;
  const full = quantity >= MOST_OF_ONE;
  return (
    <>
      <button type="button" className={`button ${page.add}`} disabled={full} onClick={() => { addSet(set.slug); setAdded(true); }}>
        Add to bag <span>{formatRupees(set.price)}</span>
      </button>
      <div className={page.after}>
        <p role="status">
          {added ? `${quantity > 1 ? `${quantity} × ` : ''}${set.title} in your bag.${full ? ' That is the most of one set we take online.' : ''}`
            : minimum !== null && `We deliver from ${formatRupees(minimum)}. Add something to it, or pick it up at our stall.`}
        </p>
        {added && <div><Link to="/cart" className="text-link">Go to bag</Link></div>}
      </div>
    </>
  );
}
