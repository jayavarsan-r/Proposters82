import { layoutOf, sizesOf } from '~/domain/arrange';
import type { Crop } from '~/domain/crop';
import type { Gifts } from '~/domain/gifts';
import { priceLine, priceWall } from '~/domain/pricing';
import type { PosterSize } from '~/domain/sizes';
import type { Product } from '~/domain/catalogue';
import { EMPTY_WALL } from '~/domain/walls';
import { cutOf } from '~/lib/own-photos';
import type { CheckedOrder } from './prepare.server';

interface WallRow {
  id: string;
  place: number;
  slug: string;
  name: string;
  free: boolean;
  gap: number;
  width: number;
  height: number;
  saving: number;
  price: number;
}
interface ItemRow {
  id: string;
  wall_id: string | null;
  place: number;
  kind: 'poster' | 'cards' | 'addOn' | 'strip' | 'calendar' | 'request' | 'set' | 'gift';
  quantity: number;
  price: number | null;
  size: PosterSize | null;
  wide: boolean;
  enlarged: boolean;
  product_slug: string | null;
  sku: string | null;
  title: string;
  x: number | null;
  y: number | null;
  details: Record<string, unknown> | null;
}
interface CustomizationRow {
  item_id: string;
  place: number;
  asset_id: string | null;
  crop: Crop | null;
  caption: string;
  copies: number;
}

/** An order as `save_order` in the database takes it. The names are those of the columns. */
export interface OrderRecord {
  id: string;
  reference: string;
  handover: 'delivery' | 'pickup';
  first_name: string;
  pin: string | null;
  address: string | null;
  prints: number;
  delivery: number | null;
  total: number;
  quote_needed: boolean;
  photos: 'none' | 'uploaded' | 'whatsapp';
  message: string;
  walls: WallRow[];
  items: ItemRow[];
  customizations: CustomizationRow[];
}

/**
 * Writes an order down so that it can be printed without the shop's lists of today: titles, codes,
 * places and prices are copied. `assetOf` gives the stored file of a photo, or null when it comes later.
 */
export function writeRecord(
  { request, groups, quote, rules, pin, address, withPhotos }: CheckedOrder,
  reference: string,
  message: string,
  assetOf: (photo: string) => string | null,
  gifts: Gifts = { cards: [], posters: [] },
): OrderRecord {
  const walls: WallRow[] = [];
  const items: ItemRow[] = [];
  const customizations: CustomizationRow[] = [];

  const addItem = (row: Pick<ItemRow, 'place' | 'kind' | 'title'> & Partial<ItemRow>): string => {
    const id = crypto.randomUUID();
    items.push({
      id, wall_id: null, quantity: 1, price: null, size: null, wide: false, enlarged: false,
      product_slug: null, sku: null, x: null, y: null, details: null, ...row,
    });
    return id;
  };
  const addPhoto = (item: string, place: number, photo: string, crop: Crop | null, caption = '', copies = 1) =>
    customizations.push({ item_id: item, place, asset_id: assetOf(photo), crop, caption, copies });
  const addPoster = (product: Product, size: PosterSize, row: Pick<ItemRow, 'place'> & Partial<ItemRow>) => {
    const cut = request.cuts.find(({ id }) => id === cutOf(product.slug));
    const item = addItem({
      kind: 'poster',
      size,
      title: product.title,
      wide: product.wide === true,
      enlarged: product.enlarged?.includes(size) === true,
      ...(!product.own && { product_slug: product.slug, sku: product.sku }),
      ...row,
    });
    if (cut) addPhoto(item, 0, cut.photo, cut.crop);
  };

  let freePhotos = quote.free.photos > 0;
  for (const [place, group] of groups.entries()) {
    if (group.kind === 'wall') {
      const { item, template, prints } = group;
      const sizes = sizesOf(template, item.free);
      const layout = layoutOf(template, item);
      const { saving, total } = priceWall(template, sizes, rules, prints);
      const id = crypto.randomUUID();
      walls.push({
        id, place, slug: template.slug, name: template.slug === EMPTY_WALL.slug ? 'Own wall' : template.name,
        free: item.free !== undefined, gap: item.gap, ...layout.size, saving, price: total,
      });
      prints.forEach((product, slot) => {
        const { x, y } = layout.prints[slot]!;
        addPoster(product, sizes[slot]!, { wall_id: id, place: slot, x, y });
      });
      continue;
    }
    const price = priceLine(group.line, rules);
    if (group.kind === 'poster') {
      addPoster(group.product, group.item.size, { place, quantity: group.item.quantity, price });
      continue;
    }
    if (group.kind === 'set') {
      // What it was made of, so the order stays readable when the shop changes it
      const { slug, sku, title, kind, tier, sheets, width, height } = group.set;
      addItem({ place, kind: 'set', title, sku, quantity: group.item.quantity, price, details: { slug, kind, tier, ...sheets, width, height } });
      continue;
    }
    const { item } = group;
    switch (item.kind) {
      case 'cards':
      case 'addOn': {
        const id = addItem({ place, kind: item.kind, title: item.kind === 'cards' ? 'Polaroid-style prints' : '4 added photos', price: item.kind === 'addOn' && freePhotos ? 0 : price });
        // The offer is for one set of four
        if (item.kind === 'addOn') freePhotos = false;
        item.cards.forEach((card, index) => addPhoto(id, index, card.photo, card.crop, card.caption, card.copies));
        break;
      }
      case 'strip': {
        const id = addItem({ place, kind: 'strip', title: 'Photo strip', quantity: item.quantity, price, details: { caption: item.caption, borders: rules.stripBorders } });
        item.shots.forEach((shot, index) => addPhoto(id, index, shot.photo, shot.crop));
        break;
      }
      case 'calendar': {
        const id = addItem({ place, kind: 'calendar', title: `Photo calendar ${item.year}`, quantity: item.quantity, price, details: { year: item.year } });
        item.shots.forEach((shot, index) => addPhoto(id, index, shot.photo, shot.crop));
        break;
      }
      case 'request': {
        const { format, style, text, colours, notes } = item;
        const id = addItem({ place, kind: 'request', title: 'Design request', details: { format, style, text, colours, notes } });
        [...new Set(item.photos)].forEach((photo, index) => addPhoto(id, index, photo, null));
      }
    }
  }

  const GIFT = { price: 0, details: { gift: true } };
  gifts.posters.forEach((product, at) => addPoster(product, 'a4', { place: groups.length + at, ...GIFT }));
  gifts.cards.forEach(({ title, slug, sku }, at) =>
    addItem({ kind: 'gift', place: groups.length + gifts.posters.length + at, title, product_slug: slug, sku, ...GIFT }));

  return {
    id: crypto.randomUUID(),
    reference,
    handover: request.handover,
    first_name: request.firstName,
    pin,
    address,
    prints: quote.prints,
    delivery: quote.delivery,
    total: quote.knownTotal,
    quote_needed: quote.quoteNeeded,
    photos: !withPhotos ? 'none' : request.photosLater ? 'whatsapp' : 'uploaded',
    message,
    walls,
    items,
    customizations,
  };
}
