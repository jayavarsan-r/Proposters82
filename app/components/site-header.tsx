import { Link, NavLink } from 'react-router';
import { countBag, useBag } from '~/lib/bag';
import { SearchIcon } from './icons';
import styles from './site-header.module.css';

const PAGES = [
  { to: '/shop', label: 'Shop' },
  { to: '/collections', label: 'Collections' },
  { to: '/wall', label: 'Walls' },
  { to: '/customize', label: 'Your photos' },
];

export function SiteHeader({ demo }: { demo: boolean }) {
  const count = useBag(({ items }) => countBag(items));
  return (
    <header className={styles.header}>
      <div className={styles.brand}>
        <Link to="/" className={styles.wordmark}>
          Pro Posters
        </Link>
        {demo && <span className={styles.demo}>Demo</span>}
      </div>
      <nav aria-label="Main" className={styles.nav}>
        {PAGES.map(({ to, label }) => (
          <NavLink key={to} to={to} className={styles.wide}>
            {label}
          </NavLink>
        ))}
        <Link to="/shop" state={{ focusSearch: true }} aria-label="Search posters" className={styles.search}>
          <SearchIcon />
        </Link>
        <Link to="/cart">Bag {count}</Link>
      </nav>
    </header>
  );
}
