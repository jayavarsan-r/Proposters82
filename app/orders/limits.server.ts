import type { LiveEnv } from '~/config/env';
import type { Supabase } from '~/supabase/client.server';
import { visitorAddress } from '../../deploy/vercel/visitor';

/**
 * Many phones in India share one address, so the numbers are generous. They stop a script, not a family.
 */
const LIMITS = {
  order: { most: 40, seconds: 600 },
  finish: { most: 80, seconds: 600 },
  signIn: { most: 10, seconds: 900 },
} as const;

/** The day is part of it, so nobody can be followed from one day to the next. */
async function scramble(text: string, secret: string): Promise<string> {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', bytes.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const day = new Date().toISOString().slice(0, 10);
  const signed = new Uint8Array(await crypto.subtle.sign('HMAC', key, bytes.encode(`${day} ${text}`)));
  return Array.from(signed.subarray(0, 16), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** False when this visitor asked too often. `about` counts something else, such as a login's email. */
export async function mayGoOn(
  kind: keyof typeof LIMITS,
  request: Request,
  supabase: Supabase,
  env: LiveEnv,
  about = visitorAddress(request),
): Promise<boolean> {
  const { most, seconds } = LIMITS[kind];
  const key = `${kind}:${await scramble(about, env.SUPABASE_SECRET_KEY)}`;
  return (await supabase.asServer('allow_request', { p_key: key, p_most: most, p_seconds: seconds })) === true;
}
