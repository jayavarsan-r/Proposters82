import { z } from 'zod';
import { env } from '~/config/env.server';
import { COUNTED } from '~/lib/count';
import { OWNER_COOKIE } from '~/owner/cookie';
import { connectSupabase } from '~/supabase/client.server';
import type { Route } from './+types/api.count';

const bodySchema = z.object({ event: z.enum(COUNTED), wall: z.string().regex(/^[a-z0-9-]{0,60}$/) });
const MOST_LETTERS = 200;
/** Says the same whether it was counted or not. */
const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });

/** Adds one to today's count. The request itself is not kept and not logged. */
export async function action({ request }: Route.ActionArgs) {
  const text = await request.text();
  if (env.APP_MODE === 'demo' || text.length > MOST_LETTERS) return done();
  // Nor from a page of somebody else
  if (!['same-origin', null].includes(request.headers.get('Sec-Fetch-Site'))) return done();
  // The owner looks at the walls all day, and is no customer
  if (request.headers.get('Cookie')?.includes(`${OWNER_COOKIE}=`)) return done();
  let input: unknown = null;
  try {
    input = JSON.parse(text);
  } catch {
    // The check refuses null
  }
  const body = bodySchema.safeParse(input);
  if (!body.success) return new Response(null, { status: 400 });
  // A count that is lost harms nobody, so it never becomes an error on the page
  await connectSupabase(env).asServer('count_event', { p_event: body.data.event, p_wall: body.data.wall }).catch(() => undefined);
  return done();
}
export const loader = () => new Response(null, { status: 405, headers: { Allow: 'POST' } });
