import { Link } from 'react-router';
import { hangs, isListed, type Collection, type Product } from '~/domain/catalogue';
import { NextIcon } from './icons';
import { PosterFan } from './poster-fan';
import styles from './collection-tiles.module.css';

export interface CollectionTile {
  slug: string;
  name: string;
  count: number;
  covers: Pick<Product, 'slug' | 'imageSmall'>[];
}

/** Every collection with its first posters. */
export function toTiles(collections: readonly Collection[], products: readonly Product[]): CollectionTile[] {
  return collections.map(({ slug, name }) => {
    const inside = products.filter((product) => isListed(product) && product.collections.includes(slug));
    // Posters that belong here most come first, so two tiles rarely show the same ones
    const covers = inside.filter(hangs).toSorted((a, b) => Number(b.collections[0] === slug) - Number(a.collections[0] === slug));
    return {
      slug,
      name,
      count: inside.length,
      covers: covers.slice(0, 5).map((product) => ({ slug: product.slug, imageSmall: product.imageSmall })),
    };
  });
}

/** Tiles that fill a grid without holes. The first is the largest. */
export function CollectionTiles({ tiles }: { tiles: readonly CollectionTile[] }) {
  return (
    <ul className={styles.tiles}>
      {tiles.map(({ slug, name, count, covers }) => (
        <li key={slug}>
          <Link to={`/collections/${slug}`} prefetch="intent">
            <span className={styles.name}>{name}</span>
            <span className={styles.count}>{count} posters</span>
            <span className={styles.go}>
              <NextIcon />
            </span>
            <span className={styles.posters}>
              <PosterFan products={covers} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
