-- Split posters and wall collections from the owner's catalogue. Each is sold as one thing, with several photos of the
-- whole. They are no `walls`: those hang upright sheets in centred rows, and these also use sheets on their side, anywhere.
-- Visitors see nothing of them yet. That comes with the pages that sell them, in a later migration.
create table public.bundles (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('split', 'collection')),
  slug text not null unique check (slug ~ '^[a-z0-9-]{1,80}$'),
  sku text not null unique,
  title text not null check (length(title) between 1 and 120),
  description text not null,
  search_words text[] not null default '{}',
  -- As in the catalogue, such as "Japanese Art"
  category text not null,
  tier text check (tier in ('mini', 'standard', 'premium', 'ultimate')),
  -- In words, such as "4 sheets (2 x 2)"
  configuration text not null default '',
  -- The whole of it on the wall, in Hmm
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  -- How many sheets of each paper
  a3 integer not null default 0 check (a3 >= 0),
  a4 integer not null default 0 check (a4 >= 0),
  a6 integer not null default 0 check (a6 >= 0),
  -- [{picture, alt}], the main one first. `picture` is a name in the store design-pictures, as for a design
  pictures jsonb not null check (jsonb_array_length(pictures) between 1 and 8),
  -- In paise. The owner sets it, and nothing is in the shop without one
  price integer check (price > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  place integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (a3 + a4 + a6 > 0),
  check ((kind = 'collection') = (tier is not null)),
  check (status <> 'published' or price is not null)
);
alter table public.bundles enable row level security;
revoke all on public.bundles from anon, authenticated;
grant select on public.bundles to authenticated;
grant select, insert, update, delete on public.bundles to service_role;
create policy "owners read bundles" on public.bundles
  for select to authenticated using ((select public.is_owner()));

-- For `npm run upload-catalogue`: designs and bundles as drafts, never published, and the collections they are in.
-- What is there already stays as it is. Answers with the ids that are new, so the rest was refused or there before.
create function public.add_drafts(p_drafts jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  new_designs jsonb;
  new_bundles jsonb;
begin
  insert into public.collections (slug, name, place)
  select c ->> 'slug', c ->> 'name', (select coalesce(max(place), 0) from public.collections) + n
  from jsonb_array_elements(coalesce(p_drafts -> 'collections', '[]')) with ordinality as list (c, n)
  on conflict do nothing;

  with added as (
    insert into public.products (id, slug, sku, title, description, search_words, collections, picture, wide, place)
    select (p ->> 'id')::uuid, p ->> 'slug', p ->> 'sku', p ->> 'title', p ->> 'description',
      array(select jsonb_array_elements_text(p -> 'searchWords')), array(select jsonb_array_elements_text(p -> 'collections')),
      p ->> 'picture', (p ->> 'wide')::boolean, (select coalesce(max(place), 0) from public.products) + n
    from jsonb_array_elements(coalesce(p_drafts -> 'designs', '[]')) with ordinality as list (p, n)
    on conflict do nothing
    returning id
  ), sized as (
    insert into public.variants (product_id, size)
    select added.id, size from added
    join jsonb_array_elements(p_drafts -> 'designs') as p on (p ->> 'id')::uuid = added.id
    cross join jsonb_array_elements_text(p -> 'sizes') as size
  )
  select coalesce(jsonb_agg(id), '[]') into new_designs from added;

  with added as (
    insert into public.bundles (id, kind, slug, sku, title, description, search_words, category, tier, configuration, width, height, a3, a4, a6, pictures, place)
    select (b ->> 'id')::uuid, b ->> 'kind', b ->> 'slug', b ->> 'sku', b ->> 'title', b ->> 'description',
      array(select jsonb_array_elements_text(b -> 'searchWords')), b ->> 'category', b ->> 'tier', b ->> 'configuration',
      (b ->> 'width')::integer, (b ->> 'height')::integer, (b ->> 'a3')::integer, (b ->> 'a4')::integer, (b ->> 'a6')::integer,
      b -> 'pictures', (select coalesce(max(place), 0) from public.bundles) + n
    from jsonb_array_elements(coalesce(p_drafts -> 'bundles', '[]')) with ordinality as list (b, n)
    on conflict do nothing
    returning id
  )
  select coalesce(jsonb_agg(id), '[]') into new_bundles from added;
  return jsonb_build_object('designs', new_designs, 'bundles', new_bundles);
end
$$;
revoke execute on function public.add_drafts(jsonb) from public, anon, authenticated;
grant execute on function public.add_drafts(jsonb) to service_role;

create function public.all_bundles() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'kind', b.kind, 'slug', b.slug, 'sku', b.sku, 'title', b.title, 'description', b.description, 'searchWords', b.search_words,
      'category', b.category, 'tier', b.tier, 'configuration', b.configuration, 'width', b.width, 'height', b.height,
      'sheets', jsonb_build_object('a3', b.a3, 'a4', b.a4, 'a6', b.a6), 'pictures', b.pictures, 'price', b.price, 'status', b.status
    ) order by b.place, b.slug), '[]')
    from public.bundles b);
end
$$;
revoke execute on function public.all_bundles() from public, anon;
grant execute on function public.all_bundles() to authenticated;

-- What they were, and the bundles
create or replace function public.backup_tables() returns text[]
language sql immutable set search_path = ''
as $$
  select array['collections', 'products', 'variants', 'design_costs', 'print_files', 'walls', 'wall_versions', 'wall_drafts', 'bundles', 'settings',
    'print_templates', 'orders', 'order_walls', 'order_items', 'assets', 'customizations', 'proofs', 'payments', 'print_sheets', 'order_events']
$$;
create or replace function public.restore_backup(p_backup jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  name text;
  total integer;
  counts jsonb := '{}';
begin
  if (p_backup ->> 'version') is distinct from '1' then
    raise exception 'This is not a backup of this shop' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.orders) then
    raise exception 'There are orders in this database already' using errcode = 'P0001';
  end if;
  delete from public.print_sheets where true;
  delete from public.print_templates where true;
  delete from public.settings where true;
  delete from public.walls where true;
  delete from public.bundles where true;
  delete from public.products where true;
  delete from public.collections where true;
  foreach name in array public.backup_tables() loop
    execute format('insert into public.%1$I %2$s select * from jsonb_populate_recordset(null::public.%1$I, $1)', name,
      -- The number of an event is made by the database, and here the old one is kept
      case name when 'order_events' then 'overriding system value' else '' end)
      using case name
        -- The attempt behind a photo is not in the backup
        when 'assets' then (select coalesce(jsonb_agg(a || '{"checkout_id": null}'), '[]') from jsonb_array_elements(p_backup -> 'tables' -> name) as a)
        -- A backup from before a table was added does not have it
        else coalesce(p_backup -> 'tables' -> name, '[]') end;
    get diagnostics total = row_count;
    counts := counts || jsonb_build_object(name, total);
  end loop;
  perform setval(pg_get_serial_sequence('public.order_events', 'id'), (select coalesce(max(id), 0) + 1 from public.order_events), false);
  return counts;
end
$$;
