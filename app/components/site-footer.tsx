import { Link } from 'react-router';
import styles from './site-footer.module.css';

const LINKS = [
  { to: '/shipping', label: 'Delivery' },
  { to: '/returns', label: 'Returns' },
  { to: '/privacy', label: 'Privacy' },
  { to: '/contact', label: 'Contact' },
];

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <p className={styles.name}>Pro Posters</p>
      <nav aria-label="Help">
        {LINKS.map(({ to, label }) => (
          <Link key={to} to={to}>
            {label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}
