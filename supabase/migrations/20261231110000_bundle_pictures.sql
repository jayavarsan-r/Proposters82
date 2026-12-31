-- For `npm run upload-catalogue -- --pictures`: another picture for bundles that are there already, such as the guide
-- that shows where each sheet goes. [{id, pictures}], with all pictures of the bundle. Only drafts change.
-- Answers with the ids it changed.
create function public.set_bundle_pictures(p_bundles jsonb) returns jsonb
language sql security invoker set search_path = ''
as $$
  with changed as (
    update public.bundles b set pictures = list.pictures, updated_at = now()
    from jsonb_to_recordset(p_bundles) as list (id uuid, pictures jsonb)
    where b.id = list.id and b.status = 'draft'
    returning b.id
  )
  select coalesce(jsonb_agg(id), '[]') from changed
$$;
revoke execute on function public.set_bundle_pictures(jsonb) from public, anon, authenticated;
grant execute on function public.set_bundle_pictures(jsonb) to service_role;
