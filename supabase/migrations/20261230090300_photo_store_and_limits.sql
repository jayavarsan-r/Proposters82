-- The private store for customer photos. There is no access rule for it on purpose: without one, nobody
-- but the server gets in. Customers upload through signed links, and owners look through short-lived ones.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('customer-photos', 'customer-photos', false, 10485760, array['image/jpeg'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Everything in the store, in bytes. The free plan ends at 1 GB.
create function public.storage_used() returns bigint
language sql stable security invoker set search_path = ''
as $$ select coalesce(sum((metadata ->> 'size')::bigint), 0)::bigint from storage.objects $$;
revoke execute on function public.storage_used() from public, anon, authenticated;
grant execute on function public.storage_used() to service_role;

-- Counts requests, so that nobody can flood the shop. `key` never holds an address, only a scrambled one.
create table public.request_limits (
  key text primary key,
  used integer not null,
  ends_at timestamptz not null
);
alter table public.request_limits enable row level security;
revoke all on public.request_limits from anon, authenticated;
grant select, insert, update, delete on public.request_limits to service_role;

-- True while `p_key` has been seen at most `p_most` times in the current stretch of `p_seconds`
create function public.allow_request(p_key text, p_most integer, p_seconds integer) returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  now_used integer;
begin
  delete from public.request_limits where ends_at < now() and key <> p_key;
  insert into public.request_limits as l (key, used, ends_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    used = case when l.ends_at < now() then 1 else l.used + 1 end,
    ends_at = case when l.ends_at < now() then excluded.ends_at else l.ends_at end
  returning used into now_used;
  return now_used <= p_most;
end
$$;
revoke execute on function public.allow_request(text, integer, integer) from public, anon, authenticated;
grant execute on function public.allow_request(text, integer, integer) to service_role;

-- What is still missing before real orders can open. For `npm run check-live`
create function public.setup_state() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'designs', (select count(*) from public.products where status = 'published'),
    'walls', (select count(*) from public.walls where status = 'published'),
    'pins', (select count(*) from public.pin_codes),
    'pinsInTamilNadu', (select count(*) from public.pin_codes where state = 'Tamil Nadu'),
    'owners', (select count(*) from public.owners),
    'whatsapp', (select whatsapp_number is not null from public.settings),
    'photoStorePrivate', (select not public from storage.buckets where id = 'customer-photos')
  )
$$;
revoke execute on function public.setup_state() from public, anon, authenticated;
grant execute on function public.setup_state() to service_role;
