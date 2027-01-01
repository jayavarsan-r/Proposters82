import { z } from 'zod';
import type { PieceKind } from '~/domain/sheets';
import { POSTER_LABEL, POSTER_SIZES, STRIP_BORDERS, type PosterSize, type StripBorders } from '~/domain/sizes';
import type { Order, OrderItem, OrderPhoto } from './orders';

const bordersSchema = z.object({ side: z.int(), top: z.int(), gap: z.int(), bottom: z.int() });

/** The white parts of a strip, as they were when it was ordered. */
export const stripBordersOf = (details: OrderItem['details']): StripBorders => bordersSchema.catch(STRIP_BORDERS).parse(details?.borders);

/** A print file on the owner's computer. The portal knows its fingerprint, never its content. */
export const printFileSchema = z.object({
  slug: z.string(), madeFor: z.enum(['a3', 'a4', 'a6']), name: z.string(), bytes: z.int(), sha256: z.string(), width: z.int(), height: z.int(),
});
export type PrintFile = z.infer<typeof printFileSchema>;
type NeededFile = Pick<PrintFile, 'name' | 'bytes' | 'sha256'>;

/** The file of one sheet of a set. `place` is its number in the guide. */
export const setFileSchema = printFileSchema.omit({ slug: true, madeFor: true }).extend({ sku: z.string(), place: z.int(), size: z.enum(['a3', 'a4', 'a6']), title: z.string() });
export type SetFile = z.infer<typeof setFileSchema>;

const madeOfSchema = z.object({ a3: z.int(), a4: z.int(), a6: z.int(), width: z.int(), height: z.int() });
/** What a set was made of when it was ordered. */
export const madeOf = (details: OrderItem['details']) => madeOfSchema.parse(details);

/** It came with an offer, and the customer does not know which one it is. */
export const isGift = ({ details }: Pick<OrderItem, 'details'>): boolean => details?.gift === true;

/** What is on a piece, and where it comes from. */
export type Art =
  /** `framed` puts it into the white border of a card. */
  | { from: 'file'; file: NeededFile | null; title: string; picture: string | null; framed?: true }
  | { from: 'photo'; photo: OrderPhoto }
  | { from: 'card'; photo: OrderPhoto }
  | { from: 'strip'; photos: readonly OrderPhoto[]; caption: string; borders: StripBorders }
  | { from: 'calendar'; photo: OrderPhoto; year: number; month: number };

export interface PrintPiece {
  kind: PieceKind;
  /** Made lying down, such as a landscape poster. */
  wide: boolean;
  /** The order it belongs to. */
  order: string;
  /** Where it hangs, or what it is: "Pit Lane, print 2: Smoke". */
  label: string;
  art: Art;
}

/** The file made for this size, or else the one with the most pixels. */
export function fileFor(files: readonly PrintFile[], slug: string, size: PosterSize): PrintFile | null {
  const own = files.filter((file) => file.slug === slug);
  return own.find(({ madeFor }) => madeFor === size) ?? own.toSorted((a, b) => b.width * b.height - a.width * a.height)[0] ?? null;
}

const times = <T>(count: number, value: T): T[] => Array.from({ length: count }, () => value);

/** Everything to print for one order, in the order of its walls. */
export function piecesOf(order: Order, files: readonly PrintFile[], setFiles: readonly SetFile[]): PrintPiece[] {
  const placeOf = ({ wallId, place }: OrderItem) => (order.walls.find(({ id }) => id === wallId)?.place ?? place) * 1000 + (wallId ? place : 0);
  return order.items.toSorted((a, b) => placeOf(a) - placeOf(b)).flatMap((item): PrintPiece[] => {
    const { kind, size, wide, title, quantity, photos, details, slug, picture } = item;
    const piece = (rest: Pick<PrintPiece, 'kind' | 'label' | 'art'> & { wide?: boolean }): PrintPiece => ({ wide: false, order: order.id, ...rest });
    switch (kind) {
      case 'poster': {
        const wall = order.walls.find(({ id }) => id === item.wallId);
        const number = order.items.filter(({ wallId }) => wallId === item.wallId).indexOf(item) + 1;
        const art: Art = photos[0] ? { from: 'photo', photo: photos[0] } : { from: 'file', file: slug ? fileFor(files, slug, size!) : null, title, picture };
        return times(quantity, piece({ kind: size!, wide, art, label: wall ? `${wall.name}, print ${number}: ${title}` : `${isGift(item) ? 'Free mystery poster, ' : ''}${POSTER_LABEL[size!]} ${title}` }));
      }
      case 'set': {
        const made = madeOf(details);
        const own = setFiles.filter(({ sku }) => sku === item.sku);
        // Sheets that no file is known for are still pieces, or the plan would quietly leave them out
        const sheets = POSTER_SIZES.flatMap((paper) => {
          const known = own.filter((file) => file.size === paper);
          return Array.from({ length: made[paper] }, (_, at) => ({ paper, file: known[at] ?? null }));
        });
        return times(quantity, sheets.map(({ paper, file }) => piece({
          kind: paper, wide: file !== null && file.width > file.height, art: { from: 'file', file, title, picture: null },
          label: file ? `${title}, sheet ${file.place}: ${file.title}` : `${title}, ${POSTER_LABEL[paper]} sheet`,
        }))).flat();
      }
      case 'gift':
        return times(quantity, piece({ kind: 'card', art: { from: 'file', file: slug ? fileFor(files, slug, 'a6') : null, title, picture, framed: true }, label: `Free surprise print: ${title}` }));
      case 'cards':
      case 'addOn':
        return photos.flatMap((photo) => times(photo.copies * quantity, piece({ kind: 'card', art: { from: 'card', photo }, label: `Polaroid-style${photo.caption && `: ${photo.caption}`}` })));
      case 'strip': {
        const caption = typeof details?.caption === 'string' ? details.caption : '';
        return times(quantity, piece({ kind: 'strip', art: { from: 'strip', photos, caption, borders: stripBordersOf(details) }, label: `Photo strip${caption && `: ${caption}`}` }));
      }
      case 'calendar':
        return times(quantity, photos.map((photo, at) => piece({ kind: 'calendar', art: { from: 'calendar', photo, year: Number(details?.year), month: at + 1 }, label: `Calendar, card ${at + 1}` }))).flat();
      case 'request':
        // Only the newest version, and production is blocked until the customer said yes to it
        return (item.proofs[0]?.files ?? []).flatMap((file) =>
          times(file.copies, piece({ kind: file.size, wide: file.size.startsWith('a') && file.width > file.height, art: { from: 'file', file, title: file.name, picture: null }, label: `Custom design: ${file.name}` })),
        );
    }
  });
}

const FREE_BORDERS: StripBorders = { side: 200, top: 200, gap: 200, bottom: 1200 };

/** The photos an order can fill a free slim strip with. */
export const photosForStrip = (order: Order): OrderPhoto[] => {
  const all = order.items.filter(({ kind }) => kind !== 'request' && kind !== 'calendar').flatMap(({ photos }) => photos.filter(({ file }) => file));
  return [...new Map(all.map((photo) => [photo.file!.id, photo])).values()];
};

/** A free strip of an order's own photos, for the space beside an A3. Fewer than four photos repeat. */
export function freeStrip(order: Order): PrintPiece | null {
  const photos = photosForStrip(order);
  if (photos.length === 0) return null;
  const four = [0, 1, 2, 3].map((place) => ({ ...photos[place % photos.length]!, crop: { fit: 'fill' as const, zoom: 100, x: 5000, y: 5000 } }));
  return { kind: 'slim', wide: false, order: order.id, label: 'Free slim strip', art: { from: 'strip', photos: four, caption: '', borders: FREE_BORDERS } };
}

/** The files of a piece that have to come from the owner's folder, and the photos from the private store. */
export const fileOf = ({ art }: PrintPiece): NeededFile | null => (art.from === 'file' ? art.file : null);
export const photosOf = ({ art }: PrintPiece): readonly OrderPhoto[] => (art.from === 'file' ? [] : art.from === 'strip' ? art.photos : [art.photo]);

/** Pieces with the same art are drawn once. */
export const artKey = ({ kind, wide, art }: PrintPiece): string =>
  JSON.stringify([kind, wide, art.from === 'file' ? (art.file?.sha256 ?? art.title) : art.from === 'strip' ? [art.photos.map(({ file, crop }) => [file?.id, crop]), art.caption, art.borders]
    : [art.photo.file?.id, art.photo.crop, art.photo.caption, art.from === 'calendar' && [art.year, art.month]]]);
