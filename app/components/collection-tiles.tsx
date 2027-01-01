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

/** The menu and the home page have room for this many. */
const IN_MENU = 14;

/** The collections with the most posters, in the shop's own order. */
export function biggest(tiles: readonly CollectionTile[]): CollectionTile[] {
  const chosen = tiles.toSorted((a, b) => b.count - a.count).slice(0, IN_MENU);
  return tiles.filter((tile) => chosen.includes(tile));
}

/** Tiles that fill a grid without holes. The first is the largest. `eager` is for the top of a page. */
export function CollectionTiles({ tiles, eager = false }: { tiles: readonly CollectionTile[]; eager?: boolean }) {
  return (
    <ul className={styles.tiles}>
      {tiles.map(({ slug, name, count, covers }, at) => (
        <li key={slug}>
          <Link to={`/collections/${slug}`} prefetch="intent">
            <span className={styles.name}>{name}</span>
            <span className={styles.count}>{count} posters</span>
            <span className={styles.go}>
              <NextIcon />
            </span>
            <span className={styles.posters}>
              <PosterFan products={covers} eager={eager && at === 0} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
