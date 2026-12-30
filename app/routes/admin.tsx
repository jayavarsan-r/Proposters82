import { isRouteErrorResponse, Outlet } from 'react-router';
import type { Route } from './+types/admin';
import styles from './admin.module.css';

export const meta: Route.MetaFunction = () => [
  { title: 'Owner portal | Pro Posters' },
  { name: 'robots', content: 'noindex, nofollow' },
];

/** The pages inside check the login themselves: they load at the same time as this one. */
export default function Admin() {
  return (
    <main className={styles.page}>
      <Outlet />
    </main>
  );
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (!isRouteErrorResponse(error) || error.data !== 'demo') throw error;
  return (
    <main className={styles.page}>
      <h1>No login here.</h1>
      <p className={styles.lead}>This is the demo. It saves no orders, so the owner portal opens only in the live shop.</p>
      <a href="/" className="button">Go to the home page</a>
    </main>
  );
}
