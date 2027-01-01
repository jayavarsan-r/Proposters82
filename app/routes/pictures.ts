import { env } from '~/config/env.server';
import { storePath } from '~/domain/picture-address';
import { connectSupabase } from '~/supabase/client.server';
import type { Route } from './+types/pictures';

/** Behind a name there is always the same picture, so browsers and the host keep it for a year. */
const KEEP = 'public, max-age=31536000, s-maxage=31536000, immutable';
const LONGEST_WAIT = 10_000;

const missing = () => new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=0, s-maxage=60' } });

/** A picture of a design or a set from the public store. */
export async function loader({ params: { id, width, name } }: Route.LoaderArgs) {
  const path = storePath(id, width, name);
  if (!path || env.APP_MODE === 'demo') return missing();
  const answer = await fetch(connectSupabase(env).pictures.address(path), { signal: AbortSignal.timeout(LONGEST_WAIT) });
  if (answer.status >= 500) return new Response('Try again', { status: 502, headers: { 'Cache-Control': 'no-store' } });
  if (!answer.ok || !answer.body) return missing();
  const length = answer.headers.get('Content-Length');
  return new Response(answer.body, {
    headers: { 'Content-Type': name.endsWith('.jpg') ? 'image/jpeg' : 'image/webp', 'Cache-Control': KEEP, ...(length && { 'Content-Length': length }) },
  });
}
