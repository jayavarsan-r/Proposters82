import { NavLink, useRouteLoaderData } from 'react-router';
import type { SetsLink } from '~/data/menu';
import styles from './set-tabs.module.css';

/** Combo packs, split posters and wall collections are one place with three doors. This is on top of each. */
export function SetTabs() {
  const root = useRouteLoaderData('root') as { menu?: { sets: readonly SetsLink[] } } | undefined;
  const sets = root?.menu?.sets ?? [];
  if (sets.length < 2) return null;
  return (
    <nav aria-label="Packs and sets" className={styles.tabs}>
      {sets.map(({ to, name, count }) => (
        <NavLink key={to} to={to}>
          {name} <span>{count}</span>
        </NavLink>
      ))}
    </nav>
  );
}
