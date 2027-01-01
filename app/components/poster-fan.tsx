import type { CSSProperties } from 'react';
import type { Product } from '~/domain/catalogue';
import styles from './poster-fan.module.css';

/** Up to five posters, spread like a hand of cards. Decorative: the text beside it says what they are. `eager` is for the top of a page. */
export function PosterFan({ products, eager = false }: { products: readonly Pick<Product, 'slug' | 'imageSmall'>[]; eager?: boolean }) {
  const shown = products.slice(0, 5);
  return (
    <div className={styles.fan} aria-hidden="true">
      {shown.map(({ slug, imageSmall }, index) => (
        <img
          key={slug}
          src={imageSmall}
          alt=""
          width="400"
          height="566"
          {...(eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
          // -1 at the left end, 0 in the middle, 1 at the right end
          style={{ '--at': index - (shown.length - 1) / 2, zIndex: shown.length - Math.abs(index - (shown.length - 1) / 2) * 2 } as CSSProperties}
        />
      ))}
    </div>
  );
}
