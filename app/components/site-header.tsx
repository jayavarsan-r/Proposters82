import { Link, useLocation } from 'react-router';
import { SearchIcon } from './icons';
import styles from './site-header.module.css';

export function SiteHeader({ demo }: { demo: boolean }) {
  const onWall = useLocation().pathname === '/';
  return (
    <header className={styles.header} data-on-wall={onWall || undefined}>
      <div className={styles.brand}>
        <Link to="/" className={styles.wordmark}>
          Pro Posters
        </Link>
        {demo && <span className={styles.demo}>Demo data</span>}
      </div>
      <nav aria-label="Main" className={styles.nav}>
        <Link to="/shop" className={styles.wide}>
          Shop
        </Link>
        <Link to="/wall" className={styles.wide}>
          Build a wall
        </Link>
        <Link to="/customize" className={styles.wide}>
          Your photos
        </Link>
        <Link to="/shop" aria-label="Search prints" className={styles.search}>
          <SearchIcon />
        </Link>
        <Link to="/cart">Bag 0</Link>
      </nav>
    </header>
  );
}
