-- The daily job: deletes photos that are no longer needed, and once a week makes a backup. All of it is for
-- the server only. Every step can be done again without harm, because the job may be called twice.

-- Pictures of designs that were added in the portal. Everyone may see them; only the server puts them there.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-pictures', 'design-pictures', true, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do update
set public = true, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('backups', 'backups', false, 52428800, array['application/json'])
on conflict (id) do update
set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create table public.job_runs (
  id bigint generated always as identity primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  photos_deleted integer not null default 0,
  backup text,
  -- What went wrong, in words without anything about a customer
  problems text[] not null default '{}'
);
alter table public.job_runs enable row level security;
revoke all on public.job_runs from anon, authenticated;
grant select on public.job_runs to authenticated;
grant select, insert, update, delete on public.job_runs to service_role;
create policy "owners read what the daily job did" on public.job_runs
  for select to authenticated using ((select public.is_owner()));

-- Files that must go now, at most `p_most`. The times are in the settings.
create function public.photos_to_delete(p_most integer default 500) returns text[]
language sql stable security invoker set search_path = ''
as $$
  with times as (
    select make_interval(hours => (rules -> 'photoTimes' ->> 'unfinishedHours')::integer) as unfinished,
      make_interval(days => (rules -> 'photoTimes' ->> 'unconfirmedDays')::integer) as unconfirmed,
      make_interval(days => (rules -> 'photoTimes' ->> 'closedDays')::integer) as closed
    from public.settings
  ), due as (
    select a.path from public.assets a cross join times t left join public.orders o on o.id = a.order_id
    where a.deleted_at is null and case
      when o.id is null then a.created_at < now() - t.unfinished
      when o.stage in ('delivered', 'cancelled') then o.closed_at < now() - t.closed
      when o.stage in ('awaiting_message', 'received', 'quoted') then o.created_at < now() - t.unconfirmed
      else false end
    union
    -- A file that no record knows, for example of a try that was given up
    select f.name from storage.objects f cross join times t
    where f.bucket_id = 'customer-photos' and f.created_at < now() - t.unfinished
      and not exists (select 1 from public.assets a where a.path = f.name and a.deleted_at is null)
  )
  select coalesce(array_agg(path), '{}') from (select path from due order by path limit p_most) as batch
$$;

-- After the files are gone. An order keeps a line that says its photo was deleted.
create function public.note_deleted(p_paths text[]) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  insert into public.order_events (order_id, actor, event, details)
  select order_id, 'daily job', 'photosDeleted', jsonb_build_object('photos', count(*))
  from public.assets where path = any (p_paths) and order_id is not null and deleted_at is null group by order_id;
  update public.assets set deleted_at = now() where path = any (p_paths) and order_id is not null and deleted_at is null;
  delete from public.assets a where path = any (p_paths) and order_id is null
    and not exists (select 1 from public.customizations c where c.asset_id = a.id);
end
$$;

-- Attempts to order, with the names and PIN codes in them. The order itself has its own copy.
create function public.tidy_up() returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  delete from public.checkout_sessions s
  where s.updated_at < now() - (select make_interval(hours => (rules -> 'photoTimes' ->> 'unfinishedHours')::integer) from public.settings)
    and not exists (select 1 from public.assets a where a.checkout_id = s.id and a.order_id is null);
  delete from public.request_limits where ends_at < now();
  delete from public.job_runs where started_at < now() - interval '90 days';
end
$$;

create function public.start_job() returns jsonb
language sql security invoker set search_path = ''
as $$
  with run as (insert into public.job_runs default values returning id)
  select jsonb_build_object('run', (select id from run),
    -- Every seven days, with half a day of play because the job has no exact hour
    'backupDue', not exists (select 1 from public.job_runs where backup is not null and started_at > now() - interval '6 days 12 hours'),
    'shopChangedAt', (select shop_changed_at from public.settings))
$$;
-- The job started a build, because the owner changed something and did not ask for one
create function public.note_build_by_job() returns void
language sql security invoker set search_path = ''
as $$ update public.settings set build_asked_at = now() where true $$;
create function public.finish_job(p_run bigint, p_photos integer, p_backup text, p_problems text[]) returns void
language sql security invoker set search_path = ''
as $$
  update public.job_runs set finished_at = now(), photos_deleted = p_photos, backup = p_backup, problems = p_problems where id = p_run
$$;

-- Everything that cannot be made again, in the order in which it can be put back
create function public.backup_tables() returns text[]
language sql immutable set search_path = ''
as $$
  select array['collections', 'products', 'variants', 'design_costs', 'print_files', 'walls', 'wall_versions', 'wall_drafts', 'settings',
    'print_templates', 'orders', 'order_walls', 'order_items', 'assets', 'customizations', 'proofs', 'payments', 'print_sheets', 'order_events']
$$;

create function public.make_backup() returns jsonb
language plpgsql stable security invoker set search_path = ''
as $$
declare
  name text;
  rows jsonb;
  tables jsonb := '{}';
begin
  foreach name in array public.backup_tables() loop
    execute format('select coalesce(jsonb_agg(to_jsonb(t)), ''[]'') from public.%I t', name) into rows;
    tables := tables || jsonb_build_object(name, rows);
  end loop;
  return jsonb_build_object('shop', 'Pro Posters', 'version', 1, 'madeAt', now(), 'tables', tables);
end
$$;

-- Puts a backup into a database that has no orders yet. What `npm run fill-database` put there is replaced.
create function public.restore_backup(p_backup jsonb) returns jsonb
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
  delete from public.products where true;
  delete from public.collections where true;
  foreach name in array public.backup_tables() loop
    execute format('insert into public.%1$I %2$s select * from jsonb_populate_recordset(null::public.%1$I, $1)', name,
      -- The number of an event is made by the database, and here the old one is kept
      case name when 'order_events' then 'overriding system value' else '' end)
      using case name
        -- The attempt behind a photo is not in the backup
        when 'assets' then (select coalesce(jsonb_agg(a || '{"checkout_id": null}'), '[]') from jsonb_array_elements(p_backup -> 'tables' -> name) as a)
        else p_backup -> 'tables' -> name end;
    get diagnostics total = row_count;
    counts := counts || jsonb_build_object(name, total);
  end loop;
  perform setval(pg_get_serial_sequence('public.order_events', 'id'), (select coalesce(max(id), 0) + 1 from public.order_events), false);
  return counts;
end
$$;

-- For the first screen of the portal
create function public.portal_state() returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  return jsonb_build_object(
    'shopChangedAt', (select shop_changed_at from public.settings),
    'buildAskedAt', (select build_asked_at from public.settings),
    'whatsapp', (select whatsapp_number is not null from public.settings),
    'lastJob', (select jsonb_build_object('at', started_at, 'finished', finished_at is not null, 'photos', photos_deleted, 'problems', problems)
      from public.job_runs order by id desc limit 1),
    'lastBackup', (select max(started_at) from public.job_runs where backup is not null));
end
$$;

revoke execute on function public.photos_to_delete(integer), public.note_deleted(text[]), public.tidy_up(), public.start_job(), public.note_build_by_job(),
  public.finish_job(bigint, integer, text, text[]), public.backup_tables(), public.make_backup(), public.restore_backup(jsonb),
  public.portal_state() from public, anon, authenticated;
grant execute on function public.photos_to_delete(integer), public.note_deleted(text[]), public.tidy_up(), public.start_job(), public.note_build_by_job(),
  public.finish_job(bigint, integer, text, text[]), public.backup_tables(), public.make_backup(), public.restore_backup(jsonb)
  to service_role;
grant execute on function public.portal_state() to authenticated;
grant usage, select, update on all sequences in schema public to service_role;

-- For `npm run check-live`: what it was, and the two new stores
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
    'photoStorePrivate', (select not public from storage.buckets where id = 'customer-photos'),
    'backupsPrivate', (select not public from storage.buckets where id = 'backups'),
    'picturesPublic', (select public from storage.buckets where id = 'design-pictures'),
    'lastJob', (select max(finished_at) from public.job_runs)
  )
$$;
