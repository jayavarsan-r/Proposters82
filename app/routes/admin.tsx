import { isRouteErrorResponse, Outlet } from 'react-router';
import { BrandMark } from '~/components/brand-mark';
import styles from '~/components/portal/entrance.module.css';
import type { Route } from './+types/admin';

export const meta: Route.MetaFunction = () => [
  { title: 'Owner portal | Pro Posters' },
  { name: 'robots', content: 'noindex, nofollow' },
];

/** The pages inside check the login themselves: they load at the same time as this one. */
export default function Admin() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  if (!isRouteErrorResponse(error) || error.data !== 'demo') throw error;
  return (
    <main className={styles.page}>
      <p className={styles.brand}><BrandMark /> Pro Posters</p>
      <h1>No login here.</h1>
      <p className={styles.lead}>This is the demo. It saves no orders, so the owner portal opens only in the live shop.</p>
      <a href="/" className="button">Go to the home page</a>
    </main>
  );
}
