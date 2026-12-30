import { isbot } from 'isbot';
import { renderToReadableStream } from 'react-dom/server';
import { ServerRouter, type EntryContext, type HandleDataRequestFunction } from 'react-router';
import { contentPolicy } from './config/content-policy';
import { env } from './config/env.server';
import { NonceContext } from './lib/nonce';

/** How long a page may wait for its data. */
export const streamTimeout = 5_000;

const isPortal = (request: Request) => /^\/admin(\/|\.|$)/.test(new URL(request.url).pathname);
/** Orders have names in them, so no browser or server on the way keeps a copy. */
const keepPrivate = (headers: Headers) => headers.set('Cache-Control', 'private, no-store');

/** Only what every JavaScript server knows, so it runs on any host. */
export default async function handleRequest(request: Request, status: number, headers: Headers, context: EntryContext) {
  headers.set('Content-Type', 'text/html; charset=utf-8');
  let nonce: string | undefined;
  if (isPortal(request)) {
    nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    keepPrivate(headers);
    // The dev server writes scripts of its own into the page
    if (!import.meta.env.DEV) headers.set('Content-Security-Policy', contentPolicy({ store: storeOf(), nonce }));
  }
  if (request.method === 'HEAD') return new Response(null, { status, headers });

  let answer = status;
  const page = await renderToReadableStream(
    <NonceContext value={nonce}>
      <ServerRouter context={context} url={request.url} {...(nonce && { nonce })} />
    </NonceContext>,
    {
      ...(nonce && { nonce }),
      signal: AbortSignal.timeout(streamTimeout + 1000),
      onError(error) {
        answer = 500;
        console.error(error);
      },
    },
  );
  // Search engines get the page in one piece
  if (isbot(request.headers.get('User-Agent'))) await page.allReady;
  return new Response(page, { status: answer, headers });
}

export const handleDataRequest: HandleDataRequestFunction = (response, { request }) => {
  if (isPortal(request)) keepPrivate(response.headers);
  return response;
};

const storeOf = () => (env.APP_MODE === 'live' ? new URL(env.SUPABASE_URL).origin : null);
