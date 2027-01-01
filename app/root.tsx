import { useContext, type ReactNode } from 'react';
import {
  isRouteErrorResponse,
  Links,
  Meta,
  Outlet,
  Scripts,
  ScrollRestoration,
  useLocation,
  useRouteLoaderData,
} from 'react-router';
import latinFont from '@fontsource-variable/instrument-sans/files/instrument-sans-latin-wdth-normal.woff2?url';
import type { Route } from './+types/root';
import { BottomBar } from './components/bottom-bar';
import { biggest, toTiles } from './components/collection-tiles';
import { SiteFooter } from './components/site-footer';
import { SiteHeader } from './components/site-header';
import { contentPolicy } from './config/content-policy';
import { env } from './config/env.server';
import { setsLinks } from './data/menu';
import { shopData } from './data/index.server';
import { isListed, visibleCollections } from './domain/catalogue';
import { NonceContext } from './lib/nonce';
import { DEFAULT_PAINT, paintScript } from './lib/paint';
import './styles/base.css';

export const links: Route.LinksFunction = () => [
  { rel: 'preload', href: latinFont, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
  { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
];

export async function loader() {
  const [collections, all, rules, walls, sets] = await Promise.all([shopData.collections(), shopData.products(), shopData.rules(), shopData.walls(), shopData.sets()]);
  const products = all.filter(isListed);
  const tiles = toTiles(visibleCollections(collections, products), products);
  return {
    demo: env.APP_MODE === 'demo',
    siteUrl: env.SITE_URL,
    /** The public address of the store for photos and pictures. */
    store: env.APP_MODE === 'live' ? new URL(env.SUPABASE_URL).origin : null,
    // What the menu shows. It is on every page, so only what it needs
    menu: {
      total: products.length,
      prices: rules.poster,
      allCollections: tiles.length,
      sets: setsLinks(walls, sets, all, rules),
      collections: biggest(tiles).map(({ slug, name, count, covers }) => ({
        slug,
        name,
        count,
        image: covers[0]?.imageSmall ?? '',
      })),
    },
  };
}

/** Nothing here changes while someone browses, so searching and filtering need no new request. */
export const shouldRevalidate = () => false;

export function Layout({ children }: { children: ReactNode }) {
  // Null when the root loader itself failed. Demo is the safe guess: it stays out of search.
  const data = useRouteLoaderData<typeof loader>('root');
  const demo = data?.demo ?? true;
  const { pathname } = useLocation();
  const nonce = useContext(NonceContext);
  // The editor needs the whole screen, so the tabs at the bottom step aside. The owner is not shopping, so
  // the portal has a menu of its own.
  const portal = /^\/admin(\/|$)/.test(pathname);
  // The build makes each page with a "/" at its end
  const address = `${data?.siteUrl ?? ''}${pathname.replace(/\/$/, '') || '/'}`;
  const editing = portal || /^\/(wall|customize)\/./.test(pathname);
  return (
    <html lang="en-IN" data-paint={DEFAULT_PAINT} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {/* The portal has a stricter one, in a header. The dev server needs more than both allow */}
        {!portal && !import.meta.env.DEV && <meta httpEquiv="Content-Security-Policy" content={contentPolicy({ store: data?.store ?? null })} />}
        {demo && <meta name="robots" content="noindex, nofollow" />}
        {!demo && !portal && (
          <>
            <link rel="canonical" href={address} />
            <meta property="og:url" content={address} />
            {/* Posters may be shown large in image search */}
            <meta name="robots" content="max-image-preview:large" />
          </>
        )}
        <meta property="og:type" content="website" />
        <meta property="og:locale" content="en_IN" />
        <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: paintScript }} />
        <Meta />
        <Links />
      </head>
      <body data-editing={editing || undefined}>
        <a href="#content" className="skip" style={{ top: 10, left: 10 }}>Skip to the page</a>
        {!portal && <SiteHeader demo={demo} menu={data?.menu ?? null} />}
        <div id="content" tabIndex={-1}>{children}</div>
        {!portal && <SiteFooter demo={demo} />}
        {!editing && <BottomBar />}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
  return <Outlet />;
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const missing = isRouteErrorResponse(error) && error.status === 404;
  return (
    <main className="section">
      <h1>{missing ? 'This page does not exist.' : 'Something broke on our side.'}</h1>
      <p style={{ marginTop: 16 }}>
        {missing ? 'The link may be old. ' : 'Reload the page to try again. '}
        <a href="/">Go to the home page</a> or <a href="/contact">write to us</a>.
      </p>
    </main>
  );
}
