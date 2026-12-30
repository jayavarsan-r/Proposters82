import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Claims, Database, Role } from './database';
import { codeFor, newSecret } from './totp';

/**
 * Supabase and Cloudflare for tests, on this computer. The database part is real Postgres with the real
 * migrations and rights. The rest answers like the real services, for the few addresses the shop calls.
 */
export const KEYS = { publishable: 'sb_publishable_stand_in', secret: 'sb_secret_stand_in' } as const;

const SIGNING = 'only for tests';

interface Factor { id: string; user: string; secret: string; status: 'unverified' | 'verified'; factor_type: 'totp' }
interface Reply { status?: number; json?: unknown; bytes?: Uint8Array; headers?: Record<string, string> }

const sign = (text: string) => createHmac('sha256', SIGNING).update(text).digest('base64url');
const writeToken = (claims: object) => {
  const body = `${Buffer.from('{"alg":"HS256"}').toString('base64url')}.${Buffer.from(JSON.stringify(claims)).toString('base64url')}`;
  return `${body}.${sign(body)}`;
};
function readToken(token: string): (Claims & { exp: number }) | null {
  const [head, body, seal] = token.split('.');
  const right = Buffer.from(sign(`${head}.${body}`));
  if (!body || !seal || seal.length !== right.length || !timingSafeEqual(Buffer.from(seal), right)) return null;
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString()) as Claims & { exp: number };
  return claims.exp * 1000 > Date.now() ? claims : null;
}

const refuse = (status: number, code: string): Reply => ({ status, json: { code, error_code: code, message: code } });

export async function startStandIn({ db, as, call }: Database, { port = 0, host = '127.0.0.1' } = {}) {
  const files = new Map<string, { bytes: Buffer; type: string; cache: string }>();
  let builds = 0;
  let down = false;
  const factors: Factor[] = [];
  const refreshTokens = new Map<string, { sub: string; aal: Claims['aal'] }>();
  const usedRobotTokens = new Set<string>();

  const openSession = (sub: string, aal: Claims['aal'], lifetime = 3600): Reply => {
    const refresh = randomUUID();
    refreshTokens.set(refresh, { sub, aal });
    const expires = Math.floor(Date.now() / 1000) + lifetime;
    return {
      json: {
        access_token: writeToken({ sub, aal, role: 'authenticated', exp: expires }),
        token_type: 'bearer', expires_in: lifetime, expires_at: expires, refresh_token: refresh, user: { id: sub },
      },
    };
  };

  async function auth(path: string, method: string, query: URLSearchParams, body: Record<string, string>, who: Claims | null, server: boolean): Promise<Reply> {
    if (path === '/admin/users' && method === 'POST') {
      if (!server) return refuse(401, 'no_authorization');
      const taken = (await db.query('select 1 from auth.users where email = $1', [body.email])).rows.length > 0;
      if (taken) return refuse(422, 'email_exists');
      const { rows } = await db.query<{ id: string }>('insert into auth.users (email, password) values ($1, $2) returning id', [body.email, body.password]);
      return { json: { id: rows[0]!.id, email: body.email } };
    }
    if (path === '/settings') return { json: { disable_signup: true } };
    if (path === '/token' && query.get('grant_type') === 'password') {
      const { rows } = await db.query<{ id: string }>('select id from auth.users where email = $1 and password = $2', [body.email, body.password]);
      return rows[0] ? openSession(rows[0].id, 'aal1') : refuse(400, 'invalid_credentials');
    }
    if (path === '/token' && query.get('grant_type') === 'refresh_token') {
      const known = refreshTokens.get(body.refresh_token ?? '');
      if (!known) return refuse(400, 'refresh_token_not_found');
      refreshTokens.delete(body.refresh_token!);
      return openSession(known.sub, known.aal);
    }
    if (!who) return refuse(401, 'no_authorization');
    const mine = factors.filter(({ user }) => user === who.sub);
    if (path === '/user') return { json: { id: who.sub, factors: mine.map(({ id, status, factor_type }) => ({ id, status, factor_type })) } };
    if (path === '/logout') return { status: 204 };
    if (path === '/factors') {
      if (mine.some(({ status }) => status === 'verified') && who.aal !== 'aal2') return refuse(403, 'insufficient_aal');
      const factor: Factor = { id: randomUUID(), user: who.sub, secret: newSecret(), status: 'unverified', factor_type: 'totp' };
      factors.push(factor);
      const uri = `otpauth://totp/${body.issuer}?secret=${factor.secret}`;
      return { json: { id: factor.id, type: 'totp', totp: { qr_code: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0h4v4H0zM6 0h4v4H6zM0 6h4v4H0z"/></svg>', secret: factor.secret, uri } } };
    }
    const [, id, action] = /^\/factors\/([^/]+)(?:\/(\w+))?$/.exec(path) ?? [];
    const factor = mine.find((one) => one.id === id);
    if (!factor) return refuse(404, 'mfa_factor_not_found');
    if (method === 'DELETE') {
      if (factor.status === 'verified' && who.aal !== 'aal2') return refuse(422, 'insufficient_aal');
      factors.splice(factors.indexOf(factor), 1);
      return { json: { id } };
    }
    if (action === 'challenge') return { json: { id: `challenge-${id}`, type: 'totp', expires_at: Math.floor(Date.now() / 1000) + 300 } };
    const right = [0, -30_000].some((back) => codeFor(factor.secret, Date.now() + back) === body.code);
    if (body.challenge_id !== `challenge-${id}` || !right) return refuse(422, 'mfa_verification_failed');
    factor.status = 'verified';
    return openSession(who.sub, 'aal2');
  }

  /** Puts a file into a bucket, with the bucket's own limits. */
  async function store(place: string, bytes: Buffer, request: IncomingMessage): Promise<Reply> {
    const [bucket] = place.split('/');
    const type = request.headers['content-type'] ?? '';
    const { rows } = await db.query<{ size: string; types: string[] }>('select file_size_limit::text as size, allowed_mime_types as types from storage.buckets where id = $1', [bucket]);
    if (!rows[0]) return refuse(400, 'NoSuchBucket');
    if (bytes.length > Number(rows[0].size)) return refuse(400, 'EntityTooLarge');
    if (!rows[0].types.includes(type)) return refuse(400, 'InvalidMimeType');
    if (files.has(place) && request.headers['x-upsert'] !== 'true') return refuse(400, 'Duplicate');
    files.set(place, { bytes, type, cache: request.headers['cache-control'] ?? 'no-cache' });
    await db.query('insert into storage.objects (bucket_id, name, metadata) values ($1, $2, $3) on conflict (bucket_id, name) do update set metadata = excluded.metadata', [
      bucket, place.slice(bucket!.length + 1), { size: bytes.length, mimetype: type },
    ]);
    return { json: { Key: place } };
  }

  function show(place: string, request: IncomingMessage, headers: Record<string, string> = {}): Reply {
    const file = files.get(place);
    if (!file) return refuse(400, 'NoSuchKey');
    const type = { 'Content-Type': file.type, 'Cache-Control': file.cache, ...headers };
    if (!request.headers.range) return { bytes: file.bytes, headers: type };
    const last = Number(/^bytes=0-(\d+)$/.exec(request.headers.range)?.[1] ?? file.bytes.length - 1);
    const bytes = file.bytes.subarray(0, last + 1);
    return { status: 206, bytes, headers: { ...type, 'Content-Range': `bytes 0-${bytes.length - 1}/${file.bytes.length}` } };
  }

  async function storage(path: string, request: IncomingMessage, query: URLSearchParams, body: Buffer, server: boolean): Promise<Reply> {
    const [, action, place = ''] = /^\/object\/(upload\/sign|sign|public|authenticated|list)\/(.+)$/.exec(path) ?? [];
    const json = () => JSON.parse(body.toString() || '{}') as { prefixes?: string[]; paths?: string[]; expiresIn?: number };

    if (action === 'public') {
      const { rows } = await db.query<{ public: boolean }>('select public from storage.buckets where id = $1', [place.split('/')[0]]);
      return rows[0]?.public ? show(place, request) : refuse(400, 'NoSuchBucket');
    }
    if (action === 'upload/sign' && request.method === 'PUT') {
      return query.get('token') === sign(`upload ${place}`) ? store(place, body, request) : refuse(400, 'InvalidJWT');
    }
    if (action === 'sign' && request.method === 'GET') {
      const until = Number(query.get('until'));
      if (query.get('token') !== sign(`view ${place} ${until}`) || until < Date.now()) return refuse(400, 'InvalidJWT');
      const name = query.get('download');
      return show(place, request, name === null ? {} : { 'Content-Disposition': `attachment; filename="${name}"` });
    }
    // Everything from here on is for the server's key
    if (!server) return refuse(400, 'AccessDenied');
    if (action === 'upload/sign') return { json: { url: `${path}?token=${sign(`upload ${place}`)}` } };
    if (action === 'sign') {
      const { paths, expiresIn = 0 } = json();
      const until = Date.now() + expiresIn * 1000;
      const link = (one: string) => `/object/sign/${one}?until=${until}&token=${sign(`view ${one} ${until}`)}`;
      if (!paths) return files.has(place) ? { json: { signedURL: link(place) } } : refuse(400, 'NoSuchKey');
      return { json: paths.map((one) => (files.has(`${place}/${one}`)
        ? { path: one, error: null, signedURL: link(`${place}/${one}`) }
        : { path: one, error: 'Either the object does not exist or you do not have access to it', signedURL: null })) };
    }
    if (action === 'list') {
      return { json: [...files.keys()].filter((name) => name.startsWith(`${place}/`)).map((name) => ({ name: name.slice(place.length + 1) })).sort((a, b) => b.name.localeCompare(a.name)) };
    }
    if (action === 'authenticated') return show(place, request);
    const plain = path.replace(/^\/object\//, '');
    if (request.method === 'DELETE') {
      const { prefixes = [] } = json();
      for (const name of prefixes) files.delete(`${plain}/${name}`);
      await db.query('delete from storage.objects where bucket_id = $1 and name = any ($2)', [plain, prefixes]);
      return { json: prefixes.map((name) => ({ name })) };
    }
    return store(plain, body, request);
  }

  async function rest(path: string, body: Record<string, unknown>, role: Role, who: Claims | null): Promise<Reply> {
    try {
      const name = /^\/rpc\/([a-z_]+)$/.exec(path)?.[1];
      if (name) return { json: await call(role, name, body, who ?? undefined) };
      const table = /^\/([a-z_]+)$/.exec(path)?.[1];
      return table ? { json: await as(role, `select * from public.${table} limit 5`, [], who ?? undefined) } : refuse(404, 'PGRST125');
    } catch (error) {
      const code = String((error as { code?: string }).code ?? 'XX000');
      const status = code === '42501' ? (role === 'anon' ? 401 : 403) : code === '23505' ? 409 : code === '42883' ? 404 : 400;
      return { ...refuse(status, code), json: { code, message: (error as Error).message } };
    }
  }

  async function answer(request: IncomingMessage): Promise<Reply> {
    const { pathname, searchParams } = new URL(request.url!, 'http://stand-in');
    const parts: Buffer[] = [];
    for await (const part of request) parts.push(part as Buffer);
    const raw = Buffer.concat(parts);

    if (pathname === '/turnstile/siteverify') {
      const token = new URLSearchParams(raw.toString()).get('response') ?? '';
      // The second one is what Cloudflare's key for trying things out gives
      const success = (token.startsWith('human-') && !usedRobotTokens.has(token)) || token === 'XXXX.DUMMY.TOKEN.XXXX';
      usedRobotTokens.add(token);
      return { json: { success, 'error-codes': success ? [] : ['invalid-input-response'] } };
    }
    // Only for the tests on this computer, not for the phone that tries the shop
    if (pathname.startsWith('/stand-in/') && request.socket.remoteAddress !== request.socket.localAddress) return refuse(403, 'not_here');
    if (pathname === '/stand-in/sql') {
      const { sql, params } = JSON.parse(raw.toString()) as { sql: string; params?: unknown[] };
      return { json: (await db.query(sql, params)).rows };
    }
    // Plays the address that starts a new build of the shop
    if (pathname === '/stand-in/build') return { json: { builds: request.method === 'POST' ? ++builds : builds } };
    // As if nobody had connected an authenticator app yet
    if (pathname === '/stand-in/forget-apps') {
      factors.length = 0;
      return { json: true };
    }
    // From now on nothing of the shop's answers, or it does again
    if (pathname === '/stand-in/down') return { json: (down = searchParams.get('now') === 'yes') };
    if (pathname === '/stand-in/files') return { json: [...files.keys()] };
    // Without a secret: for the app connected last, for people who try the portal by hand
    if (pathname === '/stand-in/code') {
      const secret = searchParams.get('secret') ?? factors.at(-1)?.secret;
      return { json: secret ? codeFor(secret) : 'Press "Connect my app" first, then reload this page.' };
    }

    if (down) return refuse(503, 'down');

    // The signed address is enough for an upload. Everything else needs a key.
    const key = request.headers.apikey;
    const server = key === KEYS.secret;
    if (pathname.startsWith('/storage/v1')) return storage(pathname.slice(11), request, searchParams, raw, server);
    if (!server && key !== KEYS.publishable) return refuse(401, 'no_api_key');
    const bearer = request.headers.authorization?.replace(/^Bearer /, '');
    const who = bearer ? readToken(bearer) : null;
    if (bearer && !who) return refuse(401, 'bad_jwt');
    const body = (raw.length > 0 ? JSON.parse(raw.toString()) : {}) as Record<string, unknown>;
    if (pathname.startsWith('/auth/v1')) return auth(pathname.slice(8), request.method!, searchParams, body as Record<string, string>, who, server);
    if (pathname.startsWith('/rest/v1')) return rest(pathname.slice(8), body, server ? 'service_role' : who ? 'authenticated' : 'anon', who);
    return refuse(404, 'not_found');
  }

  const server = createServer((request, response) => {
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (request.method === 'OPTIONS') {
      response.writeHead(204, cors).end();
      return;
    }
    answer(request)
      .catch((error: Error) => ({ status: 500, json: { code: 'stand_in', message: error.message } }) as Reply)
      .then(({ status = 200, json, bytes, headers }) => {
        response.writeHead(status, { 'Content-Type': 'application/json', ...cors, ...headers });
        response.end(status === 204 ? undefined : (bytes ?? JSON.stringify(json)));
      });
  });
  await new Promise<void>((resolve) => server.listen(port, host, resolve));
  return {
    url: `http://${host}:${(server.address() as AddressInfo).port}`,
    files,
    close: () => new Promise((resolve) => { server.closeAllConnections(); server.close(resolve); }),
  };
}
