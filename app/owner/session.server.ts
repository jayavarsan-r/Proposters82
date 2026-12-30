import { createCookie, data, redirect } from 'react-router';
import { z } from 'zod';
import type { LiveEnv } from '~/config/env';
import { env } from '~/config/env.server';
import { connectSupabase, SupabaseError, type Supabase } from '~/supabase/client.server';
import { OWNER_COOKIE } from './cookie';

const TWO_WEEKS = 14 * 24 * 60 * 60;
const A_MINUTE = 60;

/** Only the server can read it. Supabase signs what is inside, so it needs no seal of ours. */
const sessionCookie = createCookie(OWNER_COOKIE, {
  httpOnly: true,
  secure: env.SITE_URL.startsWith('https:'),
  sameSite: 'lax',
  path: '/',
  maxAge: TWO_WEEKS,
});
const sessionSchema = z.object({ access: z.string(), refresh: z.string(), ends: z.int() });
const answerSchema = z.object({ access_token: z.string(), refresh_token: z.string(), expires_in: z.int() });
const accessSchema = z.enum(['signedOut', 'notInvited', 'needsCode', 'owner']);

const now = () => Math.floor(Date.now() / 1000);

/** The cookie for a session that Supabase just opened. */
export async function keepSession(answer: unknown): Promise<{ token: string; headers: HeadersInit }> {
  const { access_token: access, refresh_token: refresh, expires_in: seconds } = answerSchema.parse(answer);
  return { token: access, headers: { 'Set-Cookie': await sessionCookie.serialize({ access, refresh, ends: now() + seconds }) } };
}
export const forgetSession = async (): Promise<HeadersInit> => ({ 'Set-Cookie': await sessionCookie.serialize('', { maxAge: 0 }) });

/** The demo saves no orders, so it has nothing to log in to. */
export function openPortal(): { supabase: Supabase; env: LiveEnv } {
  if (env.APP_MODE === 'demo') throw data('demo', { status: 404 });
  return { supabase: connectSupabase(env), env };
}

export interface Visitor {
  access: z.infer<typeof accessSchema>;
  token: string;
  /** Goes with every answer: it may hold a renewed session. */
  headers: HeadersInit;
}

/**
 * The parts of a page are loaded side by side, each with the same cookie. A refresh token works once, so they share
 * one renewal. It is kept for a few seconds, for the part that comes a little later.
 */
const renewals = new Map<string, { renewal: ReturnType<typeof keepSession>; until: number }>();
const SHARED_FOR = 15;
function renew(refresh: string, supabase: Supabase) {
  for (const [key, { until }] of renewals) if (until < now()) renewals.delete(key);
  const going = renewals.get(refresh);
  if (going) return going.renewal;
  const renewal = supabase.auth('/token?grant_type=refresh_token', { body: { refresh_token: refresh } }).then(keepSession);
  renewals.set(refresh, { renewal, until: now() + SHARED_FOR });
  return renewal;
}

/** Who is asking. The database decides, each time: this never trusts what the cookie says about itself. */
export async function readVisitor(request: Request, supabase: Supabase): Promise<Visitor> {
  const signedOut = async (): Promise<Visitor> => ({ access: 'signedOut', token: '', headers: await forgetSession() });
  const session = sessionSchema.safeParse(await sessionCookie.parse(request.headers.get('Cookie')).catch(() => null));
  if (!session.success) return { access: 'signedOut', token: '', headers: {} };
  let { access: token } = session.data;
  let headers: HeadersInit = {};
  try {
    if (session.data.ends - A_MINUTE < now()) {
      ({ token, headers } = await renew(session.data.refresh, supabase));
    }
    return { access: accessSchema.parse(await supabase.asOwner(token, 'owner_access')), token, headers };
  } catch (error) {
    if (error instanceof SupabaseError && error.status < 500 && error.status !== 429) return signedOut();
    throw error;
  }
}

/** For every page of the portal. Anyone but an owner who passed both steps is sent to the next step. */
export async function requireOwner(request: Request): Promise<{ supabase: Supabase; token: string; headers: HeadersInit }> {
  const { supabase } = openPortal();
  const { access, token, headers } = await readVisitor(request, supabase);
  if (access === 'needsCode') throw redirect('/admin/code', { headers });
  if (access !== 'owner') throw redirect('/admin/sign-in', { headers });
  return { supabase, token, headers };
}
