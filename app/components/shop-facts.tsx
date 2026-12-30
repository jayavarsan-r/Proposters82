import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { CheckIcon } from './icons';
import { ParcelRoad } from './parcel-road';
import styles from './shop-facts.module.css';

interface ShopFactsProps {
  total: number;
  rules: ShopRules;
  /** Small pictures. At least 12: they run past in two rows. */
  posters: readonly string[];
  /** Exactly three, for the A6 prints. */
  prints: readonly string[];
}

/** What people want to know first, each with a small moving picture. The pictures add nothing to the words. */
export function ShopFacts({ total, rules, posters, prints }: ShopFactsProps) {
  const half = Math.ceil(posters.length / 2);
  return (
    <ul className={styles.facts} aria-label="How we work">
      <li className={styles.designs}>
        <div className={styles.rows} aria-hidden="true">
          {[posters.slice(0, half), posters.slice(half)].map((row, index) => (
            <div key={index}>
              {/* Twice, so the row can run on without a gap */}
              {[...row, ...row].map((image, at) => (
                <img key={at} src={image} alt="" loading="lazy" />
              ))}
            </div>
          ))}
        </div>
        <p>
          <strong>{total}</strong> designs to pick from
        </p>
      </li>

      <li className={styles.small}>
        <div className={styles.pile} aria-hidden="true">
          {prints.map((image) => (
            <img key={image} src={image} alt="" loading="lazy" />
          ))}
        </div>
        <p>
          <strong>{formatRupees(rules.poster.a6)}</strong> for an A6 print
        </p>
      </li>

      <li className={styles.delivery}>
        <ParcelRoad className={styles.road} />
        <p>
          <strong>{formatRupees(rules.delivery.freeFrom)}</strong> and delivery is free
        </p>
      </li>

      <li className={styles.chat}>
        <div aria-hidden="true">
          <span className={styles.mine}>
            Hi! I’d like 6 posters <CheckIcon />
          </span>
          <span className={styles.theirs}>Confirmed. Pay by UPI</span>
        </div>
        <p>
          <strong>No login</strong> you order on WhatsApp
        </p>
      </li>
    </ul>
  );
}
