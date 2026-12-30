import type { ReactNode } from 'react';
import type { Collection } from '~/domain/catalogue';
import styles from './star-banner.module.css';
import { StarWall } from './star-wall';

interface StarBannerProps {
  star: NonNullable<Collection['star']>;
  children: ReactNode;
}

/** A painted wall with a star's posters, and words beside it. */
export function StarBanner({ star, children }: StarBannerProps) {
  return (
    <div className={styles.banner}>
      <div className={styles.text}>{children}</div>
      <StarWall star={star} sizes="(min-width: 1024px) 62vw, 100vw" className={styles.wall} />
    </div>
  );
}
