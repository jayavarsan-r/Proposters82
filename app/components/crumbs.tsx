import { Link } from 'react-router';
import type { Crumb } from '~/lib/page-meta';
import styles from './crumbs.module.css';

/** The pages above this one. The page itself is its headline. */
export function Crumbs({ trail }: { trail: readonly Crumb[] }) {
  return (
    <nav aria-label="Where you are" className={styles.crumbs}>
      <ol>
        {trail.map(({ name, to }) => (
          <li key={to}>
            <Link to={to}>{name}</Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
