import { Link } from 'react-router';
import type { Product } from '~/domain/catalogue';
import { FINISHED, POSTER_LABEL } from '~/domain/sizes';
import styles from './hang-line.module.css';

/**
 * Posters hung along one line of wall, all at one true scale: an A3 really is twice as wide as an
 * A6. Two prints given together hang one above the other.
 */
export function HangLine({ groups }: { groups: readonly (readonly Product[])[] }) {
  return (
    <ul className={styles.line} aria-label="Some of our posters, drawn to one scale">
      {groups.map((group, index) => (
        <li key={group[0]?.slug}>
          {group.map((product) => {
            const size = product.sizes[0]!;
            return (
              <Link key={product.slug} to={`/product/${product.slug}`} prefetch="intent">
                <img
                  src={product.image}
                  alt={`${product.title}, ${POSTER_LABEL[size]}`}
                  loading={index < 5 ? 'eager' : 'lazy'}
                  width={FINISHED[size].width / 100}
                  height={FINISHED[size].height / 100}
                  style={{ width: `calc(var(--mm) * ${FINISHED[size].width / 100})`, height: 'auto' }}
                />
              </Link>
            );
          })}
        </li>
      ))}
    </ul>
  );
}
