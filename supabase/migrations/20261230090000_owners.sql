-- Who may open the owner portal. A login alone is not enough: the person must be on this list and must
-- have passed the second step. Both are checked here, so no page of the site can forget to.

create table public.owners (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.owners enable row level security;
revoke all on public.owners from anon, authenticated;
grant select, insert, delete on public.owners to service_role;

-- 'signedOut', 'notInvited', 'needsCode' or 'owner'
create function public.owner_access() returns text
language sql stable security definer set search_path = ''
as $$
  select case
    when auth.uid() is null then 'signedOut'
    when not exists (select 1 from public.owners where user_id = auth.uid()) then 'notInvited'
    when coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then 'needsCode'
    else 'owner'
  end
$$;
revoke execute on function public.owner_access() from public, anon;
grant execute on function public.owner_access() to authenticated;

-- For the access rules of every other table
create function public.is_owner() returns boolean
language sql stable security invoker set search_path = ''
as $$ select public.owner_access() = 'owner' $$;
revoke execute on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- `npm run add-owner` makes the login first, then puts it on the list with this
create function public.add_owner(p_email text) returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  found_user uuid;
begin
  select id into found_user from auth.users where lower(email) = lower(p_email);
  if found_user is null then
    return false;
  end if;
  insert into public.owners (user_id) values (found_user) on conflict do nothing;
  return true;
end
$$;
revoke execute on function public.add_owner(text) from public, anon, authenticated;
grant execute on function public.add_owner(text) to service_role;
