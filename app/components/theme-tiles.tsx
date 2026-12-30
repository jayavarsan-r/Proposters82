import { Link } from 'react-router';
import type { Collection, Product } from '~/domain/catalogue';
import styles from './theme-tiles.module.css';

export interface Theme {
  slug: string;
  name: string;
  count: number;
  /** The first poster of the theme. */
  cover: string;
}

/** Every collection that is not a star, with a poster to show for it. */
export function toThemes(collections: readonly Collection[], products: readonly Product[]): Theme[] {
  return collections
    .filter(({ star }) => !star)
    .map(({ slug, name }) => {
      const inside = products.filter((product) => product.collections.includes(slug));
      return { slug, name, count: inside.length, cover: inside[0]?.image ?? '' };
    });
}

export function ThemeTiles({ themes }: { themes: readonly Theme[] }) {
  return (
    <ul className={styles.tiles}>
      {themes.map(({ slug, name, count, cover }) => (
        <li key={slug}>
          <Link to={`/collections/${slug}`} prefetch="intent">
            <span className={styles.picture}>
              <img src={cover} alt="" loading="lazy" width="750" height="1061" />
            </span>
            <span className={styles.name}>{name}</span>
            <span className={styles.count}>{count} posters</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
