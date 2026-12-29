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
  /** Shows the price of this size only, and opens the print in it. */
  size?: PosterSize | null;
}

export function PrintGrid({ products, prices, size = null }: PrintGridProps) {
  const sizes: PosterSize[] = size ? [size] : ['a4', 'a3'];
  return (
    <ul className={styles.grid}>
      {products.map((product) => (
        <li key={product.slug}>
          <Link to={productLink(product.slug, size)} prefetch="intent">
            <span className={styles.paper}>
              <img src={product.image} alt={product.description} loading="lazy" width="210" height="297" />
            </span>
            <span className={styles.title}>
              {product.title} {product.titleTamil && <span lang="ta">{product.titleTamil}</span>}
            </span>
            <span>
              {sizes
                .filter((sold) => product.sizes.includes(sold))
                .map((sold) => `${POSTER_LABEL[sold]} ${formatRupees(prices[sold])}`)
                .join(', ')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
