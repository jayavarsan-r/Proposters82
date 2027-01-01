-- Offers: what people get for free or for less. They are rules of the shop like its prices, and the owner changes them in Settings.
update public.settings set rules = rules || '{"offers": {
  "cards": {"from": 34900, "count": 5},
  "posters": {"from": 74900, "count": 2},
  "photos": {"from": 99900},
  "a6": {"of": 12, "free": 2},
  "wallPhoto": {"off": 5000, "from": 34900}
}}' where not rules ? 'offers';

-- A surprise print is a line of its own. A mystery poster is a poster that costs nothing.
alter table public.order_items drop constraint order_items_kind_check;
alter table public.order_items add constraint order_items_kind_check
  check (kind in ('poster', 'cards', 'addOn', 'strip', 'calendar', 'request', 'set', 'gift'));

-- Designs in the shop that can be printed now. Only these are given away, or a free poster would stop the whole order.
create function public.printable_designs() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(p.slug), '[]')
  from public.products p
  where p.status = 'published' and exists (select 1 from public.print_files f where f.product_id = p.id)
$$;
revoke execute on function public.printable_designs() from public, anon, authenticated;
grant execute on function public.printable_designs() to service_role;
