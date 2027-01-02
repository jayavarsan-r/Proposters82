-- PP-A3-14 was renamed from "White Shirt" before `note_first_published` came, so its address changed with its name, and the
-- wall Double Feature lost it. It gets its address back and keeps its new name. In any other database this finds nothing.
update public.products set slug = 'white-shirt'
where sku = 'PP-A3-14' and slug = 'vijay-white-shirt'
  and not exists (select 1 from public.products where slug = 'white-shirt');
