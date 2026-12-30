-- What the owner does with an order: stages, payments, proofs, costs and notes.
-- Owners never write to a table. They call the functions below, and each one asks owner_access() first.

create function public.require_owner() returns text
language plpgsql stable security definer set search_path = ''
as $$
begin
  if public.owner_access() <> 'owner' then
    raise exception 'Only for owners' using errcode = '42501';
  end if;
  return auth.uid()::text;
end
$$;

alter table public.orders
  -- For the design requests in it. Null until the owner named a price.
  add column quote integer check (quote >= 0),
  add column discount integer not null default 0 check (discount >= 0),
  -- What the shop pays, for the money report. The customer pays `delivery`.
  add column courier_cost integer not null default 0 check (courier_cost >= 0),
  add column packing_cost integer not null default 0 check (packing_cost >= 0),
  add column courier_name text check (length(courier_name) <= 60),
  add column courier_number text check (length(courier_number) <= 60),
  add column private_note text not null default '' check (length(private_note) <= 4000),
  add column printed_at timestamptz,
  -- When it was delivered or cancelled. Its photos are deleted some time after.
  add column closed_at timestamptz;

do $$
declare
  old_rule text;
begin
  select conname into strict old_rule from pg_constraint
  where conrelid = 'public.orders'::regclass and contype = 'c' and pg_get_constraintdef(oid) like '%total = (prints%';
  execute format('alter table public.orders drop constraint %I', old_rule);
end
$$;
alter table public.orders add constraint orders_total_adds_up
  check (total = prints + coalesce(quote, 0) + coalesce(delivery, 0) - discount);

-- Whoever changes the stage, the customer too, this keeps the date right
create function public.note_closing() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.stage in ('delivered', 'cancelled') then
    if old.stage not in ('delivered', 'cancelled') then
      new.closed_at := now();
    end if;
  else
    new.closed_at := null;
  end if;
  return new;
end
$$;
create trigger note_closing before update of stage on public.orders
  for each row execute function public.note_closing();

-- Money that came in or went back. A wrong entry is crossed out and stays readable.
create table public.payments (
  -- Made in the browser, so pressing twice records it once
  id uuid primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null check (kind in ('payment', 'refund')),
  amount integer not null check (amount > 0),
  method text not null check (method in ('upi', 'cash', 'bank', 'other')),
  received_on date not null,
  note text not null default '' check (length(note) <= 300),
  recorded_at timestamptz not null default now(),
  recorded_by text not null,
  voided_at timestamptz
);
create index on public.payments (order_id);
create index on public.payments (received_on);

-- A finished custom design, sent to the customer on WhatsApp. The files stay on the owner's computer.
-- Only the newest version counts, so a changed design needs a new yes.
create table public.proofs (
  id uuid primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  item_id uuid not null references public.order_items (id) on delete cascade,
  version integer not null check (version > 0),
  -- [{name, bytes, sha256, width, height, size, copies}]
  files jsonb not null check (jsonb_typeof(files) = 'array' and jsonb_array_length(files) between 1 and 40),
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  unique (item_id, version)
);
create index on public.proofs (order_id);

alter table public.payments enable row level security;
alter table public.proofs enable row level security;
revoke all on public.payments, public.proofs from anon, authenticated;
grant select on public.payments, public.proofs to authenticated;
grant select, insert, update, delete on public.payments, public.proofs to service_role;
create policy "owners read payments" on public.payments
  for select to authenticated using ((select public.is_owner()));
create policy "owners read proofs" on public.proofs
  for select to authenticated using ((select public.is_owner()));

-- What keeps an order out of the printer, besides the payment
create function public.order_gaps(p_order uuid) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'quoteMissing', o.quote_needed and o.quote is null,
    'photoMissing', exists (
      select 1 from public.customizations c
      join public.order_items i on i.id = c.item_id
      left join public.assets a on a.id = c.asset_id
      where c.order_id = o.id and i.kind <> 'request' and (a.id is null or a.deleted_at is not null)
    ),
    'proofOpen', exists (
      select 1 from public.order_items i
      where i.order_id = o.id and i.kind = 'request' and not coalesce((
        select p.approved_at is not null from public.proofs p where p.item_id = i.id order by p.version desc limit 1
      ), false)
    )
  ) from public.orders o where o.id = p_order
$$;

-- One line of a list
create function public.order_summary(o public.orders) returns jsonb
language sql stable set search_path = ''
as $$
  select jsonb_build_object(
    'reference', o.reference, 'stage', o.stage, 'payment', o.payment, 'handover', o.handover,
    'firstName', o.first_name, 'total', o.total, 'createdAt', o.created_at, 'printedAt', o.printed_at,
    'photosLater', o.photos = 'whatsapp',
    'pieces', (select coalesce(sum(i.quantity * coalesce(
        case when i.kind in ('cards', 'addOn') then (select sum(c.copies) from public.customizations c where c.item_id = i.id) end, 1)), 0)
      from public.order_items i where i.order_id = o.id and i.kind <> 'request'),
    -- A few of its designs, to know it by sight
    'pictures', (select coalesce(jsonb_agg(picture order by at), '[]') from (
      select p.picture, min(coalesce(w.place, i.place) * 1000 + i.place) as at
      from public.order_items i
      join public.products p on p.slug = i.product_slug
      left join public.order_walls w on w.id = i.wall_id
      where i.order_id = o.id group by p.picture order by at limit 5) as few)
  ) || public.order_gaps(o.id)
$$;

-- Everything about one order, for its page and for the printer
create function public.order_details(o public.orders) returns jsonb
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
        'x', i.x, 'y', i.y, 'details', i.details, 'picture', d.picture,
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

create function public.read_order(p_reference text) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  o public.orders;
begin
  select * into o from public.orders where reference = p_reference;
  if not found then
    return null;
  end if;
  return public.order_details(o) || jsonb_build_object(
    'payments', (select coalesce(jsonb_agg(jsonb_build_object(
        'id', p.id, 'kind', p.kind, 'amount', p.amount, 'method', p.method, 'receivedOn', p.received_on, 'note', p.note,
        'voided', p.voided_at is not null) order by p.recorded_at), '[]')
      from public.payments p where p.order_id = o.id),
    'events', (select coalesce(jsonb_agg(jsonb_build_object(
        'at', e.at, 'who', case when e.actor = me then 'you' when e.actor in ('customer', 'daily job') then e.actor else 'another owner' end,
        'event', e.event, 'details', e.details) order by e.id desc), '[]')
      from public.order_events e where e.order_id = o.id)
  );
end
$$;

-- The three questions of the first screen, and what is ready to be packed
create function public.today_board() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (
    with open as (
      select o, case
        when o.stage in ('received', 'awaiting_message') and o.payment <> 'paid' then 'reply'
        when o.stage in ('quoted', 'confirmed') and o.payment <> 'paid' then 'pay'
        when o.stage in ('confirmed', 'in_production') and o.printed_at is null then 'print'
        when o.stage in ('in_production', 'packed', 'ready_for_pickup') then 'send'
      end as list
      from public.orders o
      where o.stage not in ('delivered', 'cancelled', 'shipped')
        -- Many people save an order and never send the message
        and (o.stage <> 'awaiting_message' or o.created_at > now() - interval '7 days')
    ), ranked as (
      -- A message that has arrived comes before one that may never come. Then the one that waits longest.
      select o, list, row_number() over (partition by list order by (o).stage = 'awaiting_message', (o).created_at) as rank
      from open where list is not null
    )
    select jsonb_object_agg(l.list, jsonb_build_object(
      'count', (select count(*) from ranked r where r.list = l.list),
      'orders', (select coalesce(jsonb_agg(public.order_summary(r.o) order by r.rank), '[]') from ranked r where r.list = l.list and r.rank <= 8)))
    from (values ('reply'), ('pay'), ('print'), ('send')) as l (list)
  );
end
$$;

-- `p_search` is a reference, or part of one, or a first name. The days are days in India.
create function public.find_orders(p_search text default '', p_stage text default null, p_payment text default null,
  p_from date default null, p_to date default null, p_skip integer default 0) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  page constant integer := 30;
  wanted text := replace(replace(replace(trim(p_search), '\', '\\'), '%', '\%'), '_', '\_');
begin
  perform public.require_owner();
  return (
    with found as (
      select o.* from public.orders o
      where (wanted = '' or o.reference ilike '%' || wanted || '%' or o.first_name ilike wanted || '%')
        and (p_stage is null or o.stage = p_stage)
        and (p_payment is null or o.payment = p_payment)
        and (p_from is null or o.created_at >= p_from::timestamp at time zone 'Asia/Kolkata')
        and (p_to is null or o.created_at < (p_to + 1)::timestamp at time zone 'Asia/Kolkata')
    )
    select jsonb_build_object(
      'total', (select count(*) from found),
      'orders', (select coalesce(jsonb_agg(public.order_summary(f) order by f.created_at desc), '[]')
        from (select * from found order by created_at desc limit page offset greatest(p_skip, 0)) f))
  );
end
$$;

create function public.add_event(p_order uuid, p_actor text, p_event text, p_details jsonb default null) returns void
language sql set search_path = ''
as $$ insert into public.order_events (order_id, actor, event, details) values (p_order, p_actor, p_event, p_details) $$;

-- Answers null when it moved, and otherwise why it did not. `p_from` is the stage on the owner's screen:
-- two owners cannot move one order twice.
create function public.move_order(p_order uuid, p_from text, p_to text, p_reason text default null) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  o public.orders;
  gaps jsonb;
  -- The same table as in app/domain/order-stage.ts
  steps constant jsonb := '{
    "awaiting_message": ["received", "quoted", "confirmed"],
    "received": ["quoted", "confirmed", "awaiting_message"],
    "quoted": ["confirmed", "received"],
    "confirmed": ["in_production", "quoted"],
    "in_production": ["packed", "confirmed"],
    "packed": ["shipped", "ready_for_pickup", "in_production"],
    "shipped": ["delivered", "packed"],
    "ready_for_pickup": ["delivered", "packed"],
    "delivered": ["shipped", "ready_for_pickup"],
    "cancelled": ["received"]
  }';
begin
  select * into o from public.orders where id = p_order for update;
  if not found or o.stage <> p_from then
    return 'changed';
  end if;
  if p_to = 'cancelled' then
    if o.stage = 'cancelled' then return 'notAllowed'; end if;
    if coalesce(trim(p_reason), '') = '' then return 'reasonMissing'; end if;
  elsif not coalesce(steps -> o.stage ? p_to, false)
    or (p_to = 'shipped' and o.handover <> 'delivery') or (p_to = 'ready_for_pickup' and o.handover <> 'pickup') then
    return 'notAllowed';
  elsif p_to = 'in_production' and o.stage = 'confirmed' then
    gaps := public.order_gaps(o.id);
    if (gaps ->> 'quoteMissing')::boolean then return 'quoteMissing'; end if;
    if o.payment <> 'paid' then return 'unpaid'; end if;
    if (gaps ->> 'photoMissing')::boolean then return 'photoMissing'; end if;
    if (gaps ->> 'proofOpen')::boolean then return 'proofOpen'; end if;
  end if;
  update public.orders set stage = p_to, updated_at = now(),
    cancel_reason = case when p_to = 'cancelled' then left(trim(p_reason), 300) end
  where id = o.id;
  perform public.add_event(o.id, me, 'stage', jsonb_strip_nulls(jsonb_build_object(
    'from', o.stage, 'to', p_to, 'reason', case when p_to = 'cancelled' then left(trim(p_reason), 300) end)));
  return null;
end
$$;

-- Works out from the payments whether an order is paid. A paid order is a confirmed one.
create function public.settle_order(p_order uuid, p_actor text) returns void
language plpgsql set search_path = ''
as $$
declare
  o public.orders;
  came integer;
  went integer;
  state text;
begin
  select * into o from public.orders where id = p_order for update;
  select coalesce(sum(amount) filter (where kind = 'payment'), 0), coalesce(sum(amount) filter (where kind = 'refund'), 0)
    into came, went from public.payments where order_id = p_order and voided_at is null;
  state := case
    when came > 0 and went >= came then 'refunded'
    when came > 0 and came - went >= o.total and not (o.quote_needed and o.quote is null) then 'paid'
    -- Part of a paid order was given back. It stays paid.
    when o.payment = 'paid' and came >= o.total and went > 0 then 'paid'
    else 'unpaid' end;
  if state <> o.payment then
    update public.orders set payment = state, updated_at = now() where id = p_order;
    perform public.add_event(p_order, p_actor, 'payment', jsonb_build_object('from', o.payment, 'to', state));
  end if;
  if state = 'paid' and o.stage in ('awaiting_message', 'received', 'quoted') then
    update public.orders set stage = 'confirmed' where id = p_order;
    perform public.add_event(p_order, p_actor, 'stage', jsonb_build_object('from', o.stage, 'to', 'confirmed'));
  end if;
end
$$;

create function public.record_payment(p_id uuid, p_order uuid, p_kind text, p_amount integer, p_method text,
  p_received_on date, p_note text default '') returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  here integer;
begin
  perform 1 from public.orders where id = p_order for update;
  if not found then return 'gone'; end if;
  if p_received_on > (now() at time zone 'Asia/Kolkata')::date then return 'future'; end if;
  if exists (select 1 from public.payments where id = p_id) then return null; end if;
  if p_kind = 'refund' then
    select coalesce(sum(case kind when 'payment' then amount else -amount end), 0) into here
    from public.payments where order_id = p_order and voided_at is null;
    if p_amount > here then return 'tooMuch'; end if;
  end if;
  insert into public.payments (id, order_id, kind, amount, method, received_on, note, recorded_by)
  values (p_id, p_order, p_kind, p_amount, p_method, p_received_on, left(trim(p_note), 300), me);
  perform public.add_event(p_order, me, p_kind, jsonb_build_object('amount', p_amount, 'method', p_method));
  perform public.settle_order(p_order, me);
  return null;
end
$$;

create function public.void_payment(p_id uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  gone public.payments;
  here integer;
begin
  perform 1 from public.orders where id = (select order_id from public.payments where id = p_id) for update;
  select * into gone from public.payments where id = p_id and voided_at is null;
  if not found then return 'gone'; end if;
  if gone.kind = 'payment' then
    select coalesce(sum(case kind when 'payment' then amount else -amount end), 0) - gone.amount into here
    from public.payments where order_id = gone.order_id and voided_at is null;
    -- More would have gone back than ever came in
    if here < 0 then return 'refundFirst'; end if;
  end if;
  update public.payments set voided_at = now() where id = p_id;
  perform public.add_event(gone.order_id, me, 'crossedOut', jsonb_build_object('kind', gone.kind, 'amount', gone.amount));
  perform public.settle_order(gone.order_id, me);
  return null;
end
$$;

create function public.price_order(p_order uuid, p_quote integer, p_delivery integer, p_discount integer) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  o public.orders;
begin
  select * into o from public.orders where id = p_order for update;
  if not found then return 'gone'; end if;
  if p_quote is not null and not o.quote_needed then return 'noRequest'; end if;
  if p_discount > o.prints + coalesce(p_quote, 0) + coalesce(p_delivery, 0) then return 'tooMuch'; end if;
  if (p_quote, p_delivery, p_discount) is not distinct from (o.quote, o.delivery, o.discount) then return null; end if;
  update public.orders set quote = p_quote, delivery = p_delivery, discount = p_discount, updated_at = now(),
    total = prints + coalesce(p_quote, 0) + coalesce(p_delivery, 0) - p_discount
  where id = p_order;
  perform public.add_event(p_order, me, 'price', jsonb_build_object('from', o.total,
    'to', o.prints + coalesce(p_quote, 0) + coalesce(p_delivery, 0) - p_discount));
  perform public.settle_order(p_order, me);
  return null;
end
$$;

create function public.note_sending(p_order uuid, p_courier_name text, p_courier_number text, p_courier_cost integer,
  p_packing_cost integer) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
begin
  update public.orders set courier_name = nullif(trim(p_courier_name), ''), courier_number = nullif(trim(p_courier_number), ''),
    courier_cost = p_courier_cost, packing_cost = p_packing_cost, updated_at = now()
  where id = p_order;
  if not found then return 'gone'; end if;
  perform public.add_event(p_order, me, 'sending', null);
  return null;
end
$$;

create function public.write_note(p_order uuid, p_note text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
begin
  update public.orders set private_note = trim(p_note), updated_at = now() where id = p_order;
  if not found then return 'gone'; end if;
  perform public.add_event(p_order, me, 'note', null);
  return null;
end
$$;

-- A new proof is a new version, and nobody has approved it yet
create function public.add_proof(p_id uuid, p_item uuid, p_files jsonb) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  its_order uuid;
  next integer;
begin
  select order_id into its_order from public.order_items where id = p_item and kind = 'request';
  if not found then return 'gone'; end if;
  perform 1 from public.orders where id = its_order for update;
  if exists (select 1 from public.proofs where id = p_id) then return null; end if;
  select coalesce(max(version), 0) + 1 into next from public.proofs where item_id = p_item;
  insert into public.proofs (id, order_id, item_id, version, files) values (p_id, its_order, p_item, next, p_files);
  perform public.add_event(its_order, me, 'proof', jsonb_build_object('version', next));
  return null;
end
$$;

create function public.approve_proof(p_proof uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  p public.proofs;
begin
  perform 1 from public.orders where id = (select order_id from public.proofs where id = p_proof) for update;
  select * into p from public.proofs where id = p_proof;
  if not found or exists (select 1 from public.proofs where item_id = p.item_id and version > p.version) then
    return 'changed';
  end if;
  if p.approved_at is null then
    update public.proofs set approved_at = now() where id = p_proof;
    perform public.add_event(p.order_id, me, 'approved', jsonb_build_object('version', p.version));
  end if;
  return null;
end
$$;

-- A photo that the customer sent on WhatsApp, or a better one. First a place in the store, and once the server
-- has looked at the file, the print gets it.
create function public.expect_photo(p_place uuid, p_bytes integer, p_width integer, p_height integer) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  its_order uuid;
  made public.assets;
begin
  perform public.require_owner();
  select order_id into its_order from public.customizations where id = p_place;
  if not found then return null; end if;
  insert into public.assets (photo, path, bytes, width, height)
  values ('owner', its_order || '/' || gen_random_uuid() || '.jpg', p_bytes, p_width, p_height) returning * into made;
  return jsonb_build_object('id', made.id, 'path', made.path);
end
$$;

create function public.read_expected_photo(p_asset uuid) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return (select jsonb_build_object('path', path, 'bytes', bytes, 'width', width, 'height', height)
    from public.assets where id = p_asset and photo = 'owner' and checked_at is null);
end
$$;

-- The server looks at the file before it calls this
create function public.use_photo(p_asset uuid, p_place uuid) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me text := public.require_owner();
  its_order uuid;
  before uuid;
begin
  select order_id, asset_id into its_order, before from public.customizations where id = p_place for update;
  update public.assets set checked_at = now(), order_id = its_order
  where id = p_asset and photo = 'owner' and checked_at is null and path like its_order || '/%';
  if not found then return 'gone'; end if;
  update public.customizations set asset_id = p_asset where id = p_place;
  -- The old file belongs to no order now, so the daily job takes it, unless another print uses it
  update public.assets a set order_id = null
  where a.id = before and not exists (select 1 from public.customizations c where c.asset_id = a.id);
  perform public.add_event(its_order, me, 'photo', null);
  return null;
end
$$;

-- `newest_orders` was the list of Stage 6. `find_orders` takes its place.
drop function public.newest_orders(integer);

revoke execute on function public.require_owner(), public.note_closing(), public.order_gaps(uuid),
  public.order_summary(public.orders), public.order_details(public.orders), public.read_order(text), public.today_board(),
  public.find_orders(text, text, text, date, date, integer), public.add_event(uuid, text, text, jsonb),
  public.move_order(uuid, text, text, text), public.settle_order(uuid, text),
  public.record_payment(uuid, uuid, text, integer, text, date, text), public.void_payment(uuid),
  public.price_order(uuid, integer, integer, integer), public.note_sending(uuid, text, text, integer, integer),
  public.write_note(uuid, text), public.add_proof(uuid, uuid, jsonb), public.approve_proof(uuid),
  public.expect_photo(uuid, integer, integer, integer), public.read_expected_photo(uuid), public.use_photo(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.read_order(text), public.today_board(),
  public.find_orders(text, text, text, date, date, integer), public.move_order(uuid, text, text, text),
  public.record_payment(uuid, uuid, text, integer, text, date, text), public.void_payment(uuid),
  public.price_order(uuid, integer, integer, integer), public.note_sending(uuid, text, text, integer, integer),
  public.write_note(uuid, text), public.add_proof(uuid, uuid, jsonb), public.approve_proof(uuid),
  public.expect_photo(uuid, integer, integer, integer), public.read_expected_photo(uuid),
  public.use_photo(uuid, uuid)
  to authenticated;
