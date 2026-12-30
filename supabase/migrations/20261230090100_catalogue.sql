-- What the shop sells. Visitors read published designs and walls, and nothing else.
-- Lengths are hundredths of a millimetre and money is paise, both whole numbers, as in the app.

create table public.collections (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,60}$'),
  name text not null,
  search_words text[] not null default '{}',
  place integer not null default 0
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  sku text not null unique,
  title text not null,
  title_tamil text,
  description text not null,
  search_words text[] not null default '{}',
  -- Slugs, the main one first
  collections text[] not null default '{}',
  -- The name of its pictures, such as a3-04
  picture text not null,
  wide boolean not null default false,
  sheet boolean not null default false,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  place integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.variants (
  product_id uuid not null references public.products (id) on delete cascade,
  size text not null check (size in ('a3', 'a4', 'a6')),
  -- Bigger than the design was made for, so it is checked by eye before printing
  enlarged boolean not null default false,
  primary key (product_id, size)
);

create table public.walls (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  code text not null unique check (code ~ '^[A-Z0-9]{2,20}$'),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  -- The version the shop shows
  version integer not null default 1,
  place integer not null default 0,
  created_at timestamptz not null default now()
);

-- A published version never changes. A new one is added, so an old order still says what was ordered.
create table public.wall_versions (
  wall_id uuid not null references public.walls (id) on delete cascade,
  version integer not null check (version > 0),
  name text not null,
  rows jsonb not null,
  default_gap integer not null check (default_gap in (2000, 4000, 6000)),
  set_saving integer not null default 0 check (set_saving >= 0),
  default_designs text[] not null,
  theme text,
  pack boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (wall_id, version)
);

-- One row
create table public.settings (
  only_row boolean primary key default true check (only_row),
  -- Prices, minimums and delivery, in the shape of ShopRules
  rules jsonb not null,
  whatsapp_number text check (whatsapp_number ~ '^[1-9][0-9]{9,14}$'),
  stall_address text,
  stall_hours text,
  updated_at timestamptz not null default now()
);

-- The official list. Filled by `npm run import-pins`
create table public.pin_codes (
  pin text primary key check (pin ~ '^[1-9][0-9]{5}$'),
  state text not null
);

alter table public.collections enable row level security;
alter table public.products enable row level security;
alter table public.variants enable row level security;
alter table public.walls enable row level security;
alter table public.wall_versions enable row level security;
alter table public.settings enable row level security;
alter table public.pin_codes enable row level security;

revoke all on public.collections, public.products, public.variants, public.walls, public.wall_versions,
  public.settings, public.pin_codes from anon, authenticated;
grant select on public.collections, public.products, public.variants, public.walls, public.wall_versions
  to anon, authenticated;
grant select on public.settings to authenticated;
grant select, insert, update, delete on public.collections, public.products, public.variants, public.walls,
  public.wall_versions, public.settings, public.pin_codes to service_role;

create policy "everyone reads collections" on public.collections
  for select to anon, authenticated using (true);
create policy "everyone reads published designs" on public.products
  for select to anon, authenticated using (status = 'published');
create policy "everyone reads the sizes of published designs" on public.variants
  for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id and p.status = 'published'));
create policy "everyone reads published walls" on public.walls
  for select to anon, authenticated using (status = 'published');
create policy "everyone reads the live version of published walls" on public.wall_versions
  for select to anon, authenticated
  using (exists (select 1 from public.walls w where w.id = wall_id and w.status = 'published' and w.version = wall_versions.version));

create policy "owners read all designs" on public.products
  for select to authenticated using ((select public.is_owner()));
create policy "owners read all sizes" on public.variants
  for select to authenticated using ((select public.is_owner()));
create policy "owners read all walls" on public.walls
  for select to authenticated using ((select public.is_owner()));
create policy "owners read all wall versions" on public.wall_versions
  for select to authenticated using ((select public.is_owner()));
create policy "owners read the settings" on public.settings
  for select to authenticated using ((select public.is_owner()));

-- Everything the shop pages show, in one answer. It runs with the visitor's own rights.
create function public.shop_catalogue() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'collections', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug', c.slug, 'name', c.name, 'searchWords', c.search_words
      ) order by c.place, c.slug), '[]')
      from public.collections c
    ),
    'products', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug', p.slug, 'sku', p.sku, 'title', p.title, 'titleTamil', p.title_tamil,
        'collections', p.collections, 'description', p.description, 'searchWords', p.search_words,
        'picture', p.picture, 'wide', p.wide, 'sheet', p.sheet,
        'sizes', (select coalesce(jsonb_agg(v.size order by v.size), '[]')
          from public.variants v where v.product_id = p.id),
        'enlarged', (select coalesce(jsonb_agg(v.size order by v.size), '[]')
          from public.variants v where v.product_id = p.id and v.enlarged)
      ) order by p.place, p.slug), '[]')
      from public.products p where p.status = 'published'
    ),
    'walls', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'slug', w.slug, 'code', w.code, 'name', v.name, 'rows', v.rows, 'defaultGap', v.default_gap,
        'setSaving', v.set_saving, 'defaultDesigns', v.default_designs, 'theme', v.theme, 'pack', v.pack
      ) order by w.place, w.slug), '[]')
      from public.walls w
      join public.wall_versions v on v.wall_id = w.id and v.version = w.version
      where w.status = 'published'
    )
  )
$$;
revoke execute on function public.shop_catalogue() from public;
grant execute on function public.shop_catalogue() to anon, authenticated, service_role;

create function public.shop_settings() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'rules', rules, 'whatsappNumber', whatsapp_number, 'stallAddress', stall_address, 'stallHours', stall_hours
  ) from public.settings
$$;
revoke execute on function public.shop_settings() from public, anon, authenticated;
grant execute on function public.shop_settings() to service_role;

create function public.pin_state(p_pin text) returns text
language sql stable security invoker set search_path = ''
as $$ select state from public.pin_codes where pin = p_pin $$;
revoke execute on function public.pin_state(text) from public, anon, authenticated;
grant execute on function public.pin_state(text) to service_role;

-- Adds what is not there yet and changes nothing that is, so it is safe to run again.
-- Answers how many designs and walls were new.
create function public.add_catalogue(p_catalogue jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  new_products integer;
  new_walls integer;
begin
  insert into public.collections (slug, name, search_words, place)
  select c ->> 'slug', c ->> 'name', array(select jsonb_array_elements_text(c -> 'searchWords')), place
  from jsonb_array_elements(p_catalogue -> 'collections') with ordinality as list (c, place)
  on conflict do nothing;

  with added as (
    insert into public.products
      (slug, sku, title, title_tamil, description, search_words, collections, picture, wide, sheet, status, place)
    select p ->> 'slug', p ->> 'sku', p ->> 'title', p ->> 'titleTamil', p ->> 'description',
      array(select jsonb_array_elements_text(p -> 'searchWords')),
      array(select jsonb_array_elements_text(p -> 'collections')),
      p ->> 'picture', coalesce((p ->> 'wide')::boolean, false), coalesce((p ->> 'sheet')::boolean, false), 'published', place
    from jsonb_array_elements(p_catalogue -> 'products') with ordinality as list (p, place)
    on conflict do nothing
    returning id, slug
  ), sized as (
    insert into public.variants (product_id, size, enlarged)
    select added.id, size, coalesce(p -> 'enlarged' ? size, false)
    from added
    join jsonb_array_elements(p_catalogue -> 'products') as p on p ->> 'slug' = added.slug
    cross join jsonb_array_elements_text(p -> 'sizes') as size
  )
  select count(*) into new_products from added;

  with added as (
    insert into public.walls (slug, code, status, place)
    select w ->> 'slug', w ->> 'code', 'published', place
    from jsonb_array_elements(p_catalogue -> 'walls') with ordinality as list (w, place)
    on conflict do nothing
    returning id, slug
  ), designed as (
    insert into public.wall_versions
      (wall_id, version, name, rows, default_gap, set_saving, default_designs, theme, pack)
    select added.id, 1, w ->> 'name', w -> 'rows', (w ->> 'defaultGap')::integer, (w ->> 'setSaving')::integer,
      array(select jsonb_array_elements_text(w -> 'defaultDesigns')), w ->> 'theme', coalesce((w ->> 'pack')::boolean, false)
    from added
    join jsonb_array_elements(p_catalogue -> 'walls') as w on w ->> 'slug' = added.slug
  )
  select count(*) into new_walls from added;

  insert into public.settings (rules, whatsapp_number) values (p_catalogue -> 'rules', p_catalogue ->> 'whatsappNumber') on conflict do nothing;
  return jsonb_build_object('products', new_products, 'walls', new_walls);
end
$$;
revoke execute on function public.add_catalogue(jsonb) from public, anon, authenticated;
grant execute on function public.add_catalogue(jsonb) to service_role;

-- Replaces the whole list, so a PIN code that was dropped goes too. {"600001": "Tamil Nadu", …}
create function public.replace_pin_codes(p_pins jsonb) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  total integer;
begin
  delete from public.pin_codes where true;
  insert into public.pin_codes (pin, state) select key, value from jsonb_each_text(p_pins);
  get diagnostics total = row_count;
  return total;
end
$$;
revoke execute on function public.replace_pin_codes(jsonb) from public, anon, authenticated;
grant execute on function public.replace_pin_codes(jsonb) to service_role;
