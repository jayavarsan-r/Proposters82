import type { Paise } from './money';
import type { ShopSet } from './sets';
import type { PosterSize, StripBorders } from './sizes';
import { slotSizes, type WallTemplate } from './walls';

/** Every price and rule the owner can change. */
export interface ShopRules {
  poster: Record<PosterSize, Paise>;
  card: Paise;
  strip: Paise;
  /** One add-on is four Polaroid-style prints of the customer's photos. */
  cardAddOn: Paise;
  /** Null keeps the photo calendar out of the shop. */
  calendar: Paise | null;
  minimumPieces: { a6: number; card: number; strip: number };
  delivery: { charge: Paise; freeFrom: Paise; minimumOrder: Paise };
  stripBorders: StripBorders;
  /** When customers' photos are deleted. */
  photoTimes: { unfinishedHours: number; unconfirmedDays: number; closedDays: number };
}

export const describePhotoTimes = ({ unfinishedHours, unconfirmedDays, closedDays }: ShopRules['photoTimes']): string =>
  `We delete them ${closedDays} days after delivery, or after ${unconfirmedDays} days if you do not confirm. An order you do not finish: after ${unfinishedHours} hours.`;

/** A design with a price of its own in some sizes. */
export interface Priced {
  prices?: Partial<Record<PosterSize, Paise>>;
}

/** What one poster costs. Most designs have the usual price of their size. */
export const posterPrice = (size: PosterSize, rules: ShopRules, design?: Priced): Paise =>
  design?.prices?.[size] ?? rules.poster[size];

export type BagLine =
  | { kind: 'poster'; size: PosterSize; quantity: number; design?: Priced }
  | {
      kind: 'wall';
      template: WallTemplate;
      sizes: readonly PosterSize[];
      /** What hangs there, in the same order. */
      designs?: readonly Priced[];
      quantity: number;
      /** Arranged by the customer, so the template's name no longer says what it is. */
      free?: boolean;
    }
  | { kind: 'set'; set: Pick<ShopSet, 'slug' | 'kind' | 'title' | 'price'>; quantity: number }
  | { kind: 'card'; quantity: number }
  | { kind: 'strip'; quantity: number }
  | { kind: 'cardAddOn'; quantity: number }
  | { kind: 'calendar'; quantity: number }
  | { kind: 'designRequest'; quantity?: number };

export type Handover = 'delivery' | 'pickup';

export type Blocker =
  | { reason: 'piecesShort'; item: 'a6' | 'card' | 'strip'; addMore: number }
  | { reason: 'belowMinimumOrder'; addMore: Paise }
  | { reason: 'addOnNeedsPoster' }
  | { reason: 'notOnSale'; item: 'calendar' };

export interface BagQuote {
  prints: Paise;
  /** Null when nothing has a price yet, so delivery is part of the owner's quote. */
  delivery: Paise | null;
  /** Everything with a known price. Never the final amount while `quoteNeeded` is true. */
  knownTotal: Paise;
  quoteNeeded: boolean;
  /** How much more earns free delivery, or null when it does not apply. */
  addForFreeDelivery: Paise | null;
  /** There is an A3, an A4 or a wall, so the four photos may be added. */
  canAddPhotos: boolean;
  blockers: Blocker[];
}

export interface WallPrice {
  separately: Paise;
  saving: Paise;
  total: Paise;
}

/**
 * The set saving survives a design swap and extra posters. It goes when a size changes or a print is
 * removed: then the set is not whole any more.
 */
export function priceWall(
  template: WallTemplate,
  sizes: readonly PosterSize[],
  rules: ShopRules,
  designs: readonly (Priced | undefined)[] = [],
): WallPrice {
  const separately = sizes.reduce((total, size, slot) => total + posterPrice(size, rules, designs[slot]), 0);
  const left = [...sizes];
  const whole = slotSizes(template).every((size) => {
    const at = left.indexOf(size);
    if (at >= 0) left.splice(at, 1);
    return at >= 0;
  });
  const saving = whole ? template.setSaving : 0;
  return { separately, saving, total: separately - saving };
}

function assertQuantity(quantity: number) {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new RangeError(`Quantity must be a whole number from 1, not ${quantity}`);
  }
}

function priceLine(line: BagLine, rules: ShopRules): Paise {
  if (line.kind === 'designRequest') return 0;
  assertQuantity(line.quantity);
  switch (line.kind) {
    case 'poster':
      return posterPrice(line.size, rules, line.design) * line.quantity;
    case 'wall':
      return priceWall(line.template, line.sizes, rules, line.designs).total * line.quantity;
    case 'set':
      return line.set.price * line.quantity;
    case 'calendar':
      return (rules.calendar ?? 0) * line.quantity;
    case 'card':
    case 'strip':
    case 'cardAddOn':
      return rules[line.kind] * line.quantity;
  }
}

export function quoteBag(lines: readonly BagLine[], handover: Handover, rules: ShopRules): BagQuote {
  const pieces = { a6: 0, card: 0, strip: 0 };
  let prints = 0;
  let quoteNeeded = false;
  let hasAddOn = false;
  let carriesAddOn = false;
  const blockers: Blocker[] = [];

  for (const line of lines) {
    prints += priceLine(line, rules);
    switch (line.kind) {
      case 'poster':
        if (line.size === 'a6') pieces.a6 += line.quantity;
        else carriesAddOn = true;
        break;
      case 'wall':
        pieces.a6 += line.sizes.filter((size) => size === 'a6').length * line.quantity;
        carriesAddOn = true;
        break;
      case 'set':
        // It is sold as it is, so its A6 prints are no order of single ones
        carriesAddOn = true;
        break;
      case 'card':
      case 'strip':
        pieces[line.kind] += line.quantity;
        break;
      case 'cardAddOn':
        hasAddOn = true;
        break;
      case 'calendar':
        if (rules.calendar === null) blockers.push({ reason: 'notOnSale', item: 'calendar' });
        break;
      case 'designRequest':
        quoteNeeded = true;
        break;
    }
  }

  for (const item of ['a6', 'card', 'strip'] as const) {
    const short = rules.minimumPieces[item] - pieces[item];
    if (pieces[item] > 0 && short > 0) blockers.push({ reason: 'piecesShort', item, addMore: short });
  }
  if (hasAddOn && !carriesAddOn) blockers.push({ reason: 'addOnNeedsPoster' });

  let delivery: Paise | null = 0;
  let addForFreeDelivery: Paise | null = null;
  if (handover === 'delivery' && lines.length > 0) {
    const { charge, freeFrom, minimumOrder } = rules.delivery;
    if (quoteNeeded && prints === 0) {
      delivery = null;
    } else {
      delivery = prints >= freeFrom ? 0 : charge;
      if (prints < freeFrom) addForFreeDelivery = freeFrom - prints;
      // A quote will raise the amount by an unknown sum, so the minimum cannot be judged yet.
      if (!quoteNeeded && prints < minimumOrder) {
        blockers.push({ reason: 'belowMinimumOrder', addMore: minimumOrder - prints });
      }
    }
  }

  return {
    prints,
    delivery,
    knownTotal: prints + (delivery ?? 0),
    quoteNeeded,
    addForFreeDelivery,
    canAddPhotos: carriesAddOn,
    blockers,
  };
}
