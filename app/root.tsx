import type { ReactNode } from 'react';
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
import { toTiles } from './components/collection-tiles';
import { SiteFooter } from './components/site-footer';
import { SiteHeader } from './components/site-header';
import { env } from './config/env.server';
import { shopData } from './data/index.server';
import { isListed, visibleCollections } from './domain/catalogue';
import { DEFAULT_PAINT, paintScript } from './lib/paint';
import './styles/base.css';

export const links: Route.LinksFunction = () => [
  { rel: 'preload', href: latinFont, as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' },
  { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
];

export async function loader() {
  const [collections, all, rules] = await Promise.all([shopData.collections(), shopData.products(), shopData.rules()]);
  const products = all.filter(isListed);
  return {
    demo: env.APP_MODE === 'demo',
    siteUrl: env.SITE_URL,
    // What the menu shows. It is on every page, so only what it needs
    menu: {
      total: products.length,
      prices: rules.poster,
      collections: toTiles(visibleCollections(collections, products), products).map(({ slug, name, count, covers }) => ({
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
  // The editor needs the whole screen, so the tabs at the bottom step aside. The owner is not shopping, so
  // the portal has a menu of its own.
  const portal = /^\/admin(\/|$)/.test(pathname);
  const editing = portal || /^\/(wall|customize)\/./.test(pathname);
  return (
    <html lang="en-IN" data-paint={DEFAULT_PAINT} suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        {demo && <meta name="robots" content="noindex, nofollow" />}
        <script dangerouslySetInnerHTML={{ __html: paintScript }} />
        <Meta />
        <Links />
      </head>
      <body data-editing={editing || undefined}>
        {!portal && <SiteHeader demo={demo} menu={data?.menu ?? null} />}
        {children}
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
        <a href="/">Go to the home page</a>
      </p>
    </main>
  );
}
