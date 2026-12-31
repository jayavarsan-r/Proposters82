import type { ShopData } from '~/data/shop-data';
import { checkDeliveryPin } from '~/domain/delivery';
import { whatsappLink, writeOrderMessage } from '~/domain/order-message';
import { quoteBag, type BagQuote } from '~/domain/pricing';
import { createReference } from '~/domain/reference';
import type { ShopRules } from '~/domain/pricing';
import { toCard } from '~/domain/sets';
import { countEnlarged, hasPhotos, readBag, type BagGroup } from '~/lib/bag';
import { describeBlocker, orderRequestSchema, type OrderRequest, type OrderResult, type PreparedOrder } from './order';

/** An order with nothing wrong with it, and what the shop asks for it now. */
export interface CheckedOrder {
  status: 'sound';
  request: OrderRequest;
  groups: BagGroup[];
  quote: BagQuote;
  rules: ShopRules;
  /** Null for stall pickup. */
  pin: string | null;
  /** For the parcel: street and town, on lines of their own. Never in the message. */
  address: string | null;
  withPhotos: boolean;
}

export const UNREADABLE = { status: 'refused', message: 'We could not read this bag. Reload the page and try again.' } as const;

/**
 * Checks an order. Every price comes from the shop's data. The total sent by the browser is only
 * compared, never used.
 */
export async function checkOrder(input: unknown, shop: ShopData): Promise<CheckedOrder | Exclude<OrderResult, { status: 'ready' }>> {
  const parsed = orderRequestSchema.safeParse(input);
  if (!parsed.success) return UNREADABLE;
  const request = parsed.data;
  const { items, handover, firstName, address, town, mayPrint, shownTotal } = request;
  const [walls, older, products, sets, rules] = await Promise.all([
    shop.walls(), shop.olderWalls(), shop.products(), items.some(({ kind }) => kind === 'set') ? shop.sets() : [], shop.rules(),
  ]);

  const { groups, gone } = readBag(items, [...walls, ...older], products, sets.map(toCard));
  if (gone.length > 0) {
    return {
      status: 'refused',
      message: 'Something in your bag is no longer sold. Remove it, then try again.',
    };
  }

  const delivery = handover === 'delivery';
  const pinCheck = delivery ? await checkDeliveryPin(request.pin, shop.findPinState) : null;
  const withPhotos = hasPhotos(items);
  const errors = {
    ...(firstName === '' && { firstName: 'Enter your first name, so we know who to ask for.' }),
    ...(delivery && address.length < 5 && { address: 'Enter your house number, street and area.' }),
    ...(delivery && town.length < 2 && { town: 'Enter your town or city.' }),
    ...(pinCheck && !pinCheck.ok && { pin: pinCheck.message }),
    ...(withPhotos && !mayPrint && { mayPrint: 'Tick this first. We only print photos you may use.' }),
  };
  if (Object.keys(errors).length > 0) return { status: 'fieldErrors', errors };

  const quote = quoteBag(groups.map(({ line }) => line), handover, rules);
  if (quote.knownTotal !== shownTotal) return { status: 'priceChanged', quote };
  if (quote.blockers.length > 0) {
    return { status: 'refused', message: quote.blockers.map(describeBlocker).join(' ') };
  }
  return { status: 'sound', request, groups, quote, rules, pin: pinCheck?.ok ? pinCheck.pin : null, address: delivery ? `${address}\n${town}` : null, withPhotos };
}

export const messageFor = ({ request, groups, quote, pin, withPhotos }: CheckedOrder, reference: string): string =>
  writeOrderMessage({
    reference,
    lines: groups.map(({ line }) => line),
    quote,
    handover: request.handover,
    enlarged: countEnlarged(groups),
    photosLater: withPhotos && request.photosLater,
    ...(pin !== null && { pin }),
  });

export async function readyOrder(order: Omit<PreparedOrder, 'whatsappUrl'>, shop: ShopData): Promise<OrderResult> {
  const number = await shop.whatsappNumber();
  return { status: 'ready', order: { ...order, whatsappUrl: number === null ? null : whatsappLink(number, order.message) } };
}

/** The demo: checks an order and writes its message. Nothing is saved. */
export async function prepareOrder(input: unknown, shop: ShopData): Promise<OrderResult> {
  const checked = await checkOrder(input, shop);
  if (checked.status !== 'sound') return checked;
  const reference = createReference();
  return readyOrder({ saved: false, reference, message: messageFor(checked, reference) }, shop);
}
