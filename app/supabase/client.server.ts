import type { LiveEnv } from '../config/env';

type Settings = Pick<LiveEnv, 'SUPABASE_URL' | 'SUPABASE_PUBLISHABLE_KEY' | 'SUPABASE_SECRET_KEY'>;

const PHOTO_STORE = 'customer-photos';
const LONGEST_WAIT = 10_000;

/** It says what failed and how, and never what was sent: that may be a name or a PIN code. */
export class SupabaseError extends Error {
  readonly status: number;
  /** Postgres or Supabase's own code, such as 23505. */
  readonly code: string | null;
  constructor(what: string, status: number, code: string | null) {
    super(`Supabase refused ${what}: ${status}${code ? ` ${code}` : ''}`);
    this.status = status;
    this.code = code;
  }
}

interface Call {
  method?: 'GET' | 'POST' | 'DELETE';
  key?: 'publishable' | 'secret';
  /** The login of an owner. Without it Supabase sees a visitor, or the server when the key is secret. */
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

/**
 * The few Supabase addresses this shop needs. Its own package needs Node 22 and brings a lot more.
 * The database is only ever reached through the functions in supabase/migrations.
 */
export function connectSupabase({ SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY }: Settings) {
  async function send(what: string, path: string, { method = 'POST', key = 'publishable', token, body, headers }: Call) {
    const response = await fetch(`${SUPABASE_URL}${path}`, {
      method,
      headers: {
        apikey: key === 'secret' ? SUPABASE_SECRET_KEY : SUPABASE_PUBLISHABLE_KEY,
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body !== undefined && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(LONGEST_WAIT),
    });
    if (response.ok) return response;
    const problem = (await response.json().catch(() => null)) as { code?: unknown; error_code?: unknown } | null;
    throw new SupabaseError(what, response.status, String(problem?.error_code ?? problem?.code ?? '') || null);
  }
  const readJson = async (response: Response): Promise<unknown> => (response.status === 204 ? null : response.json());
  const call = async (name: string, args: Record<string, unknown>, who: Call) =>
    readJson(await send(name, `/rest/v1/rpc/${name}`, { ...who, body: args }));

  return {
    /** With no more rights than any visitor. */
    asVisitor: (name: string, args: Record<string, unknown> = {}) => call(name, args, {}),
    /** With every right. Only for the server's own work. */
    asServer: (name: string, args: Record<string, unknown> = {}) => call(name, args, { key: 'secret' }),
    /** With the rights the database gives to this login. */
    asOwner: (token: string, name: string, args: Record<string, unknown> = {}) => call(name, args, { token }),

    /** Supabase's login service. `path` is behind /auth/v1. */
    auth: async (path: string, options: Pick<Call, 'method' | 'token' | 'body'> = {}) =>
      readJson(await send(`login ${path.split('?')[0]!.replace(/[0-9a-f-]{36}/, 'id')}`, `/auth/v1${path}`, options)),

    photos: {
      /** An address that takes one file, once, for two hours. */
      async uploadLink(path: string): Promise<string> {
        const answer = await send('an upload link', `/storage/v1/object/upload/sign/${PHOTO_STORE}/${path}`, { key: 'secret', body: {} });
        return `${SUPABASE_URL}/storage/v1${((await answer.json()) as { url: string }).url}`;
      },

      /** The start of a file and how long all of it is. Null when it is not there. */
      async readStart(path: string, bytes: number): Promise<{ head: Uint8Array; size: number } | null> {
        let answer: Response;
        try {
          answer = await send('a photo', `/storage/v1/object/authenticated/${PHOTO_STORE}/${path}`, {
            method: 'GET', key: 'secret', headers: { Range: `bytes=0-${bytes - 1}` },
          });
        } catch (error) {
          if (error instanceof SupabaseError && (error.status === 404 || error.status === 400)) return null;
          throw error;
        }
        // "bytes 0-65535/2400000", or no such line when the whole file came
        const total = /\/(\d+)$/.exec(answer.headers.get('Content-Range') ?? '')?.[1] ?? answer.headers.get('Content-Length');
        const reader = answer.body!.getReader();
        const head = new Uint8Array(bytes);
        let filled = 0;
        while (filled < bytes) {
          const { done, value } = await reader.read();
          if (done) break;
          head.set(value.subarray(0, bytes - filled), filled);
          filled += Math.min(value.length, bytes - filled);
        }
        await reader.cancel();
        return { head: head.subarray(0, filled), size: Number(total) };
      },

      remove: (paths: readonly string[]) =>
        send('deleting photos', `/storage/v1/object/${PHOTO_STORE}`, { method: 'DELETE', key: 'secret', body: { prefixes: paths } }),
    },
  };
}
export type Supabase = ReturnType<typeof connectSupabase>;
