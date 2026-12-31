import { z } from 'zod';
import { MOST_ZOOM } from '~/domain/crop';
import { MOST_PHOTOS } from '~/domain/photo-file';
import { countCopies, LONGEST_CAPTION, PHOTOS_IN_ADD_ON, PHOTOS_ON_STRIP } from '~/domain/photo-prints';
import { quoteBag, type BagLine, type ShopRules } from '~/domain/pricing';

/** The most of one print in one size. Bigger orders are better agreed on WhatsApp. */
export const MOST_OF_ONE = 99;

const id = z.string().min(1).max(40);
/** A photo in the photo box of this phone. The picture itself never leaves the box. */
export const photoId = z.string().regex(/^[a-z0-9]{1,40}$/);
const quantity = z.int().min(1).max(MOST_OF_ONE);
const tenThousandth = z.int().min(0).max(10000);

export const cropSchema = z.object({
  fit: z.enum(['fill', 'fit']),
  zoom: z.int().min(100).max(MOST_ZOOM),
  x: tenThousandth,
  y: tenThousandth,
});
export const shotSchema = z.object({ photo: photoId, crop: cropSchema });
const caption = z.string().max(LONGEST_CAPTION);
export const cardSchema = z.object({ ...shotSchema.shape, caption, copies: quantity });

export const cardsItemSchema = z.object({ id, kind: z.literal('cards'), cards: z.array(cardSchema).min(1).max(MOST_PHOTOS) });
export const addOnItemSchema = z.object({
  id,
  kind: z.literal('addOn'),
  // One of each. More copies would be more prints for the same price
  cards: z.array(cardSchema.extend({ copies: z.literal(1) })).length(PHOTOS_IN_ADD_ON),
});
export const stripItemSchema = z.object({
  id,
  kind: z.literal('strip'),
  shots: z.array(shotSchema).length(PHOTOS_ON_STRIP),
  caption,
  quantity,
});
export const calendarItemSchema = z.object({
  id,
  kind: z.literal('calendar'),
  year: z.int().min(2026).max(2100),
  shots: z.array(shotSchema).length(12),
  quantity,
});

export const REQUEST_FORMATS = ['A3 poster', 'A4 poster', 'A6 mini', 'Polaroid-style prints', 'Photo strip', 'A whole wall', 'Something else'] as const;
export const REQUEST_STYLES = ['Film poster', 'Magazine cover', 'Sports card', 'Minimal', 'Retro', 'You decide'] as const;
export const LONGEST_REQUEST = { text: 200, colours: 100, notes: 600 } as const;

export const requestItemSchema = z.object({
  id,
  kind: z.literal('request'),
  format: z.enum(REQUEST_FORMATS),
  style: z.enum(REQUEST_STYLES),
  text: z.string().max(LONGEST_REQUEST.text),
  colours: z.string().max(LONGEST_REQUEST.colours),
  notes: z.string().max(LONGEST_REQUEST.notes),
  photos: z.array(photoId).max(MOST_PHOTOS),
});

export type Shot = z.infer<typeof shotSchema>;
export type Card = z.infer<typeof cardSchema>;
export type CardsItem = z.infer<typeof cardsItemSchema>;
export type AddOnItem = z.infer<typeof addOnItemSchema>;
export type StripItem = z.infer<typeof stripItemSchema>;
export type CalendarItem = z.infer<typeof calendarItemSchema>;
export type RequestItem = z.infer<typeof requestItemSchema>;
export type PhotoItem = CardsItem | AddOnItem | StripItem | CalendarItem | RequestItem;
export type NewPhotoItem = PhotoItem extends infer Item ? (Item extends PhotoItem ? Omit<Item, 'id'> : never) : never;

/** What a photo item costs and counts as. */
export function photoLine(item: PhotoItem): BagLine {
  switch (item.kind) {
    case 'cards':
      return { kind: 'card', quantity: countCopies(item.cards) };
    case 'addOn':
      return { kind: 'cardAddOn', quantity: 1 };
    case 'strip':
      return { kind: 'strip', quantity: item.quantity };
    case 'calendar':
      return { kind: 'calendar', quantity: item.quantity };
    case 'request':
      return { kind: 'designRequest' };
  }
}

/** Every photo an item needs, each once. */
export function photosOf(item: PhotoItem): string[] {
  const used =
    item.kind === 'request' ? item.photos
    : item.kind === 'cards' || item.kind === 'addOn' ? item.cards.map(({ photo }) => photo)
    : item.shots.map(({ photo }) => photo);
  return [...new Set(used)];
}

const isPhotoItem = (item: { kind: string }): item is PhotoItem => item.kind !== 'wall' && item.kind !== 'poster' && item.kind !== 'set';

/**
 * How many pieces are missing to the fewest the shop sells, with this line next to what is in the bag.
 * `except` is the item being changed: it must not count twice.
 */
export function piecesShort(items: readonly { id: string; kind: string }[], line: BagLine, rules: ShopRules, except?: string): number {
  const others = items.filter((item): item is PhotoItem => item.id !== except && isPhotoItem(item)).map(photoLine);
  const short = quoteBag([...others, line], 'pickup', rules).blockers.find(
    (blocker) => blocker.reason === 'piecesShort' && blocker.item === line.kind,
  );
  return short?.reason === 'piecesShort' ? short.addMore : 0;
}

/** Raises the copies, always of the photo with the fewest, until there are `least` prints. */
export function fillCopies<Item extends { copies: number }>(cards: readonly Item[], least: number): Item[] {
  const next = cards.map((card) => ({ ...card }));
  while (next.length > 0 && countCopies(next) < least) next.reduce((few, card) => (card.copies < few.copies ? card : few)).copies += 1;
  return next;
}
