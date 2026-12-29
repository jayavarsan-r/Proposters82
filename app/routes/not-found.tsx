import { data, Link } from 'react-router';
import type { Route } from './+types/not-found';

/** Pages the home page already links to, with the stage that builds each one. */
const COMING: Record<string, number> = {
  wall: 2,
  cart: 2,
  'order-sent': 2,
  shop: 3,
  collections: 3,
  product: 3,
  customize: 5,
  admin: 7,
  shipping: 8,
  returns: 8,
  privacy: 8,
  contact: 8,
};

export function loader({ params }: Route.LoaderArgs) {
  const [section = ''] = (params['*'] ?? '').split('/');
  return data({ stage: Object.hasOwn(COMING, section) ? COMING[section]! : null }, { status: 404 });
}

export const meta: Route.MetaFunction = () => [{ title: 'Page not found | Pro Posters' }];

export default function NotFound({ loaderData: { stage } }: Route.ComponentProps) {
  return (
    <main className="section">
      <h1 style={{ fontSize: 'clamp(56px, 9vw, 112px)', lineHeight: 0.95 }}>
        {stage ? 'Not built yet.' : 'This page does not exist.'}
      </h1>
      <p style={{ marginBlock: 16 }}>
        {stage
          ? `This page arrives in Stage ${stage} of the build.`
          : 'The link may be old or mistyped.'}
      </p>
      <Link to="/" className="tape-button">
        Go to the home page
      </Link>
    </main>
  );
}
