-- The owner corrects the words of a split poster or a wall collection in the portal. Its address stays: search engines, bags and orders know it.
create function public.save_bundle_words(p_id uuid, p_title text, p_description text, p_search_words text[]) returns text
language plpgsql security definer set search_path = ''
as $$
begin
  perform public.require_owner();
  update public.bundles b set
    title = p_title, description = p_description, search_words = p_search_words, updated_at = now(),
    -- "<title>, wall preview" is read aloud to people who cannot see the picture
    pictures = (
      select jsonb_agg(case when starts_with(p.one ->> 'alt', b.title)
        then p.one || jsonb_build_object('alt', p_title || substr(p.one ->> 'alt', length(b.title) + 1)) else p.one end order by p.at)
      from jsonb_array_elements(b.pictures) with ordinality as p (one, at))
  where b.id = p_id;
  if not found then return 'gone'; end if;
  perform public.note_shop_change();
  return null;
end
$$;
revoke execute on function public.save_bundle_words(uuid, text, text, text[]) from public, anon, authenticated;
grant execute on function public.save_bundle_words(uuid, text, text, text[]) to authenticated;
