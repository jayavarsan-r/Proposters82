import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { hangs, isListed, type Collection, type Product } from '~/domain/catalogue';
import { shopLink, type ShopFilters } from '~/lib/shop-link';
import { NextIcon } from './icons';
import styles from './collection-rail.module.css';

interface CollectionRailProps {
  collections: readonly Collection[];
  products: readonly Product[];
  filters: ShopFilters;
  /** The open collection. None on the page with all posters. */
  current?: string | undefined;
}

/** All collections in one row that moves sideways, each with a poster of it. So 38 of them take no more room than six. */
export function CollectionRail({ collections, products, filters, current }: CollectionRailProps) {
  const row = useRef<HTMLDivElement>(null);

  // The open one is in view, wherever it is in the row. Only the row moves, never the page
  useEffect(() => {
    const open = row.current!.querySelector<HTMLElement>('[aria-current]');
    if (open) row.current!.scrollLeft = open.offsetLeft - (row.current!.clientWidth - open.offsetWidth) / 2;
  }, [current]);

  function move(way: 1 | -1) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.current!.scrollBy({ left: way * row.current!.clientWidth * 0.8, behavior: calm ? 'auto' : 'smooth' });
  }
  const coverOf = (slug: string) => {
    const inside = products.filter((product) => isListed(product) && hangs(product) && product.collections.includes(slug));
    return (inside.find(({ collections: [main] }) => main === slug) ?? inside[0])?.imageSmall;
  };

  return (
    <div className={styles.rail}>
      <nav aria-label="Collections" ref={row} className={styles.row}>
        <Link to={shopLink(filters)} aria-current={current ? undefined : 'page'} className={styles.all}>All</Link>
        {collections.map(({ slug, name }) => (
          <Link key={slug} to={shopLink(filters, slug)} aria-current={slug === current ? 'page' : undefined}>
            <img src={coverOf(slug)} alt="" width="36" height="50" loading="lazy" />
            {name}
          </Link>
        ))}
        <Link to="/collections" className={styles.all}>See all with pictures</Link>
      </nav>
      {/* The keyboard moves the row by its links, so these are only for the mouse */}
      <div className={styles.arrows}>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => move(-1)}><NextIcon /></button>
        <button type="button" tabIndex={-1} aria-hidden="true" onClick={() => move(1)}><NextIcon /></button>
      </div>
    </div>
  );
}
