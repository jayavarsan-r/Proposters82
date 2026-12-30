import { useEffect, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees, type Paise } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { useBag } from '~/lib/bag';
import { posterSet } from '~/lib/poster-image';
import { productLink } from '~/lib/shop-link';
import { CheckIcon, PlusIcon } from './icons';
import styles from './print-grid.module.css';

interface PrintGridProps {
  products: readonly Product[];
  prices: ShopRules['poster'];
  /** Shows the price of this size only, opens the poster in it, and adds it with one tap. */
  size?: PosterSize | null;
  /** The first thing on its page, so its first posters load at once. */
  first?: boolean;
}

/** One row on a laptop, two on a phone. */
const AT_ONCE = 4;

export function PrintGrid({ products, prices, size = null, first = false }: PrintGridProps) {
  const priceOf = (product: Product, sold: PosterSize) => product.prices?.[sold] ?? prices[sold];
  return (
    <ul className={styles.grid}>
      {products.map((product, at) => {
        const cheapest = Math.min(...product.sizes.map((sold) => priceOf(product, sold)));
        return (
          <li key={product.slug}>
            <div className={styles.paper} data-wide={product.wide}>
              <img
                src={product.imageSmall}
                srcSet={posterSet(product)}
                // On a phone a little less than it is: the small copy is sharp enough there, and a third of the size
                sizes="(min-width: 1024px) 23vw, (min-width: 768px) 30vw, 34vw"
                alt={product.description}
                {...(first && at < AT_ONCE ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
                width={product.wide ? 297 : 210}
                height={product.wide ? 210 : 297}
              />
            </div>
            <Link to={productLink(product.slug, size)} prefetch="intent" className={styles.title}>
              {product.title}
            </Link>
            <p className={styles.price}>
              {size ? `${POSTER_LABEL[size]} ${formatRupees(priceOf(product, size))}`
              : product.sizes.length > 1 ? `From ${formatRupees(cheapest)}`
              : `${POSTER_LABEL[product.sizes[0]!]} ${formatRupees(cheapest)}`}
            </p>
            <QuickAdd product={product} priceOf={priceOf} size={size} />
          </li>
        );
      })}
    </ul>
  );
}

/** The plus on every poster. With more than one size it asks which one, right on the picture. */
interface QuickAddProps {
  product: Product;
  priceOf: (product: Product, size: PosterSize) => Paise;
  size: PosterSize | null;
}
function QuickAdd({ product, priceOf, size }: QuickAddProps) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<PosterSize | null>(null);
  const addPoster = useBag((bag) => bag.addPoster);
  const only = size ?? (product.sizes.length === 1 ? product.sizes[0]! : null);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), 2500);
    return () => clearTimeout(timer);
  }, [added]);

  function add(wanted: PosterSize) {
    addPoster(product.slug, wanted);
    setOpen(false);
    setAdded(wanted);
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') setOpen(false);
  };

  return (
    <div className={styles.quick}>
      {open && (
        <div className={styles.sizes} role="group" aria-label={`Size of ${product.title}`}>
          {product.sizes.map((option) => (
            <button key={option} type="button" onClick={() => add(option)} onKeyDown={onKeyDown}>
              {POSTER_LABEL[option]} <span>{formatRupees(priceOf(product, option))}</span>
            </button>
          ))}
        </div>
      )}
      <button
        type="button"
        className={styles.plus}
        aria-expanded={only ? undefined : open}
        aria-label={only ? `Add ${product.title} to bag, ${POSTER_LABEL[only]}` : `Add ${product.title} to bag`}
        data-added={added ? '' : undefined}
        data-open={open || undefined}
        onClick={() => (only ? add(only) : setOpen(!open))}
        onKeyDown={onKeyDown}
      >
        {added ? <CheckIcon /> : <PlusIcon />}
      </button>
      <span role="status" className={added ? styles.said : 'visually-hidden'}>
        {added && `${POSTER_LABEL[added]} in your bag`}
      </span>
    </div>
  );
}
