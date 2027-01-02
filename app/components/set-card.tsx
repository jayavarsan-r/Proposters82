import { useState } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { pricedSingly, type ShopRules } from '~/domain/pricing';
import { countSheets, sheetsText, shortTitle, TIER_LABEL, type SetCard as Card } from '~/domain/sets';
import { formatSizeCm } from '~/domain/units';
import { useBag } from '~/lib/bag';
import { CheckIcon } from './icons';
import { FreeLine } from './offers';
import styles from './pack-card.module.css';

/** A split poster or a wall collection in a list. It is sold as it is, so one tap puts it in the bag. `eager` is for the top of a page. */
export function SetCard({ set, rules, eager = false }: { set: Card; rules: Pick<ShopRules, 'poster' | 'delivery' | 'offers'>; eager?: boolean }) {
  const { slug, kind, tier, image, price } = set;
  const [added, setAdded] = useState(false);
  const addSet = useBag((bag) => bag.addSet);
  const name = shortTitle(set);
  const singly = pricedSingly(set, rules);
  const page = `/sets/${slug}`;
  return (
    <article className={styles.card} aria-labelledby={`set-${slug}`}>
      <Link to={page} prefetch="intent" className={`${styles.picture} ${styles.photo}`} tabIndex={-1} aria-hidden="true">
        <img src={image.small} srcSet={`${image.small} 400w, ${image.medium} 800w`} sizes="(min-width: 900px) 30vw, (min-width: 600px) 46vw, 92vw" alt="" width="400" height="300" {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })} />
        {singly !== null && <span className={styles.saving}>Save {formatRupees(singly - price)}</span>}
      </Link>
      <div className={styles.about}>
        <h3 id={`set-${slug}`}>{name}</h3>
        <p className={styles.price}>
          {singly !== null && <><span className="visually-hidden">Instead of </span><s>{formatRupees(singly)}</s> </>}
          {formatRupees(price)}
        </p>
        <p className={styles.facts}>
          {tier && `${TIER_LABEL[tier]}. `}{kind === 'split' ? `One picture on ${sheetsText(set)}` : sheetsText(set)}, {formatSizeCm(set)}{singly !== null && `. ${countSheets(set)} single posters cost ${formatRupees(singly)}`}
        </p>
        <FreeLine price={price} rules={rules} />
      </div>
      <div className={styles.actions}>
        {added ? (
          <Link to="/cart" className={styles.add} data-added="">
            <CheckIcon />
            Go to bag
          </Link>
        ) : (
          <button type="button" className={styles.add} onClick={() => { addSet(slug); setAdded(true); }}>
            Add to bag<span className="visually-hidden">: {name}</span>
          </button>
        )}
        <Link to={page} prefetch="intent" className={styles.change}>
          See it big<span className="visually-hidden">: {name}</span>
        </Link>
      </div>
      <p role="status" className="visually-hidden">{added && `${name} is in your bag.`}</p>
    </article>
  );
}
