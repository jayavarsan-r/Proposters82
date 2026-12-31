-- Split posters and wall collections go on sale: visitors read the published ones, an order can hold them, and the
-- owner prices and publishes them in the portal. The print planner knows the file of every sheet.
grant select on public.bundles to anon;
create policy "everyone reads published bundles" on public.bundles
  for select to anon, authenticated using (status = 'published');

-- Apart from shop_catalogue(), because only a few pages need them
create function public.shop_bundles() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'kind', b.kind, 'slug', b.slug, 'sku', b.sku, 'title', b.title, 'description', b.description, 'searchWords', b.search_words,
    'category', b.category, 'tier', b.tier, 'configuration', b.configuration, 'width', b.width, 'height', b.height,
    'sheets', jsonb_build_object('a3', b.a3, 'a4', b.a4, 'a6', b.a6), 'pictures', b.pictures, 'price', b.price
  ) order by b.place, b.slug), '[]')
  -- An owner may read the drafts too, and they are not in the shop either
  from public.bundles b where b.status = 'published'
$$;
revoke execute on function public.shop_bundles() from public;
grant execute on function public.shop_bundles() to anon, authenticated, service_role;

-- The full-size file of each sheet. The files stay on the owner's computer, as in print_files.
create table public.bundle_files (
  bundle_id uuid not null references public.bundles (id) on delete cascade,
  -- The number of the sheet in the guide, from 1
  place integer not null check (place > 0),
  size text not null check (size in ('a3', 'a4', 'a6')),
  title text not null check (length(title) between 1 and 200),
  -- With its folder: many sets have a "01-Top.png"
  name text not null check (length(name) between 1 and 300),
  bytes bigint not null check (bytes > 0),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  added_at timestamptz not null default now(),
  primary key (bundle_id, place)
);
alter table public.bundle_files enable row level security;
revoke all on public.bundle_files from anon, authenticated;
grant select on public.bundle_files to authenticated;
grant select, insert, update, delete on public.bundle_files to service_role;
create policy "owners read the print files of bundles" on public.bundle_files
  for select to authenticated using ((select public.is_owner()));

-- For `npm run upload-catalogue -- --print-files`: [{id, files: [{place, size, title, name, bytes, sha256, width, height}]}].
-- The new list of a bundle takes the place of its old one. Answers with the ids it knows.
create function public.set_bundle_files(p_bundles jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  known uuid[];
begin
  select coalesce(array_agg(b.id), '{}') into known
  from public.bundles b join jsonb_array_elements(p_bundles) as list (one) on (one ->> 'id')::uuid = b.id;
  delete from public.bundle_files where bundle_id = any (known);
  insert into public.bundle_files (bundle_id, place, size, title, name, bytes, sha256, width, height)
  select (one ->> 'id')::uuid, f.place, f.size, f.title, f.name, f.bytes, f.sha256, f.width, f.height
  from jsonb_array_elements(p_bundles) as list (one)
  cross join jsonb_to_recordset(one -> 'files') as f (place integer, size text, title text, name text, bytes bigint, sha256 text, width integer, height integer)
  where (one ->> 'id')::uuid = any (known);
  return to_jsonb(known);
end
$$;
revoke execute on function public.set_bundle_files(jsonb) from public, anon, authenticated;
grant execute on function public.set_bundle_files(jsonb) to service_role;

-- As before, and how many of its sheets have a print file
create or replace function public.all_bundles() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'kind', b.kind, 'slug', b.slug, 'sku', b.sku, 'title', b.title, 'description', b.description, 'searchWords', b.search_words,
      'category', b.category, 'tier', b.tier, 'configuration', b.configuration, 'width', b.width, 'height', b.height,
      'sheets', jsonb_build_object('a3', b.a3, 'a4', b.a4, 'a6', b.a6), 'pictures', b.pictures, 'price', b.price, 'status', b.status,
      'printFiles', (select count(*) from public.bundle_files f where f.bundle_id = b.id)
    ) order by b.place, b.slug), '[]')
    from public.bundles b);
end
$$;

-- One price for many. Null takes it away, which only one that is not in the shop allows.
create function public.price_bundles(p_ids uuid[], p_price integer) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  perform 1 from public.bundles where id = any (p_ids) order by id for update;
  if p_price is null and exists (select 1 from public.bundles where id = any (p_ids) and status = 'published') then return 'inShop'; end if;
  update public.bundles set price = p_price, updated_at = now() where id = any (p_ids) and price is distinct from p_price;
  perform public.note_shop_change();
  return null;
end
$$;

-- 'published', 'archived' or 'draft', for many at once. All of them or none.
create function public.set_bundle_status(p_ids uuid[], p_status text) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  perform 1 from public.bundles where id = any (p_ids) order by id for update;
  if p_status = 'published' and exists (select 1 from public.bundles where id = any (p_ids) and price is null) then return 'noPrice'; end if;
  update public.bundles set status = p_status, updated_at = now() where id = any (p_ids) and status <> p_status;
  perform public.note_shop_change();
  return null;
end
$$;
revoke execute on function public.price_bundles(uuid[], integer), public.set_bundle_status(uuid[], text) from public, anon, authenticated;
grant execute on function public.price_bundles(uuid[], integer), public.set_bundle_status(uuid[], text) to authenticated;

-- A set in an order is one line. Its code leads to its picture and its print files, and `details` holds what it was made of.
alter table public.order_items drop constraint order_items_kind_check;
alter table public.order_items add constraint order_items_kind_check
  check (kind in ('poster', 'cards', 'addOn', 'strip', 'calendar', 'request', 'set'));

-- As before, and with sets: each sheet is a piece
create or replace function public.order_summary(o public.orders) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'reference', o.reference, 'stage', o.stage, 'payment', o.payment, 'handover', o.handover,
    'firstName', o.first_name, 'total', o.total, 'createdAt', o.created_at, 'printedAt', o.printed_at,
    'photosLater', o.photos = 'whatsapp',
    'pieces', (select coalesce(sum(i.quantity * coalesce(
        case when i.kind in ('cards', 'addOn') then (select sum(c.copies) from public.customizations c where c.item_id = i.id)
          when i.kind = 'set' then (i.details ->> 'a3')::integer + (i.details ->> 'a4')::integer + (i.details ->> 'a6')::integer end, 1)), 0)
      from public.order_items i where i.order_id = o.id and i.kind <> 'request'),
    -- A few of its designs, to know it by sight
    'pictures', (select coalesce(jsonb_agg(picture order by at), '[]') from (
      select s.picture, min(coalesce(w.place, i.place) * 1000 + i.place) as at
      from public.order_items i
      join lateral (
        select p.picture from public.products p where i.kind <> 'set' and p.slug = i.product_slug
        union all
        select b.pictures -> 0 ->> 'picture' from public.bundles b where i.kind = 'set' and b.sku = i.sku
      ) as s on true
      left join public.order_walls w on w.id = i.wall_id
      where i.order_id = o.id group by s.picture order by at limit 5) as few)
  ) || public.order_gaps(o.id)
$$;

create or replace function public.order_details(o public.orders) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'id', o.id, 'reference', o.reference, 'stage', o.stage, 'payment', o.payment, 'handover', o.handover,
    'firstName', o.first_name, 'pin', o.pin, 'address', o.address, 'cancelReason', o.cancel_reason, 'message', o.message,
    'prints', o.prints, 'quoteNeeded', o.quote_needed, 'quote', o.quote, 'delivery', o.delivery, 'discount', o.discount, 'total', o.total,
    'courierCost', o.courier_cost, 'packingCost', o.packing_cost, 'courierName', o.courier_name,
    'courierNumber', o.courier_number, 'privateNote', o.private_note,
    'photosLater', o.photos = 'whatsapp', 'createdAt', o.created_at, 'printedAt', o.printed_at, 'closedAt', o.closed_at,
    'walls', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', w.id, 'place', w.place, 'slug', w.slug, 'name', w.name, 'free', w.free, 'gap', w.gap,
        'width', w.width, 'height', w.height, 'saving', w.saving, 'price', w.price) order by w.place), '[]')
      from public.order_walls w where w.order_id = o.id),
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', i.id, 'wallId', i.wall_id, 'place', i.place, 'kind', i.kind, 'quantity', i.quantity, 'price', i.price,
        'size', i.size, 'wide', i.wide, 'enlarged', i.enlarged, 'slug', i.product_slug, 'sku', i.sku, 'title', i.title,
        'x', i.x, 'y', i.y, 'details', i.details,
        'picture', case when i.kind = 'set' then (select b.pictures -> 0 ->> 'picture' from public.bundles b where b.sku = i.sku) else d.picture end,
        'photos', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', c.id, 'place', c.place, 'crop', c.crop, 'caption', c.caption, 'copies', c.copies,
            'file', case when a.id is not null and a.deleted_at is null then jsonb_build_object(
              'id', a.id, 'path', a.path, 'width', a.width, 'height', a.height) end,
            'deleted', a.deleted_at is not null) order by c.place), '[]')
          from public.customizations c left join public.assets a on a.id = c.asset_id where c.item_id = i.id),
        'proofs', (select coalesce(jsonb_agg(jsonb_build_object(
            'id', p.id, 'version', p.version, 'files', p.files, 'createdAt', p.created_at, 'approvedAt', p.approved_at) order by p.version desc), '[]')
          from public.proofs p where p.item_id = i.id)
      ) order by i.place), '[]')
      from public.order_items i left join public.products d on d.slug = i.product_slug where i.order_id = o.id)
  ) || public.order_gaps(o.id)
$$;

-- As before, and the print files of the sets that wait
create or replace function public.print_queue() returns jsonb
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
      'setFiles', (select coalesce(jsonb_agg(jsonb_build_object('sku', b.sku, 'place', f.place, 'size', f.size, 'title', f.title, 'name', f.name, 'bytes', f.bytes,
          'sha256', f.sha256, 'width', f.width, 'height', f.height) order by b.sku, f.place), '[]')
        from public.bundle_files f join public.bundles b on b.id = f.bundle_id
        where b.sku in (select i.sku from public.order_items i where i.kind = 'set' and i.order_id in (select (o).id from waiting))),
      'today', (select jsonb_build_object('sheets', count(*), 'cost', coalesce(sum(cost), 0))
        from public.print_sheets where printed_on = (now() at time zone 'Asia/Kolkata')::date)
    )
  );
end
$$;

-- What they were, and the print files of bundles
create or replace function public.backup_tables() returns text[]
language sql immutable set search_path = ''
as $$
  select array['collections', 'products', 'variants', 'design_costs', 'print_files', 'walls', 'wall_versions', 'wall_drafts', 'bundles', 'bundle_files', 'settings',
    'print_templates', 'orders', 'order_walls', 'order_items', 'assets', 'customizations', 'proofs', 'payments', 'print_sheets', 'order_events']
$$;
