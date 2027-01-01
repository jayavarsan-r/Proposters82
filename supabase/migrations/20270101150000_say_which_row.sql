-- Supabase refuses an update on its API that does not say which row it means ("UPDATE requires a WHERE clause", 21000).
-- These three change the one row of `settings` and did not say so. Nothing else in them is new.

create or replace function public.note_shop_change() returns void
language sql set search_path = ''
as $$ update public.settings set shop_changed_at = now() where only_row $$;

-- Changes only what it is given
create or replace function public.save_settings(p_settings jsonb) returns void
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
    updated_at = now(), shop_changed_at = case when p_settings - '{sheetMargin,templates}'::text[] = '{}' then shop_changed_at else now() end
  where only_row;
  update public.print_templates t set name = coalesce(n.name, t.name), switched_on = coalesce(n."on", t.switched_on), cost = coalesce(n.cost, t.cost)
  from jsonb_to_recordset(coalesce(p_settings -> 'templates', '[]')) as n (slug text, name text, "on" boolean, cost integer)
  where n.slug = t.slug;
end
$$;

create or replace function public.note_build() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  update public.settings set build_asked_at = now() where only_row;
end
$$;
