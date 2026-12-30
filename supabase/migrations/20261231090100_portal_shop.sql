-- What the owner changes in the shop: designs, walls, prices, texts and print files.

alter table public.settings
  -- {shipping, returns, privacy, seller, grievance}: plain text for the pages of Stage 8
  add column policies jsonb not null default '{}',
  -- The white edge the printer needs, in Hmm
  add column sheet_margin integer not null default 400 check (sheet_margin between 0 and 1500),
  -- The pages of the shop are made by a build. These two say whether one is due.
  add column shop_changed_at timestamptz not null default now(),
  add column build_asked_at timestamptz;

-- Two new parts of ShopRules, with the contract's figures
update public.settings set rules = '{
  "stripBorders": {"side": 300, "top": 300, "gap": 300, "bottom": 1600},
  "photoTimes": {"unfinishedHours": 24, "unconfirmedDays": 7, "closedDays": 14}
}'::jsonb || rules;

alter table public.products
  -- When somebody looked at the cutting preview. A new design needs that before it is published.
  add column cut_checked_at timestamptz,
  add column published_at timestamptz;
update public.products set published_at = created_at where status = 'published';
-- Null means the usual price of that size
alter table public.variants add column price integer check (price > 0);

-- What a print costs the shop. Visitors must not see it, so it is not a column of `variants`.
create table public.design_costs (
  product_id uuid not null references public.products (id) on delete cascade,
  size text not null check (size in ('a3', 'a4', 'a6')),
  cost integer not null check (cost >= 0),
  primary key (product_id, size)
);

-- The full-size files stay on the owner's computer. This is how the print planner knows the right one.
create table public.print_files (
  product_id uuid not null references public.products (id) on delete cascade,
  made_for text not null check (made_for in ('a3', 'a4', 'a6')),
  name text not null check (length(name) between 1 and 200),
  bytes bigint not null check (bytes > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  added_at timestamptz not null default now(),
  primary key (product_id, made_for)
);

-- A wall being worked on. Visitors never see it. Publishing turns it into a new version.
create table public.wall_drafts (
  wall_id uuid primary key references public.walls (id) on delete cascade,
  -- {name, rows, defaultGap, setSaving, defaultDesigns, theme, pack}
  draft jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.print_templates (
  slug text primary key,
  place integer not null,
  name text not null check (length(name) between 1 and 60),
  switched_on boolean not null default true,
  cost integer not null check (cost >= 0)
);
insert into public.print_templates (slug, place, name, switched_on, cost) values
  ('a3', 1, 'A3', true, 2500),
  ('a3Short', 2, '280 mm poster', false, 2500),
  ('a4', 3, 'A4', true, 2400),
  ('a6', 4, 'A6', true, 2500),
  ('strips', 5, 'Wide strips', true, 2500),
  ('cards', 6, 'Cards', true, 2500),
  ('calendar', 7, 'Calendar', true, 2500);

-- Every sheet that was printed, for the money report and for "what did we print today"
create table public.print_sheets (
  run_id uuid not null,
  place integer not null,
  template text not null references public.print_templates (slug),
  cost integer not null check (cost >= 0),
  -- [{reference, what, copies}]
  pieces jsonb not null,
  printed_on date not null,
  recorded_at timestamptz not null default now(),
  recorded_by text not null,
  primary key (run_id, place)
);
create index on public.print_sheets (printed_on);

alter table public.design_costs enable row level security;
alter table public.print_files enable row level security;
alter table public.wall_drafts enable row level security;
alter table public.print_templates enable row level security;
alter table public.print_sheets enable row level security;
revoke all on public.design_costs, public.print_files, public.wall_drafts, public.print_templates, public.print_sheets
  from anon, authenticated;
grant select on public.design_costs, public.print_files, public.wall_drafts, public.print_templates, public.print_sheets
  to authenticated;
grant select, insert, update, delete on public.design_costs, public.print_files, public.wall_drafts,
  public.print_templates, public.print_sheets to service_role;
create policy "owners read costs" on public.design_costs for select to authenticated using ((select public.is_owner()));
create policy "owners read print files" on public.print_files for select to authenticated using ((select public.is_owner()));
create policy "owners read wall drafts" on public.wall_drafts for select to authenticated using ((select public.is_owner()));
create policy "owners read print templates" on public.print_templates for select to authenticated using ((select public.is_owner()));
create policy "owners read printed sheets" on public.print_sheets for select to authenticated using ((select public.is_owner()));

-- A link that was shared keeps opening the wall it was made for, so older versions stay readable
drop policy "everyone reads the live version of published walls" on public.wall_versions;
create policy "everyone reads the versions of published walls" on public.wall_versions
  for select to anon, authenticated
  using (exists (select 1 from public.walls w where w.id = wall_id and w.status = 'published' and w.version >= wall_versions.version));

-- As before, and also: a design's own prices, the number of each wall's version, and the older versions
create or replace function public.shop_catalogue() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  with versions as (
    select w.place, w.slug, v.version = w.version as live, v.version, jsonb_build_object(
      'slug', w.slug, 'code', w.code, 'name', v.name, 'rows', v.rows, 'defaultGap', v.default_gap,
      'setSaving', v.set_saving, 'defaultDesigns', v.default_designs, 'theme', v.theme, 'pack', v.pack,
      'version', v.version
    ) as wall
    from public.walls w join public.wall_versions v on v.wall_id = w.id and v.version <= w.version
    where w.status = 'published'
  )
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
          from public.variants v where v.product_id = p.id and v.enlarged),
        'prices', (select coalesce(jsonb_object_agg(v.size, v.price), '{}')
          from public.variants v where v.product_id = p.id and v.price is not null)
      ) order by p.place, p.slug), '[]')
      from public.products p where p.status = 'published'
    ),
    'walls', (select coalesce(jsonb_agg(wall order by place, slug), '[]') from versions where live),
    'olderWalls', (select coalesce(jsonb_agg(wall order by slug, version desc), '[]') from versions where not live)
  )
$$;

create function public.note_shop_change() returns void
language sql set search_path = ''
as $$ update public.settings set shop_changed_at = now() $$;

-- "Loki, Engraved" becomes "loki-engraved". A title without Latin letters gets the word before it.
-- `p_taken` are slugs that are in use: then a number is added.
create function public.make_slug(p_text text, p_word text, p_taken text[]) returns text
language plpgsql immutable set search_path = ''
as $$
declare
  base text := trim(both '-' from left(regexp_replace(regexp_replace(lower(p_text), '[’''.]', '', 'g'), '[^a-z0-9]+', '-', 'g'), 60));
  slug text;
  number integer := 1;
begin
  if base = '' then base := p_word; end if;
  slug := base;
  while slug = any (p_taken) loop
    number := number + 1;
    slug := base || '-' || number;
  end loop;
  return slug;
end
$$;

create function public.design_json(p public.products) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'sku', p.sku, 'title', p.title, 'titleTamil', p.title_tamil,
    'description', p.description, 'searchWords', p.search_words, 'collections', p.collections,
    'picture', p.picture, 'wide', p.wide, 'sheet', p.sheet, 'status', p.status,
    'cutChecked', p.cut_checked_at is not null, 'everPublished', p.published_at is not null,
    'sizes', (select coalesce(jsonb_agg(jsonb_build_object(
        'size', v.size, 'enlarged', v.enlarged, 'price', v.price,
        'cost', (select c.cost from public.design_costs c where c.product_id = p.id and c.size = v.size)) order by v.size), '[]')
      from public.variants v where v.product_id = p.id),
    'files', (select coalesce(jsonb_agg(jsonb_build_object(
        'madeFor', f.made_for, 'name', f.name, 'bytes', f.bytes, 'sha256', f.sha256, 'width', f.width, 'height', f.height) order by f.made_for), '[]')
      from public.print_files f where f.product_id = p.id)
  )
$$;

create function public.read_design(p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (select public.design_json(p) from public.products p where p.id = p_id);
end
$$;

create function public.all_designs() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return jsonb_build_object(
    'collections', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'name', c.name, 'searchWords', c.search_words) order by c.place, c.slug), '[]')
      from public.collections c),
    'designs', (select coalesce(jsonb_agg(public.design_json(p) order by p.status = 'draft' desc, p.place, p.slug), '[]') from public.products p));
end
$$;

-- Makes a design, or changes the one with this id. The status is not touched here.
create function public.save_design(p_design jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  d public.products;
  old public.products;
begin
  perform public.require_owner();
  select * into d from jsonb_populate_record(null::public.products, p_design);
  select * into old from public.products where id = d.id for update;
  if exists (select 1 from public.products where sku = d.sku and id <> d.id) then return 'skuTaken'; end if;
  if jsonb_array_length(p_design -> 'sizes') = 0 then return 'noSize'; end if;
  -- A size that hangs on a published wall must stay
  if old.status = 'published' and exists (
    select 1 from public.walls w join public.wall_versions v on v.wall_id = w.id and v.version = w.version
    cross join lateral unnest(v.default_designs) with ordinality as hung (slug, at)
    where w.status = 'published' and hung.slug = old.slug
      and not (p_design -> 'sizes') @> jsonb_build_array(jsonb_build_object('size', public.size_at(v.rows, hung.at::integer)))
  ) then
    return 'onWall';
  end if;
  if old.id is null then
    insert into public.products (id, slug, sku, title, title_tamil, description, search_words, collections, picture, wide, cut_checked_at, place)
    values (d.id, public.make_slug(d.title, 'design', array(select slug from public.products)), d.sku, d.title, nullif(d.title_tamil, ''),
      d.description, d.search_words, d.collections, d.picture, coalesce(d.wide, false),
      case when (p_design ->> 'cutChecked')::boolean then now() end,
      -- New ones come first in the shop
      (select coalesce(min(place), 1) - 1 from public.products));
  else
    update public.products set
      sku = d.sku, title = d.title, title_tamil = nullif(d.title_tamil, ''), description = d.description,
      search_words = d.search_words, collections = d.collections, updated_at = now(),
      -- Until it is published for the first time, the address follows the title
      slug = case when old.published_at is null and old.title <> d.title
        then public.make_slug(d.title, 'design', array(select slug from public.products where id <> d.id)) else slug end,
      -- Another picture has to be looked at again
      cut_checked_at = case when (p_design ->> 'cutChecked')::boolean then coalesce(cut_checked_at, now())
        when d.picture <> old.picture then null else cut_checked_at end,
      picture = d.picture, wide = coalesce(d.wide, false)
    where id = d.id;
    if old.status = 'published' then
      perform public.note_shop_change();
    end if;
  end if;
  delete from public.variants where product_id = d.id;
  insert into public.variants (product_id, size, enlarged, price)
  select d.id, size, coalesce(enlarged, false), price
  from jsonb_to_recordset(p_design -> 'sizes') as list (size text, enlarged boolean, price integer);
  delete from public.design_costs where product_id = d.id;
  insert into public.design_costs (product_id, size, cost)
  select d.id, size, cost from jsonb_to_recordset(p_design -> 'sizes') as list (size text, cost integer) where cost is not null;
  if p_design ? 'files' then
    perform public.put_print_files(d.id, p_design -> 'files');
    delete from public.print_files where product_id = d.id
      and not (p_design -> 'files') @> jsonb_build_array(jsonb_build_object('madeFor', made_for));
  end if;
  return null;
end
$$;

-- The paper size of place number `p_at` on a wall, counted from 1 in the order of its designs
create function public.size_at(p_rows jsonb, p_at integer) returns text
language sql immutable set search_path = ''
as $$
  select size from (
    select size, row_number() over (order by r.at, s.at, p.at) as n
    from jsonb_array_elements(p_rows) with ordinality as r (list, at)
    cross join lateral jsonb_array_elements(r.list) with ordinality as s (place, at)
    cross join lateral jsonb_array_elements_text(case jsonb_typeof(s.place) when 'array' then s.place else jsonb_build_array(s.place) end)
      with ordinality as p (size, at)
  ) as places where n = p_at
$$;

create function public.put_print_files(p_product uuid, p_files jsonb) returns void
language sql set search_path = ''
as $$
  insert into public.print_files as f (product_id, made_for, name, bytes, sha256, width, height)
  select p_product, "madeFor", name, bytes, sha256, width, height
  from jsonb_to_recordset(p_files) as list ("madeFor" text, name text, bytes bigint, sha256 text, width integer, height integer)
  on conflict (product_id, made_for) do update set name = excluded.name, bytes = excluded.bytes, sha256 = excluded.sha256,
    width = excluded.width, height = excluded.height, added_at = now()
$$;

-- Many at once: [{slug, madeFor, name, bytes, sha256, width, height}]. Answers how many designs got one.
create function public.save_print_files(p_files jsonb) returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  one record;
  total integer := 0;
begin
  perform public.require_owner();
  for one in
    select p.id, jsonb_agg(f) as files from jsonb_array_elements(p_files) as f join public.products p on p.slug = f ->> 'slug' group by p.id
  loop
    perform public.put_print_files(one.id, one.files);
    total := total + 1;
  end loop;
  return total;
end
$$;

-- 'published', 'archived' or 'draft', for many designs at once. All of them or none.
-- Answers null, or {problem, titles}.
create function public.set_design_status(p_ids uuid[], p_status text) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  bad text[];
begin
  perform public.require_owner();
  perform 1 from public.products where id = any (p_ids) order by id for update;
  if p_status = 'published' then
    select array_agg(title order by title) into bad from public.products
    where id = any (p_ids) and status = 'draft' and published_at is null and cut_checked_at is null;
    if bad is not null then return jsonb_build_object('problem', 'cutUnchecked', 'titles', bad); end if;
    select array_agg(title order by title) into bad from public.products
    where id = any (p_ids) and (trim(description) = '' or cardinality(collections) = 0);
    if bad is not null then return jsonb_build_object('problem', 'unfinished', 'titles', bad); end if;
  else
    select array_agg(distinct p.title || ' (' || v.name || ')') into bad
    from public.products p
    join public.wall_versions v on p.slug = any (v.default_designs)
    join public.walls w on w.id = v.wall_id and w.version = v.version and w.status = 'published'
    where p.id = any (p_ids);
    if bad is not null then return jsonb_build_object('problem', 'onWall', 'titles', bad); end if;
  end if;
  update public.products set status = p_status, updated_at = now(),
    published_at = case when p_status = 'published' then coalesce(published_at, now()) else published_at end
  where id = any (p_ids) and status <> p_status;
  perform public.note_shop_change();
  return null;
end
$$;

-- Only a design that was never in the shop. Answers with its picture, so that the server can delete it too.
create function public.delete_design(p_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  its_picture text;
begin
  perform public.require_owner();
  delete from public.products where id = p_id and published_at is null
    and not exists (select 1 from public.order_items where product_slug = slug)
  returning picture into its_picture;
  return its_picture;
end
$$;

create function public.save_collection(p_slug text, p_name text, p_search_words text[]) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  its_slug text := p_slug;
begin
  perform public.require_owner();
  if its_slug is null then
    its_slug := public.make_slug(p_name, 'collection', array(select slug from public.collections));
    insert into public.collections (slug, name, search_words, place)
    values (its_slug, p_name, p_search_words, (select coalesce(max(place), 0) + 1 from public.collections));
  else
    update public.collections set name = p_name, search_words = p_search_words where slug = p_slug;
  end if;
  perform public.note_shop_change();
  return its_slug;
end
$$;

create function public.all_walls() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', w.id, 'slug', w.slug, 'code', w.code, 'status', w.status, 'version', w.version,
      'live', (select jsonb_build_object('name', v.name, 'rows', v.rows, 'defaultGap', v.default_gap, 'setSaving', v.set_saving,
          'defaultDesigns', v.default_designs, 'theme', v.theme, 'pack', v.pack)
        from public.wall_versions v where v.wall_id = w.id and v.version = w.version),
      'draft', (select d.draft from public.wall_drafts d where d.wall_id = w.id)
    ) order by w.status = 'draft' desc, w.place, w.slug), '[]')
    from public.walls w);
end
$$;

-- Keeps the work on a wall. The shop goes on showing the published version.
create function public.save_wall(p_id uuid, p_code text, p_draft jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  w public.walls;
begin
  perform public.require_owner();
  if exists (select 1 from public.walls where code = p_code and id <> p_id) then return 'codeTaken'; end if;
  select * into w from public.walls where id = p_id for update;
  if not found then
    insert into public.walls (id, slug, code, status, version, place)
    values (p_id, public.make_slug(p_draft ->> 'name', 'wall', array(select slug from public.walls) || array['empty', 'new']), p_code, 'draft', 0,
      (select coalesce(min(place), 1) - 1 from public.walls));
  elsif w.version > 0 and w.code <> p_code then
    -- People type the code they saw in a Reel
    return 'codeFixed';
  elsif w.version = 0 then
    update public.walls set code = p_code,
      slug = public.make_slug(p_draft ->> 'name', 'wall', array(select slug from public.walls where id <> p_id) || array['empty', 'new'])
    where id = p_id;
  end if;
  insert into public.wall_drafts (wall_id, draft) values (p_id, p_draft)
  on conflict (wall_id) do update set draft = excluded.draft, updated_at = now();
  return null;
end
$$;

-- Turns the draft into a new version. Older ones never change, so old links and orders stay right.
create function public.publish_wall(p_id uuid) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  w public.walls;
  d jsonb;
  hanging jsonb;
  bad text[];
begin
  perform public.require_owner();
  select * into w from public.walls where id = p_id for update;
  select draft into d from public.wall_drafts where wall_id = p_id;
  -- Without a draft, the wall goes back into the shop as it was
  select coalesce(d, (select jsonb_build_object('rows', rows, 'defaultDesigns', to_jsonb(default_designs))
    from public.wall_versions where wall_id = p_id and version = w.version)) into hanging;
  if hanging is null then return jsonb_build_object('problem', 'gone'); end if;
  select array_agg(distinct coalesce(p.title, hung.slug)) into bad
  from jsonb_array_elements_text(hanging -> 'defaultDesigns') with ordinality as hung (slug, at)
  left join public.products p on p.slug = hung.slug
  left join public.variants v on v.product_id = p.id and v.size = public.size_at(hanging -> 'rows', hung.at::integer)
  where p.status is distinct from 'published' or v.size is null;
  if bad is not null then return jsonb_build_object('problem', 'notSold', 'titles', bad); end if;

  if d is not null then
    insert into public.wall_versions (wall_id, version, name, rows, default_gap, set_saving, default_designs, theme, pack)
    values (p_id, w.version + 1, d ->> 'name', d -> 'rows', (d ->> 'defaultGap')::integer, (d ->> 'setSaving')::integer,
      array(select jsonb_array_elements_text(d -> 'defaultDesigns')), d ->> 'theme', coalesce((d ->> 'pack')::boolean, false));
    update public.walls set version = version + 1 where id = p_id;
    delete from public.wall_drafts where wall_id = p_id;
  end if;
  update public.walls set status = 'published' where id = p_id;
  perform public.note_shop_change();
  return null;
end
$$;

-- Takes a wall out of the shop, or throws the draft away
create function public.archive_wall(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  delete from public.walls where id = p_id and version = 0;
  update public.walls set status = 'archived' where id = p_id;
  perform public.note_shop_change();
end
$$;
create function public.drop_wall_draft(p_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  delete from public.wall_drafts where wall_id = p_id and exists (select 1 from public.walls where id = p_id and version > 0);
end
$$;

create function public.all_settings() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    select jsonb_build_object(
      'rules', rules, 'whatsappNumber', whatsapp_number, 'stallAddress', stall_address, 'stallHours', stall_hours,
      'policies', policies, 'sheetMargin', sheet_margin, 'shopChangedAt', shop_changed_at, 'buildAskedAt', build_asked_at,
      'templates', (select jsonb_agg(jsonb_build_object('slug', slug, 'name', name, 'on', switched_on, 'cost', cost) order by place) from public.print_templates))
    from public.settings);
end
$$;

-- Changes only what it is given
create function public.save_settings(p_settings jsonb) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  update public.settings set
    rules = rules || coalesce(p_settings -> 'rules', '{}'),
    whatsapp_number = case when p_settings ? 'whatsappNumber' then nullif(p_settings ->> 'whatsappNumber', '') else whatsapp_number end,
    stall_address = case when p_settings ? 'stallAddress' then nullif(p_settings ->> 'stallAddress', '') else stall_address end,
    stall_hours = case when p_settings ? 'stallHours' then nullif(p_settings ->> 'stallHours', '') else stall_hours end,
    policies = policies || coalesce(p_settings -> 'policies', '{}'),
    sheet_margin = coalesce((p_settings ->> 'sheetMargin')::integer, sheet_margin),
    updated_at = now(), shop_changed_at = case when p_settings - '{sheetMargin,templates}'::text[] = '{}' then shop_changed_at else now() end;
  update public.print_templates t set name = coalesce(n.name, t.name), switched_on = coalesce(n."on", t.switched_on), cost = coalesce(n.cost, t.cost)
  from jsonb_to_recordset(coalesce(p_settings -> 'templates', '[]')) as n (slug text, name text, "on" boolean, cost integer)
  where n.slug = t.slug;
end
$$;

create function public.note_build() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  update public.settings set build_asked_at = now();
end
$$;

-- Paid orders that wait for the printer, with everything needed to print them
create function public.print_queue() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    with waiting as (
      select o from public.orders o
      where o.payment = 'paid' and o.printed_at is null and o.stage in ('confirmed', 'in_production')
    )
    select jsonb_build_object(
      'orders', (select coalesce(jsonb_agg(public.order_details(o) order by (o).created_at), '[]') from waiting),
      'files', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'madeFor', f.made_for, 'name', f.name, 'bytes', f.bytes,
          'sha256', f.sha256, 'width', f.width, 'height', f.height)), '[]')
        from public.print_files f join public.products p on p.id = f.product_id
        where p.slug in (select i.product_slug from public.order_items i where i.order_id in (select (o).id from waiting))),
      'today', (select jsonb_build_object('sheets', count(*), 'cost', coalesce(sum(cost), 0))
        from public.print_sheets where printed_on = (now() at time zone 'Asia/Kolkata')::date)
    )
  );
end
$$;

-- After the sheets came out of the printer. Records them once, also when the button is pressed twice.
create function public.save_print_run(p_run uuid, p_orders uuid[], p_sheets jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  one public.orders;
  gaps jsonb;
begin
  if exists (select 1 from public.print_sheets where run_id = p_run) then return null; end if;
  if cardinality(p_orders) = 0 or jsonb_array_length(p_sheets) = 0 then return 'changed'; end if;
  for one in select * from public.orders where id = any (p_orders) order by id for update loop
    gaps := public.order_gaps(one.id);
    if one.payment <> 'paid' or one.printed_at is not null or one.stage not in ('confirmed', 'in_production')
      or (gaps ->> 'photoMissing')::boolean or (gaps ->> 'proofOpen')::boolean then
      return 'changed';
    end if;
  end loop;
  insert into public.print_sheets (run_id, place, template, cost, pieces, printed_on, recorded_by)
  select p_run, s.at, t.slug, t.cost, s.sheet -> 'pieces', (now() at time zone 'Asia/Kolkata')::date, me
  from jsonb_array_elements(p_sheets) with ordinality as s (sheet, at)
  join public.print_templates t on t.slug = s.sheet ->> 'template';
  for one in select * from public.orders where id = any (p_orders) loop
    update public.orders set printed_at = now(), stage = 'in_production', updated_at = now() where id = one.id;
    if one.stage <> 'in_production' then
      perform public.add_event(one.id, me, 'stage', jsonb_build_object('from', one.stage, 'to', 'in_production'));
    end if;
    perform public.add_event(one.id, me, 'printed', null);
  end loop;
  return null;
end
$$;

-- A print was damaged or lost: the order goes back to the print list
create function public.print_again(p_order uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
begin
  update public.orders set printed_at = null, updated_at = now(),
    stage = case when stage in ('packed', 'ready_for_pickup') then 'in_production' else stage end
  where id = p_order and printed_at is not null and stage in ('in_production', 'packed', 'ready_for_pickup');
  if not found then return 'changed'; end if;
  perform public.add_event(p_order, me, 'printAgain', null);
  return null;
end
$$;

-- By month, newest first. Money counts on the day it came, so an unpaid order is never in it. What an order
-- cost to pack and send counts on the day it was paid for the first time.
create function public.money_report() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    with entries as (
      select date_trunc('month', received_on)::date as month,
        case kind when 'payment' then amount else 0 end as received, case kind when 'refund' then amount else 0 end as refunded,
        0 as printing, 0 as packing, 0 as courier, 0 as orders, 0 as sheets
      from public.payments where voided_at is null
      union all
      select date_trunc('month', printed_on)::date, 0, 0, cost, 0, 0, 0, 1 from public.print_sheets
      union all
      select date_trunc('month', first.day)::date, 0, 0, 0, o.packing_cost, o.courier_cost, 1, 0
      from public.orders o
      join lateral (select min(received_on) as day from public.payments p where p.order_id = o.id and p.kind = 'payment' and p.voided_at is null) as first
        on first.day is not null
    )
    select coalesce(jsonb_agg(line order by month desc), '[]') from (
      select month, jsonb_build_object('month', to_char(month, 'YYYY-MM'), 'received', sum(received), 'refunded', sum(refunded),
        'printing', sum(printing), 'packing', sum(packing), 'courier', sum(courier), 'orders', sum(orders), 'sheets', sum(sheets)) as line
      from entries group by month) as months
  );
end
$$;

revoke execute on function public.note_shop_change(), public.make_slug(text, text, text[]), public.design_json(public.products),
  public.read_design(uuid), public.all_designs(), public.save_design(jsonb), public.size_at(jsonb, integer),
  public.put_print_files(uuid, jsonb), public.save_print_files(jsonb), public.set_design_status(uuid[], text),
  public.delete_design(uuid), public.save_collection(text, text, text[]), public.all_walls(), public.save_wall(uuid, text, jsonb),
  public.publish_wall(uuid), public.archive_wall(uuid), public.drop_wall_draft(uuid), public.all_settings(),
  public.save_settings(jsonb), public.note_build(), public.print_queue(), public.save_print_run(uuid, uuid[], jsonb),
  public.print_again(uuid), public.money_report()
  from public, anon, authenticated;
grant execute on function public.read_design(uuid), public.all_designs(), public.save_design(jsonb), public.save_print_files(jsonb),
  public.set_design_status(uuid[], text), public.delete_design(uuid), public.save_collection(text, text, text[]),
  public.all_walls(), public.save_wall(uuid, text, jsonb), public.publish_wall(uuid), public.archive_wall(uuid),
  public.drop_wall_draft(uuid), public.all_settings(), public.save_settings(jsonb), public.note_build(), public.print_queue(),
  public.save_print_run(uuid, uuid[], jsonb), public.print_again(uuid), public.money_report()
  to authenticated;
