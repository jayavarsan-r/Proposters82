import { z } from 'zod';
import type { ShopData } from '~/data/shop-data';
import { pickGifts, type Gifts } from '~/domain/gifts';
import type { Supabase } from '~/supabase/client.server';
import type { CheckedOrder } from './prepare.server';

/** The surprises of an order. They are picked once, when it is saved, and only the portal shows them. */
export async function giftsFor({ groups, quote: { free } }: CheckedOrder, { supabase, shop }: { supabase: Supabase; shop: ShopData }): Promise<Gifts> {
  if (free.cards + free.posters === 0) return { cards: [], posters: [] };
  const [products, collections, printable] = await Promise.all([shop.products(), shop.collections(), supabase.asServer('printable_designs')]);
  const prints = groups.flatMap((group) => (group.kind === 'poster' ? [group.product] : group.kind === 'wall' ? group.prints : []));
  // A set says its theme in words, such as "Japanese Art"
  const themes = groups.flatMap((group) => (group.kind === 'set' ? [group.set.category.toLowerCase()] : []));
  return pickGifts(products, free, {
    bought: prints.map(({ slug }) => slug),
    liked: [...prints.flatMap((product) => product.collections), ...collections.filter(({ slug, name }) => themes.includes(name.toLowerCase()) || themes.includes(slug)).map(({ slug }) => slug)],
    printable: z.array(z.string()).parse(printable),
  });
}
