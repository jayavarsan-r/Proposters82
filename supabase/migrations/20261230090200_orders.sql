-- Orders. Visitors cannot read or write any of this: the shop's server saves orders through the
-- functions below, and only owners read them.

-- One attempt to order. The browser makes the id and keeps it until the order is saved, so pressing
-- the button twice, or again after a lost answer, is the same attempt.
create table public.checkout_sessions (
  id uuid primary key,
  -- What was asked for: the bag, the crops, the first name and the PIN code
  request jsonb not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.checkout_sessions (created_at);

create table public.orders (
  id uuid primary key,
  reference text not null unique check (reference ~ '^PP-[2-9A-HJKMNP-Z]{6}$'),
  -- One attempt makes one order. The session itself is deleted later, so this is not a link.
  checkout_id uuid not null unique,
  stage text not null default 'awaiting_message' check (stage in (
    'awaiting_message', 'received', 'quoted', 'confirmed', 'in_production', 'packed', 'shipped',
    'ready_for_pickup', 'delivered', 'cancelled')),
  payment text not null default 'unpaid' check (payment in ('unpaid', 'paid', 'refunded')),
  cancel_reason text,
  handover text not null check (handover in ('delivery', 'pickup')),
  first_name text not null check (length(first_name) between 1 and 60),
  pin text check (pin ~ '^[1-9][0-9]{5}$'),
  -- Street and town, for the parcel. The daily job deletes it together with the photos.
  address text check (length(address) <= 320),
  -- In paise. `delivery` is null when it is part of the quote.
  prints integer not null check (prints >= 0),
  delivery integer check (delivery >= 0),
  total integer not null check (total >= 0),
  quote_needed boolean not null,
  -- 'whatsapp': the storage was full, so the customer sends the photos there
  photos text not null check (photos in ('none', 'uploaded', 'whatsapp')),
  may_print_at timestamptz,
  message text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (handover = 'pickup' or pin is not null),
  check (photos = 'none' or may_print_at is not null),
  check (total = prints + coalesce(delivery, 0))
);
create index on public.orders (created_at desc);
create index on public.orders (stage, created_at desc);

-- A wall as it was ordered. Later changes to the shop's walls do not reach it.
create table public.order_walls (
  id uuid primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  place integer not null,
  slug text not null,
  name text not null,
  -- Arranged by the customer
  free boolean not null,
  gap integer not null,
  width integer not null,
  height integer not null,
  saving integer not null,
  price integer not null,
  unique (order_id, place)
);

-- One line of the bag, or one print on a wall. Titles and codes are copied, for the same reason.
create table public.order_items (
  id uuid primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  wall_id uuid references public.order_walls (id) on delete cascade,
  -- In the order, or on the wall
  place integer not null,
  kind text not null check (kind in ('poster', 'cards', 'addOn', 'strip', 'calendar', 'request')),
  quantity integer not null check (quantity > 0),
  -- For the whole line. Null for a print on a wall, which has its own price, and for a request.
  price integer,
  size text check (size in ('a3', 'a4', 'a6')),
  wide boolean not null default false,
  enlarged boolean not null default false,
  product_slug text,
  sku text,
  title text not null,
  -- Where a print hangs, from the top left of its wall
  x integer,
  y integer,
  -- A strip's caption, a calendar's year, or what a design request says
  details jsonb,
  check ((kind = 'poster') = (size is not null)),
  check ((wall_id is null) = (x is null) and (x is null) = (y is null))
);
create index on public.order_items (order_id);
create index on public.order_items (wall_id);

-- A customer's photo in the private store. `order_id` is null until an order needs it.
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  checkout_id uuid references public.checkout_sessions (id) on delete set null,
  order_id uuid references public.orders (id) on delete cascade,
  -- Its random id on the customer's phone
  photo text not null,
  path text not null unique,
  bytes integer not null check (bytes > 0),
  width integer not null check (width > 0),
  height integer not null check (height > 0),
  -- When the server looked at the file itself
  checked_at timestamptz,
  -- When the file was deleted. The row stays, so an order can say that its photo is gone.
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (checkout_id, photo, bytes, width, height)
);
create index on public.assets (order_id);
create index on public.assets (created_at) where order_id is null;

-- One photo on one print: which part of it, how often, and what is written under it.
create table public.customizations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  item_id uuid not null references public.order_items (id) on delete cascade,
  place integer not null,
  -- Null when the photo comes on WhatsApp
  asset_id uuid references public.assets (id),
  -- As in app/domain/crop.ts. Null for a photo that goes with a design request.
  crop jsonb,
  caption text not null default '',
  copies integer not null default 1 check (copies > 0),
  unique (item_id, place)
);
create index on public.customizations (order_id);
create index on public.customizations (asset_id);

-- Who changed an order, and when. Rows are only ever added.
create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  at timestamptz not null default now(),
  -- 'customer', 'daily job' or the user id of an owner
  actor text not null,
  event text not null,
  details jsonb
);
create index on public.order_events (order_id, at);

alter table public.checkout_sessions enable row level security;
alter table public.orders enable row level security;
alter table public.order_walls enable row level security;
alter table public.order_items enable row level security;
alter table public.assets enable row level security;
alter table public.customizations enable row level security;
alter table public.order_events enable row level security;

revoke all on public.checkout_sessions, public.orders, public.order_walls, public.order_items, public.assets,
  public.customizations, public.order_events from anon, authenticated;
grant select on public.orders, public.order_walls, public.order_items, public.assets, public.customizations,
  public.order_events to authenticated;
grant select, insert, update, delete on public.checkout_sessions, public.orders, public.order_walls,
  public.order_items, public.assets, public.customizations to service_role;
grant select, insert on public.order_events to service_role;

create policy "owners read orders" on public.orders
  for select to authenticated using ((select public.is_owner()));
create policy "owners read ordered walls" on public.order_walls
  for select to authenticated using ((select public.is_owner()));
create policy "owners read ordered items" on public.order_items
  for select to authenticated using ((select public.is_owner()));
create policy "owners read photo records" on public.assets
  for select to authenticated using ((select public.is_owner()));
create policy "owners read crops and captions" on public.customizations
  for select to authenticated using ((select public.is_owner()));
create policy "owners read the history" on public.order_events
  for select to authenticated using ((select public.is_owner()));

-- Starts an attempt, or takes it up again with what is in the bag now. Answers with the order when this
-- attempt already made one, and otherwise with a place in the store for each photo.
create function public.start_checkout(p_checkout uuid, p_request jsonb, p_photos jsonb) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  made public.orders;
  asked jsonb;
begin
  insert into public.checkout_sessions (id, request) values (p_checkout, p_request) on conflict do nothing;
  select request into asked from public.checkout_sessions where id = p_checkout for update;
  select * into made from public.orders where checkout_id = p_checkout;
  if found then
    return jsonb_build_object('order', jsonb_build_object(
      -- The photos may have been written again, and the order may take the place of another one
      'reference', made.reference, 'message', made.message,
      'same', asked - '{photos,replaces}'::text[] = p_request - '{photos,replaces}'::text[]));
  end if;

  update public.checkout_sessions set request = p_request, updated_at = now() where id = p_checkout;
  -- A photo cut to another size is another file. The old one is left for the daily clean-up.
  insert into public.assets (checkout_id, photo, path, bytes, width, height)
  select p_checkout, photo, p_checkout || '/' || gen_random_uuid() || '.jpg', bytes, width, height
  from jsonb_to_recordset(p_photos) as list (photo text, bytes integer, width integer, height integer)
  on conflict do nothing;
  return jsonb_build_object('photos', (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', a.id, 'photo', a.photo, 'path', a.path, 'bytes', a.bytes, 'width', a.width, 'height', a.height,
      'checked', a.checked_at is not null)), '[]')
    from public.assets a
    join jsonb_to_recordset(p_photos) as list (photo text, bytes integer, width integer, height integer)
      using (photo, bytes, width, height)
    where a.checkout_id = p_checkout
  ));
end
$$;

create function public.read_checkout(p_checkout uuid) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'request', s.request,
    'order', (select jsonb_build_object('reference', o.reference, 'message', o.message)
      from public.orders o where o.checkout_id = s.id),
    'photos', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', a.id, 'photo', a.photo, 'path', a.path, 'bytes', a.bytes, 'width', a.width, 'height', a.height,
        'checked', a.checked_at is not null)), '[]')
      from public.assets a where a.checkout_id = s.id)
  ) from public.checkout_sessions s where s.id = p_checkout
$$;

-- What the server found when it looked at the uploaded files. Bad ones are forgotten, so the next try
-- gets a new place for them.
create function public.note_photos(p_checkout uuid, p_good uuid[], p_bad uuid[]) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  update public.assets set checked_at = now()
  where checkout_id = p_checkout and id = any (p_good) and checked_at is null;
  delete from public.assets where checkout_id = p_checkout and id = any (p_bad) and order_id is null;
end
$$;

-- Saves an order in one step: all of it or nothing. The second call for the same attempt answers with
-- the first order. `p_replaces` is the attempt behind an order that the customer went back to change.
create function public.save_order(p_checkout uuid, p_order jsonb, p_replaces uuid default null) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  made public.orders;
  new_order uuid := (p_order ->> 'id')::uuid;
  needed uuid[];
  replaced uuid;
begin
  -- The second of two calls at the same moment waits here until the first is done
  perform 1 from public.checkout_sessions where id = p_checkout for update;
  if not found then
    raise exception 'There is no such checkout' using errcode = 'P0002';
  end if;
  select * into made from public.orders where checkout_id = p_checkout;
  if found then
    return jsonb_build_object('reference', made.reference, 'message', made.message);
  end if;

  insert into public.orders (id, reference, checkout_id, handover, first_name, pin, address, prints, delivery, total,
    quote_needed, photos, may_print_at, message)
  select new_order, o.reference, p_checkout, o.handover, o.first_name, o.pin, o.address, o.prints, o.delivery, o.total,
    o.quote_needed, o.photos, case when o.photos <> 'none' then now() end, o.message
  from jsonb_populate_record(null::public.orders, p_order) as o;

  insert into public.order_walls (id, order_id, place, slug, name, free, gap, width, height, saving, price)
  select id, new_order, place, slug, name, free, gap, width, height, saving, price
  from jsonb_populate_recordset(null::public.order_walls, p_order -> 'walls');

  insert into public.order_items (id, order_id, wall_id, place, kind, quantity, price, size, wide, enlarged,
    product_slug, sku, title, x, y, details)
  select id, new_order, wall_id, place, kind, quantity, price, size, wide, enlarged, product_slug, sku, title,
    x, y, nullif(details, 'null')
  from jsonb_populate_recordset(null::public.order_items, p_order -> 'items');

  insert into public.customizations (order_id, item_id, place, asset_id, crop, caption, copies)
  select new_order, item_id, place, asset_id, nullif(crop, 'null'), caption, copies
  from jsonb_populate_recordset(null::public.customizations, p_order -> 'customizations');

  -- Every photo must be from this attempt, and looked at
  select array_agg(distinct asset_id) into needed
  from public.customizations where order_id = new_order and asset_id is not null;
  update public.assets set order_id = new_order
  where id = any (needed) and checkout_id = p_checkout and checked_at is not null;
  if (select count(*) from public.assets where order_id = new_order) <> coalesce(cardinality(needed), 0) then
    raise exception 'A photo of this order is missing' using errcode = 'P0001';
  end if;

  insert into public.order_events (order_id, actor, event) values (new_order, 'customer', 'saved');

  -- Only while the shop has not answered it. After that, the owner sorts it out on WhatsApp.
  update public.orders
  set stage = 'cancelled', cancel_reason = 'Changed by the customer. The new order is ' || (p_order ->> 'reference'),
    updated_at = now()
  where checkout_id = p_replaces and checkout_id <> p_checkout and stage = 'awaiting_message'
  returning id into replaced;
  if replaced is not null then
    insert into public.order_events (order_id, actor, event, details)
    values (replaced, 'customer', 'replaced', jsonb_build_object('by', p_order ->> 'reference'));
  end if;

  return jsonb_build_object('reference', p_order ->> 'reference', 'message', p_order ->> 'message');
end
$$;

revoke execute on function public.start_checkout(uuid, jsonb, jsonb), public.read_checkout(uuid),
  public.note_photos(uuid, uuid[], uuid[]), public.save_order(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.start_checkout(uuid, jsonb, jsonb), public.read_checkout(uuid),
  public.note_photos(uuid, uuid[], uuid[]), public.save_order(uuid, jsonb, uuid) to service_role;

-- The newest orders for the portal. The access rules above decide: anyone else gets an empty list.
create function public.newest_orders(p_most integer default 50) returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'reference', o.reference, 'stage', o.stage, 'handover', o.handover, 'firstName', o.first_name,
    'total', o.total, 'quoteNeeded', o.quote_needed, 'photos', o.photos, 'createdAt', o.created_at
  ) order by o.created_at desc), '[]')
  from (select * from public.orders order by created_at desc limit least(p_most, 200)) o
$$;
revoke execute on function public.newest_orders(integer) from public, anon;
grant execute on function public.newest_orders(integer) to authenticated;
