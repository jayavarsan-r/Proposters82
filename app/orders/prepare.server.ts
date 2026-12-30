import type { ShopData } from '~/data/shop-data';
import { checkDeliveryPin } from '~/domain/delivery';
import { whatsappLink, writeOrderMessage } from '~/domain/order-message';
import { quoteBag } from '~/domain/pricing';
import { createReference } from '~/domain/reference';
import { countEnlarged, hasPhotos, readBag } from '~/lib/bag';
import { describeBlocker, orderRequestSchema, type OrderResult } from './order';

/**
 * Checks an order and writes its message. Every price comes from the shop's data. The total sent
 * by the browser is only compared, never used. Nothing is saved: that is Stage 6.
 */
export async function prepareOrder(input: unknown, shop: ShopData): Promise<OrderResult> {
  const request = orderRequestSchema.safeParse(input);
  if (!request.success) {
    return { status: 'refused', message: 'We could not read this bag. Reload the page and try again.' };
  }
  const { items, handover, firstName, pin, mayPrint, shownTotal } = request.data;
  const [walls, products, rules, findPinState, whatsappNumber] = await Promise.all([
    shop.walls(),
    shop.products(),
    shop.rules(),
    shop.findPinState(),
    shop.whatsappNumber(),
  ]);

  const { groups, gone } = readBag(items, walls, products);
  if (gone.length > 0) {
    return {
      status: 'refused',
      message: 'Something in your bag is no longer sold. Remove it, then try again.',
    };
  }

  const pinCheck = handover === 'delivery' ? checkDeliveryPin(pin, findPinState) : null;
  const errors = {
    ...(firstName === '' && { firstName: 'Enter your first name, so we know who to ask for.' }),
    ...(pinCheck && !pinCheck.ok && { pin: pinCheck.message }),
    ...(hasPhotos(items) && !mayPrint && { mayPrint: 'Tick this first. We only print photos you may use.' }),
  };
  if (Object.keys(errors).length > 0) return { status: 'fieldErrors', errors };

  const lines = groups.map(({ line }) => line);
  const quote = quoteBag(lines, handover, rules);
  if (quote.knownTotal !== shownTotal) return { status: 'priceChanged', quote };
  if (quote.blockers.length > 0) {
    return { status: 'refused', message: quote.blockers.map(describeBlocker).join(' ') };
  }

  const reference = createReference();
  const message = writeOrderMessage({
    reference,
    lines,
    quote,
    handover,
    enlarged: countEnlarged(groups),
    ...(pinCheck?.ok && { pin: pinCheck.pin }),
  });
  return {
    status: 'ready',
    order: {
      reference,
      message,
      whatsappUrl: whatsappNumber === null ? null : whatsappLink(whatsappNumber, message),
    },
  };
}
