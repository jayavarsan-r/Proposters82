import type { LiveEnv } from '../config/env';

type Settings = Pick<LiveEnv, 'SUPABASE_URL' | 'SUPABASE_PUBLISHABLE_KEY' | 'SUPABASE_SECRET_KEY'>;

const PHOTO_STORE = 'customer-photos';
const PICTURE_STORE = 'design-pictures';
const BACKUP_STORE = 'backups';
/** The name of a picture never changes what it shows, so browsers may keep it for a year. */
const A_YEAR = 'max-age=31536000';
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

  const signUpload = async (store: string, path: string): Promise<string> => {
    const answer = await send('an upload link', `/storage/v1/object/upload/sign/${store}/${path}`, { key: 'secret', body: {} });
    return `${SUPABASE_URL}/storage/v1${((await answer.json()) as { url: string }).url}`;
  };
  const removeFrom = (store: string) => async (paths: readonly string[]) => {
    if (paths.length > 0) await send('deleting files', `/storage/v1/object/${store}`, { method: 'DELETE', key: 'secret', body: { prefixes: paths } });
  };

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
      uploadLink: (path: string) => signUpload(PHOTO_STORE, path),

      /** Addresses that show these photos to anybody who has them, for `seconds`. A photo that is gone has none. */
      async viewLinks(paths: readonly string[], seconds: number): Promise<Map<string, string>> {
        if (paths.length === 0) return new Map();
        const answer = await send('links to photos', `/storage/v1/object/sign/${PHOTO_STORE}`, { key: 'secret', body: { expiresIn: seconds, paths } });
        const links = (await answer.json()) as { path: string; signedURL: string | null }[];
        return new Map(links.flatMap(({ path, signedURL }) => (signedURL ? [[path, `${SUPABASE_URL}/storage/v1${signedURL}`]] : [])));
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

      remove: removeFrom(PHOTO_STORE),
    },

    /** Pictures of designs that were added in the portal. Everybody may see them. */
    pictures: {
      address: (path: string) => `${SUPABASE_URL}/storage/v1/object/public/${PICTURE_STORE}/${path}`,
      uploadLink: (path: string) => signUpload(PICTURE_STORE, path),
      cacheControl: A_YEAR,
      remove: removeFrom(PICTURE_STORE),
    },

    backups: {
      async save(name: string, content: unknown): Promise<void> {
        await send('saving the backup', `/storage/v1/object/${BACKUP_STORE}/${name}`, { key: 'secret', body: content, headers: { 'x-upsert': 'true' } });
      },
      async downloadLink(name: string, seconds: number): Promise<string> {
        const answer = await send('a link to the backup', `/storage/v1/object/sign/${BACKUP_STORE}/${name}`, { key: 'secret', body: { expiresIn: seconds } });
        const { signedURL } = (await answer.json()) as { signedURL: string };
        return `${SUPABASE_URL}/storage/v1${signedURL}&download=${encodeURIComponent(name)}`;
      },
      async list(): Promise<string[]> {
        const answer = await send('the list of backups', `/storage/v1/object/list/${BACKUP_STORE}`, {
          key: 'secret', body: { prefix: '', limit: 100, offset: 0, sortBy: { column: 'name', order: 'desc' } },
        });
        return ((await answer.json()) as { name: string }[]).map(({ name }) => name);
      },
      remove: removeFrom(BACKUP_STORE),
    },
  };
}
export type Supabase = ReturnType<typeof connectSupabase>;
