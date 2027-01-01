import { beforeAll, describe, expect, it } from 'vitest';
import { demoCollections, demoDesigns } from '~/data/demo/catalogue';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { openDatabase, type Claims, type Database } from '../stand-in/database';

const PUBLIC_TABLES = ['bundles', 'collections', 'products', 'variants', 'wall_versions', 'walls'];
const VISITOR_FUNCTIONS = ['shop_bundles', 'shop_catalogue'];
/** Each of these asks `owner_access()` before it does anything, except the first four, which are for every login. */
const OWNER_FUNCTIONS = {
  is_owner: null, owner_access: null, shop_bundles: null, shop_catalogue: null,
  add_proof: '$1, $1, $2', all_bundles: '', all_designs: '', all_settings: '', all_walls: '', approve_proof: '$1', archive_wall: '$1', delete_design: '$1',
  drop_wall_draft: '$1', expect_photo: '$1, 1, 1, 1', find_orders: '', money_report: '',
  move_order: `$1, 'received', 'quoted'`, note_build: '', note_sending: `$1, '', '', 0, 0`, portal_state: '', price_bundles: 'array[$1]::uuid[], 100', price_order: '$1, 1, 1, 1', print_again: '$1',
  print_queue: '', publish_wall: '$1', read_design: '$1', read_expected_photo: '$1', read_order: `'PP-7K2M9Q'`,
  record_payment: `$1, $1, 'payment', 1, 'upi', '2026-12-30'`, save_bundle_words: `$1, 'New', 'New', '{}'`, save_collection: `null, 'New', '{}'`, save_design: '$2', save_print_files: '$2',
  save_print_run: `$1, '{}', $2`, save_settings: '$2', save_wall: `$1, 'NEW', $2`, set_bundle_status: `array[$1]::uuid[], 'draft'`, set_design_status: `array[$1]::uuid[], 'draft'`,
  today_board: '', use_photo: '$1, $1', void_payment: '$1', wall_report: '', write_note: `$1, ''`,
} as const;

const ANY_ID = '00000000-0000-4000-8000-000000000009';

// Older Supabase projects open new tables and functions to everybody, newer ones do not. Both must be safe.
describe.each([{ openByDefault: true }, { openByDefault: false }])('access rules, %o', ({ openByDefault }) => {
  let database: Database;
  let owner: Claims;
  let stranger: Claims;
  let tables: string[];

  beforeAll(async () => {
    database = await openDatabase({ openByDefault });
    const { db, call } = database;
    await call('service_role', 'add_catalogue', {
      p_catalogue: { collections: demoCollections.slice(0, 2), products: demoDesigns.slice(0, 3), walls: demoWalls.slice(0, 2), rules: demoRules },
    });
    await db.query(`update public.products set status = 'draft' where place = 2`);
    await db.query(`update public.walls set status = 'archived' where place = 2`);
    await db.query(`insert into public.wall_versions select wall_id, 2, name, rows, default_gap, set_saving, default_designs from public.wall_versions`);
    await db.query(`insert into public.wall_versions select wall_id, 3, name, rows, default_gap, set_saving, default_designs from public.wall_versions where version = 2`);
    await db.query(`update public.walls set version = 2`);
    await db.exec(`
      insert into auth.users (email) values ('owner@example.com'), ('stranger@example.com');
      insert into public.checkout_sessions (id, request) values ('00000000-0000-4000-8000-000000000001', '{}');
      insert into public.orders (id, reference, checkout_id, handover, first_name, prints, total, quote_needed, photos, message)
        values (gen_random_uuid(), 'PP-7K2M9Q', '00000000-0000-4000-8000-000000000001', 'pickup', 'Kavya', 24900, 24900, false, 'none', 'Hi');
      insert into public.order_events (order_id, actor, event) select id, 'customer', 'saved' from public.orders;
      insert into public.assets (photo, path, bytes, width, height) values ('a', 'a.jpg', 1, 1, 1);
      insert into public.pin_codes values ('600001', 'Tamil Nadu');
      insert into storage.objects (bucket_id, name, metadata) values ('customer-photos', 'a.jpg', '{"size": 1234}');
    `);
    expect(await call('service_role', 'add_owner', { p_email: 'Owner@example.com' })).toBe(true);
    const ids = (await db.query<{ id: string }>('select id from auth.users order by email')).rows.map(({ id }) => id);
    owner = { sub: ids[0]!, aal: 'aal2' };
    stranger = { sub: ids[1]!, aal: 'aal2' };
    tables = (await db.query<{ name: string }>(`select tablename as name from pg_tables where schemaname = 'public' order by 1`)).rows.map(({ name }) => name);
  }, 60_000);

  const count = async (role: 'anon' | 'authenticated', table: string, claims?: Claims) =>
    Number((await database.as<{ count: string }>(role, `select count(*) from ${table}`, [], claims))[0]!.count);

  it('has row-level security on every table', async () => {
    const { rows } = await database.db.query(`select relname from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity`);
    expect(rows).toEqual([]);
    expect(tables.length).toBeGreaterThan(14);
  });

  // Supabase refuses such a statement on its API ("safeupdate"). PGlite does not, so nothing else here would notice.
  it('never changes or deletes rows without saying which', async () => {
    const { rows } = await database.db.query<{ name: string; body: string }>(`select proname as name, prosrc as body from pg_proc where pronamespace = 'public'::regnamespace`);
    const changes = rows.flatMap(({ name, body }) => body.replace(/--.*$/gm, '').split(';').filter((part) => /\b(update|delete\s+from)\s+public\./i.test(part)).map((part) => ({ name, part })));
    expect(changes.length).toBeGreaterThan(20);
    expect(changes.filter(({ part }) => !/\bwhere\b/i.test(part)).map(({ name }) => name)).toEqual([]);
  });

  it('shows visitors the published catalogue, and refuses them every other table', async () => {
    for (const table of tables) {
      if (PUBLIC_TABLES.includes(table)) await count('anon', `public.${table}`);
      else await expect(count('anon', `public.${table}`), table).rejects.toThrow('permission denied');
    }
    expect(await count('anon', 'public.products')).toBe(2);
    expect(await count('anon', 'public.walls')).toBe(1);
    // The older version is what an old link shows. The one after the live one is not out yet.
    expect(await count('anon', 'public.wall_versions')).toBe(2);
    const sizes = await database.as<{ size: string }>('anon', `select v.size from public.variants v left join public.products p on p.id = v.product_id where p.id is null`);
    expect(sizes).toEqual([]);
  });

  it('lets nobody but the server write', async () => {
    for (const table of tables) {
      for (const [role, claims] of [['anon', undefined], ['authenticated', owner]] as const) {
        await expect(database.as(role, `delete from public.${table}`, [], claims), `${role} ${table}`).rejects.toThrow('permission denied');
        await expect(database.as(role, `insert into public.${table} default values`, [], claims), `${role} ${table}`).rejects.toThrow('permission denied');
      }
    }
  });

  it('opens orders only to an invited owner who passed the second step', async () => {
    const PRIVATE = ['orders', 'order_events', 'assets'];
    for (const table of PRIVATE) {
      expect(await count('authenticated', `public.${table}`, owner), table).toBe(1);
      expect(await count('authenticated', `public.${table}`, { ...owner, aal: 'aal1' }), table).toBe(0);
      expect(await count('authenticated', `public.${table}`, stranger), table).toBe(0);
    }
    expect(await count('authenticated', 'public.products', owner)).toBe(3);
    expect(await count('authenticated', 'public.products', stranger)).toBe(2);
    const { call } = database;
    expect(await call('authenticated', 'find_orders', {}, owner)).toMatchObject({ total: 1, orders: [{ reference: 'PP-7K2M9Q', total: 24900 }] });
    expect(await call('authenticated', 'owner_access', {}, owner)).toBe('owner');
    expect(await call('authenticated', 'owner_access', {}, { ...owner, aal: 'aal1' })).toBe('needsCode');
    expect(await call('authenticated', 'owner_access', {}, stranger)).toBe('notInvited');
  });

  it('offers visitors and logins only the functions meant for them', async () => {
    const may = async (role: string) =>
      (await database.db.query<{ name: string }>(
        `select proname as name from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege($1, oid, 'execute') order by 1`, [role],
      )).rows.map(({ name }) => name);
    expect(await may('anon')).toEqual(VISITOR_FUNCTIONS);
    expect(await may('authenticated')).toEqual(Object.keys(OWNER_FUNCTIONS).sort());
  });

  it('refuses the owner’s functions to a stranger, and to an owner before the second step', async () => {
    for (const [name, args] of Object.entries(OWNER_FUNCTIONS)) {
      if (args === null) continue;
      const values = [...(args.includes('$1') ? [ANY_ID] : []), ...(args.includes('$2') ? ['{}'] : [])];
      const list = args.includes('$1') ? args.replaceAll('$1', '$1::uuid').replaceAll('$2', '$2::jsonb') : args.replaceAll('$2', '$1::jsonb');
      for (const claims of [stranger, { ...owner, aal: 'aal1' as const }]) {
        await expect(database.as('authenticated', `select public.${name}(${list})`, values, claims), name).rejects.toThrow('Only for owners');
      }
    }
  });

  it('keeps the photo store closed, also to owners: they get links from the server', async () => {
    expect(await count('anon', 'storage.objects')).toBe(0);
    expect(await count('authenticated', 'storage.objects', owner)).toBe(0);
    expect(await database.call('service_role', 'storage_used')).toBe(1234);
    expect(await database.call('service_role', 'setup_state')).toMatchObject({ designs: 2, walls: 1, pins: 1, owners: 1, whatsapp: false, photoStorePrivate: true });
  });
});
