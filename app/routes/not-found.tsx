import { data, Link } from 'react-router';
import type { Route } from './+types/not-found';

export const loader = () => data(null, { status: 404 });

export const meta: Route.MetaFunction = () => [{ title: 'Page not found | Pro Posters' }, { name: 'robots', content: 'noindex' }];

export default function NotFound() {
  return (
    <main className="section">
      <h1>This page does not exist.</h1>
      <p style={{ marginBlock: '16px 24px' }}>The link may be old or mistyped.</p>
      <Link to="/shop" className="button">See all posters</Link>
    </main>
  );
}
