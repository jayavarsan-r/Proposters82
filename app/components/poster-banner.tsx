import type { ReactNode } from 'react';
import { hangs, type Product } from '~/domain/catalogue';
import type { Crumb } from '~/lib/page-meta';
import { Crumbs } from './crumbs';
import styles from './poster-banner.module.css';
import { PosterFan } from './poster-fan';

interface PosterBannerProps {
  title: string;
  posters: readonly Product[];
  trail: readonly Crumb[];
  /** The main action of the page. */
  children?: ReactNode;
}

/** The dark top of a collection or a topic: its name, and its first posters coming up from the edge. */
export function PosterBanner({ title, posters, trail, children }: PosterBannerProps) {
  const upright = posters.filter(hangs);
  return (
    <div className={`panel ${styles.banner}`}>
      <div>
        <Crumbs trail={trail} />
        <h1>{title}</h1>
        <p className={styles.count}>{posters.length} posters</p>
        {children}
      </div>
      <PosterFan products={upright} eager />
      <img src={upright[0]?.imageSmall} alt="" className={styles.light} />
    </div>
  );
}
