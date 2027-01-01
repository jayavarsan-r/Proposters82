import { formatRupees } from './money';
import type { BagLine, BagQuote, Handover } from './pricing';
import { fullTitle } from './sets';
import { POSTER_LABEL } from './sizes';
import { countSizes } from './walls';

export interface OrderMessage {
  reference: string;
  lines: readonly BagLine[];
  quote: BagQuote;
  handover: Handover;
  /** Needed for delivery. */
  pin?: string;
  /** How many prints are bigger than their file was made for. */
  enlarged?: number;
  /** The customer sends the photos in the chat. */
  photosLater?: boolean;
}

/** More lines than this and the message only counts pieces. The saved order has the details. */
const MOST_NAMED_LINES = 3;

const count = (quantity: number, one: string, many = `${one}s`) =>
  `${quantity} ${quantity === 1 ? one : many}`;

function describe(line: BagLine): string {
  switch (line.kind) {
    case 'wall':
      if (line.free) return `a wall of ${countSizes(line.sizes)}`;
      return line.quantity === 1 ? line.template.name : `${line.quantity} × ${line.template.name}`;
    case 'set':
      return line.quantity === 1 ? fullTitle(line.set) : `${line.quantity} × ${fullTitle(line.set)}`;
    case 'poster':
      return count(line.quantity, `${POSTER_LABEL[line.size]} print`);
    case 'card':
      return count(line.quantity, 'Polaroid-style print');
    case 'cardAddOn':
      return `${line.quantity * 4} photo prints`;
    case 'strip':
      return count(line.quantity, 'photo strip');
    case 'calendar':
      return count(line.quantity, 'photo calendar');
    case 'designRequest':
      return line.quantity && line.quantity > 1 ? count(line.quantity, 'custom design') : 'a custom design';
  }
}

/** Three A4 designs are three lines in the bag, but read better as "3 A4 prints". */
function mergeSame(lines: readonly BagLine[]): BagLine[] {
  const merged: BagLine[] = [];
  for (const line of lines) {
    const at = merged.findIndex(
      (other) =>
        (line.kind === 'poster' && other.kind === 'poster' && line.size === other.size) ||
        (line.kind === other.kind && line.kind !== 'poster' && line.kind !== 'wall' && line.kind !== 'set') ||
        (line.kind === 'set' && other.kind === 'set' && line.set.slug === other.set.slug) ||
        (line.kind === 'wall' &&
          other.kind === 'wall' &&
          !line.free &&
          !other.free &&
          line.template.slug === other.template.slug),
    );
    const same = merged[at];
    if (same) merged[at] = { ...same, quantity: (same.quantity ?? 1) + (line.quantity ?? 1) };
    else merged.push(line);
  }
  return merged;
}

function countPieces(lines: readonly BagLine[]): string[] {
  const total = { walls: 0, sets: 0, prints: 0, photos: 0, strips: 0, calendars: 0, designs: 0 };
  for (const line of lines) {
    if (line.kind === 'wall') total.walls += line.quantity;
    else if (line.kind === 'set') total.sets += line.quantity;
    else if (line.kind === 'poster') total.prints += line.quantity;
    else if (line.kind === 'card') total.photos += line.quantity;
    else if (line.kind === 'cardAddOn') total.photos += line.quantity * 4;
    else if (line.kind === 'strip') total.strips += line.quantity;
    else if (line.kind === 'calendar') total.calendars += line.quantity;
    else total.designs += line.quantity ?? 1;
  }
  return [
    total.walls && count(total.walls, 'wall'),
    total.sets && count(total.sets, 'set'),
    total.prints && count(total.prints, 'print'),
    total.photos && count(total.photos, 'photo print'),
    total.strips && count(total.strips, 'photo strip'),
    total.calendars && count(total.calendars, 'photo calendar'),
    total.designs && count(total.designs, 'custom design'),
  ].filter((part) => typeof part === 'string');
}

const joinWords = (words: readonly string[]) =>
  words.length < 2 ? words.join('') : `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;

function describeAmount({ quote, handover }: OrderMessage): string {
  if (quote.quoteNeeded && quote.knownTotal === 0) return 'I need a quote for the design.';
  const amount = formatRupees(quote.knownTotal);
  const how = handover === 'delivery' ? `${amount} with delivery` : `${amount}, stall pickup`;
  return quote.quoteNeeded ? `${how}, before the design quote.` : `${how}.`;
}

/** What the offers give, so that both sides can see it in the chat. Which designs they are stays a surprise. */
function describeFree({ a6, photos, cards, posters }: BagQuote['free']): string[] {
  const gifts = [
    cards > 0 && count(cards, 'surprise Polaroid-style print'),
    posters > 0 && count(posters, 'mystery poster'),
  ].filter((part) => typeof part === 'string');
  return [
    ...(a6 > 0 ? [`${a6} of the A6 prints ${a6 === 1 ? 'is' : 'are'} free.`] : []),
    ...(photos > 0 ? [`${photos} photo prints are free.`] : []),
    ...(gifts.length > 0 ? [`My free gifts: ${joinWords(gifts)}.`] : []),
  ];
}

/** The text the customer sends. It never holds a full address, a photo link or a name. */
export function writeOrderMessage(order: OrderMessage): string {
  const { reference, handover, pin, enlarged = 0, photosLater = false } = order;
  const lines = mergeSame(order.lines);
  if (handover === 'delivery' && !pin) throw new Error('A delivery order needs a PIN code');
  const wanted = lines.length > MOST_NAMED_LINES ? countPieces(lines) : lines.map(describe);
  return [
    `Hi Pro Posters! I'd like ${joinWords(wanted)}, reference ${reference}.`,
    describeAmount(order),
    ...describeFree(order.quote.free),
    ...(handover === 'delivery' ? [`Delivery PIN ${pin}.`] : []),
    ...(enlarged > 0 ? [`${count(enlarged, 'print')} ${enlarged === 1 ? 'is' : 'are'} enlarged from a smaller design, please check.`] : []),
    ...(photosLater ? ['I will send my photos here.'] : []),
    'Could you confirm the final amount and date?',
  ].join(' ');
}

/** Opens WhatsApp with this text and lets the customer choose the chat. It never reaches the shop. */
export const whatsappShareLink = (text: string): string => `https://wa.me/?text=${encodeURIComponent(text)}`;

/** The number needs its country code, digits only: 919876543210. Without one there is no link. */
export function whatsappLink(shopNumber: string, message: string): string {
  if (!/^[1-9]\d{9,14}$/.test(shopNumber)) {
    throw new Error('The shop WhatsApp number must be digits only, with the country code');
  }
  return `https://wa.me/${shopNumber}?text=${encodeURIComponent(message)}`;
}
