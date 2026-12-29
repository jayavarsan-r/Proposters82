import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { productLink } from '~/lib/shop-link';
import styles from './print-grid.module.css';

interface PrintGridProps {
  products: readonly Product[];
  prices: ShopRules['poster'];
  /** Shows the price of this size only, and opens the poster in it. */
  size?: PosterSize | null;
}

export function PrintGrid({ products, prices, size = null }: PrintGridProps) {
  return (
    <ul className={styles.grid}>
      {products.map((product) => (
        <li key={product.slug}>
          <Link to={productLink(product.slug, size)} prefetch="intent">
            <span className={styles.paper}>
              <img
                src={product.imageSmall}
                srcSet={`${product.imageSmall} 400w, ${product.image} 750w`}
                sizes="(min-width: 1024px) 23vw, (min-width: 768px) 30vw, 46vw"
                alt={product.description}
                loading="lazy"
                width="210"
                height="297"
              />
            </span>
            <span className={styles.title}>{product.title}</span>
            <span className={styles.price}>
              {(size ? [size] : product.sizes)
                .map((sold) => `${POSTER_LABEL[sold]} ${formatRupees(prices[sold])}`)
                .join(', ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
