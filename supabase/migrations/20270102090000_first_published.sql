-- `published_at` says that a design was in the shop. Without it the portal offers to delete the design, and its address
-- follows a new title. `add_catalogue` puts designs in the shop without going through `set_design_status`, so the first
-- 331 had none. Now the table itself keeps it, whoever publishes.
create function public.note_first_published() returns trigger
language plpgsql set search_path = ''
as $$
begin
  new.published_at := now();
  return new;
end
$$;
revoke execute on function public.note_first_published() from public, anon, authenticated, service_role;
create trigger note_first_published before insert or update of status on public.products
  for each row when (new.status = 'published' and new.published_at is null)
  execute function public.note_first_published();

update public.products set published_at = created_at where status = 'published' and published_at is null;
