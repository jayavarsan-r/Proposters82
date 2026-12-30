import { readdirSync, readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

/** What a Supabase project has before our first migration, as far as our SQL uses it. */
const SUPABASE = `
  create role anon nologin;
  create role authenticated nologin;
  create role service_role nologin bypassrls;
  -- Migrations do not run as a superuser there
  create role migrator nologin bypassrls;
  grant anon, authenticated, service_role to migrator;
  grant all on schema public to migrator;
  grant usage on schema public to anon, authenticated, service_role;

  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique, password text);
  create function auth.jwt() returns jsonb language sql stable as
    $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
  create function auth.uid() returns uuid language sql stable as $$ select nullif(auth.jwt() ->> 'sub', '')::uuid $$;
  grant usage on schema auth to anon, authenticated, service_role, migrator;
  grant select, references on auth.users to migrator;

  create schema storage;
  create table storage.buckets (
    id text primary key, name text not null, public boolean, file_size_limit bigint, allowed_mime_types text[]
  );
  create table storage.objects (
    id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, metadata jsonb,
    created_at timestamptz default now(), unique (bucket_id, name)
  );
  alter table storage.buckets enable row level security;
  alter table storage.objects enable row level security;
  grant usage on schema storage to anon, authenticated, service_role, migrator;
  grant all on storage.buckets, storage.objects to anon, authenticated, service_role, migrator;
`;

/** Older projects open every new table and function to visitors. Newer ones open no table to anybody. */
const OPEN_BY_DEFAULT = `
  alter default privileges for role migrator in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges for role migrator in schema public grant all on functions to anon, authenticated, service_role;
`;

export type Role = 'anon' | 'authenticated' | 'service_role';
export interface Claims {
  sub: string;
  aal: 'aal1' | 'aal2';
}

/** An empty database with all our migrations. `openByDefault` is how Supabase projects before 2026 behave. */
export async function openDatabase({ openByDefault = false } = {}) {
  const db = new PGlite();
  await db.exec(SUPABASE + (openByDefault ? OPEN_BY_DEFAULT : ''));
  const folder = 'supabase/migrations';
  for (const file of readdirSync(folder).sort()) {
    await db.exec(`set role migrator; ${readFileSync(`${folder}/${file}`, 'utf8')}; reset role;`);
  }

  /** Runs one statement with somebody's rights, the way Supabase's own API does. */
  const as = <Row>(role: Role, sql: string, params: unknown[] = [], claims?: Claims): Promise<Row[]> =>
    db.transaction(async (tx) => {
      await tx.query(`select set_config('request.jwt.claims', $1, true)`, [JSON.stringify({ role, ...claims })]);
      await tx.exec(`set local role ${role}`);
      return (await tx.query<Row>(sql, params)).rows;
    });

  /** Calls a function by its arguments' names. */
  const call = async (role: Role, name: string, args: Record<string, unknown> = {}, claims?: Claims): Promise<unknown> => {
    if (!/^[a-z_]+$/.test(name)) throw new Error(`No function ${name}`);
    const names = Object.keys(args).filter((arg) => /^p_[a-z_]+$/.test(arg));
    const list = names.map((arg, index) => `${arg} => $${index + 1}`).join(', ');
    const values = names.map((arg) => args[arg]);
    const [row] = await as<{ answer: unknown }>(role, `select public.${name}(${list}) as answer`, values, claims);
    return row?.answer ?? null;
  };

  return { db, as, call };
}
export type Database = Awaited<ReturnType<typeof openDatabase>>;
