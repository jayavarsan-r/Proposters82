-- For the launch: the shop's own texts on its help pages, and how often walls are opened, changed and ordered.

-- What it was, and the texts
create or replace function public.shop_settings() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'rules', rules, 'whatsappNumber', whatsapp_number, 'stallAddress', stall_address, 'stallHours', stall_hours, 'policies', policies
  ) from public.settings
$$;

-- Numbers and nothing about who it was: no address, no id, no time of day. "Order saved" is not here, because
-- the orders themselves say it exactly.
create table public.event_counts (
  day date not null,
  event text not null check (event in ('wallOpened', 'firstEdit', 'wallAdded', 'whatsappOpened')),
  -- The address of a ready wall, or "empty". Nothing when it is not about one wall
  wall text not null default '',
  times integer not null default 0 check (times >= 0),
  primary key (day, event, wall)
);
alter table public.event_counts enable row level security;
revoke all on public.event_counts from anon, authenticated;
grant select on public.event_counts to authenticated;
grant select, insert, update, delete on public.event_counts to service_role;
create policy "owners read the counts" on public.event_counts
  for select to authenticated using ((select public.is_owner()));

-- Anybody can cause this, so a wall that does not exist makes no row
create function public.count_event(p_event text, p_wall text) returns void
language sql security invoker set search_path = ''
as $$
  insert into public.event_counts as c (day, event, wall, times)
  select (now() at time zone 'Asia/Kolkata')::date, p_event, p_wall, 1
  where p_wall in ('', 'empty') or exists (select 1 from public.walls where slug = p_wall)
  on conflict (day, event, wall) do update set times = c.times + 1
$$;

-- The last days, today included, from an opened wall to WhatsApp
create function public.wall_report(p_days integer default 30) returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  first_day date := (now() at time zone 'Asia/Kolkata')::date - (p_days - 1);
begin
  perform public.require_owner();
  return jsonb_build_object(
    'totals', (select jsonb_build_object(
        'wallOpened', coalesce(sum(times) filter (where event = 'wallOpened'), 0),
        'firstEdit', coalesce(sum(times) filter (where event = 'firstEdit'), 0),
        'wallAdded', coalesce(sum(times) filter (where event = 'wallAdded'), 0),
        'orderSaved', (select count(*) from public.orders where (created_at at time zone 'Asia/Kolkata')::date >= first_day),
        'whatsappOpened', coalesce(sum(times) filter (where event = 'whatsappOpened'), 0))
      from public.event_counts where day >= first_day),
    'walls', (select coalesce(jsonb_agg(jsonb_build_object('name', name, 'opened', opened, 'added', added) order by opened desc, added desc, name), '[]')
      from (
        select coalesce(v.name, 'Empty wall') as name,
          coalesce(sum(c.times) filter (where c.event = 'wallOpened'), 0) as opened,
          coalesce(sum(c.times) filter (where c.event = 'wallAdded'), 0) as added
        from public.event_counts c
          left join public.walls w on w.slug = c.wall
          left join public.wall_versions v on v.wall_id = w.id and v.version = w.version
        where c.day >= first_day and c.wall <> ''
        group by c.wall, v.name order by 2 desc, 3 desc, 1 limit 8
      ) as best));
end
$$;

revoke execute on function public.count_event(text, text), public.wall_report(integer) from public, anon, authenticated;
grant execute on function public.count_event(text, text) to service_role;
grant execute on function public.wall_report(integer) to authenticated;

-- What it was, counts that are older than a year and a bit, and the addresses of customers, at the same time as
-- their photos (`photos_to_delete`)
create or replace function public.tidy_up() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.checkout_sessions s
  where s.updated_at < now() - (select make_interval(hours => (rules -> 'photoTimes' ->> 'unfinishedHours')::integer) from public.settings)
    and not exists (select 1 from public.assets a where a.checkout_id = s.id and a.order_id is null);
  delete from public.request_limits where ends_at < now();
  delete from public.job_runs where started_at < now() - interval '90 days';
  delete from public.event_counts where day < now() - interval '400 days';
  update public.orders o set address = null
  from (select make_interval(days => (rules -> 'photoTimes' ->> 'unconfirmedDays')::integer) as unconfirmed,
    make_interval(days => (rules -> 'photoTimes' ->> 'closedDays')::integer) as closed from public.settings) as times
  where o.address is not null and case
    when o.stage in ('delivered', 'cancelled') then o.closed_at < now() - times.closed
    when o.stage in ('awaiting_message', 'received', 'quoted') then o.created_at < now() - times.unconfirmed
    else false end;
end
$$;

-- For `npm run check-live`: what it was, and the texts that customers must find
create or replace function public.setup_state() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'designs', (select count(*) from public.products where status = 'published'),
    'walls', (select count(*) from public.walls where status = 'published'),
    'pins', (select count(*) from public.pin_codes),
    'pinsInTamilNadu', (select count(*) from public.pin_codes where state = 'Tamil Nadu'),
    'owners', (select count(*) from public.owners),
    'whatsapp', (select whatsapp_number is not null from public.settings),
    'stall', (select stall_address is not null from public.settings),
    'textsMissing', (select coalesce(jsonb_agg(name), '[]') from unnest(array['shipping', 'returns', 'seller', 'grievance']) as name
      where coalesce((select policies ->> name from public.settings), '') = ''),
    'photoStorePrivate', (select not public from storage.buckets where id = 'customer-photos'),
    'backupsPrivate', (select not public from storage.buckets where id = 'backups'),
    'picturesPublic', (select public from storage.buckets where id = 'design-pictures'),
    'lastJob', (select max(finished_at) from public.job_runs)
  )
$$;
