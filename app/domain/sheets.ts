import type { Paise } from './money';
import { FINISHED } from './sizes';
import { sizeMm, type Hmm, type Size } from './units';

/** Everything that is printed. `slim` is the free strip beside an A3. */
export type PieceKind = 'a3' | 'a4' | 'a6' | 'card' | 'strip' | 'slim' | 'calendar';

export const PIECE_SIZE: Record<PieceKind, Size> = {
  a3: FINISHED.a3,
  a4: FINISHED.a4,
  a6: FINISHED.a6,
  card: FINISHED.card,
  strip: FINISHED.stripWide,
  slim: FINISHED.stripSlim,
  calendar: FINISHED.calendarCard,
};
/** An A3 poster on the template that is switched off at first. It loses 8.5 mm on both sides. */
export const SHORT_A3 = sizeMm(280, 420);

export const TEMPLATES = ['a3', 'a3Short', 'a4', 'a6', 'strips', 'cards', 'calendar'] as const;
export type TemplateSlug = (typeof TEMPLATES)[number];

export interface SheetPlace<Piece> {
  kind: PieceKind;
  x: Hmm;
  y: Hmm;
  /** As it lies on the sheet: an A4 on its side is wider than high. */
  width: Hmm;
  height: Hmm;
  piece: Piece | null;
}
export interface Sheet<Piece> {
  template: TemplateSlug;
  places: SheetPlace<Piece>[];
}

const SHEET = FINISHED.sheet;
const lying = ({ width, height }: Size): Size => ({ width: height, height: width });

interface Group {
  kind: PieceKind;
  size: Size;
  across: number;
  down: number;
}
/** The main pieces of each template. `beside` is a column at their right, and `cards` a row of four below them. */
const LAYOUTS: Record<TemplateSlug, { main: Group; beside?: Group; cards?: true }> = {
  a3: { main: { kind: 'a3', size: FINISHED.a3, across: 1, down: 1 }, beside: { kind: 'slim', size: FINISHED.stripSlim, across: 1, down: 3 }, cards: true },
  a3Short: { main: { kind: 'a3', size: SHORT_A3, across: 1, down: 1 }, beside: { kind: 'strip', size: FINISHED.stripWide, across: 1, down: 3 }, cards: true },
  a4: { main: { kind: 'a4', size: lying(FINISHED.a4), across: 1, down: 2 }, cards: true },
  a6: { main: { kind: 'a6', size: lying(FINISHED.a6), across: 2, down: 4 }, cards: true },
  strips: { main: { kind: 'strip', size: FINISHED.stripWide, across: 7, down: 3 } },
  cards: { main: { kind: 'card', size: lying(FINISHED.card), across: 4, down: 8 } },
  calendar: { main: { kind: 'calendar', size: FINISHED.calendarCard, across: 3, down: 4 } },
};
const CARD_ROW: Group = { kind: 'card', size: lying(FINISHED.card), across: 4, down: 1 };

const spanOf = ({ size, across, down }: Group): Size => ({ width: size.width * across, height: size.height * down });
const gridOf = ({ kind, size, across, down }: Group, left: Hmm, top: Hmm): SheetPlace<never>[] =>
  Array.from({ length: down }, (_, row) =>
    Array.from({ length: across }, (_, column) => ({ kind, ...size, x: left + column * size.width, y: top + row * size.height, piece: null })),
  ).flat();

/**
 * The places of a template, in the middle of the sheet. With 4 mm at the edges the A3 sheet is exactly
 * full. A printer that needs more gets fewer pieces: first the extras go, then whole rows and columns.
 */
export function placesOf(template: TemplateSlug, margin: Hmm): SheetPlace<never>[] {
  const room: Size = { width: SHEET.width - 2 * margin, height: SHEET.height - 2 * margin };
  const fitted = (group: Group): Group => ({
    ...group,
    across: Math.min(group.across, Math.floor(room.width / group.size.width)),
    down: Math.min(group.down, Math.floor(room.height / group.size.height)),
  });
  const { main: wanted, beside, cards } = LAYOUTS[template];
  const main = fitted(wanted);
  const span = spanOf(main);
  const column = beside && span.width + beside.size.width <= room.width ? beside : null;
  const row = cards && span.height + CARD_ROW.size.height <= room.height ? fitted(CARD_ROW) : null;
  const left = Math.floor((SHEET.width - span.width - (column?.size.width ?? 0)) / 2);
  const top = Math.floor((SHEET.height - span.height - (row?.size.height ?? 0)) / 2);
  return [
    ...gridOf(main, left, top),
    ...(column ? gridOf(column, left + span.width, top) : []),
    ...(row ? gridOf(row, Math.floor((SHEET.width - spanOf(row).width) / 2), top + span.height) : []),
  ];
}

export interface PlanOptions {
  margin: Hmm;
  /** Print A3 posters on the 280 mm template. */
  shortA3?: boolean;
}

/**
 * Puts pieces on as few sheets as possible. Polaroid-style cards go into the free spaces of poster sheets
 * first. When one half of an A4 sheet is free, up to four A6 lie there: they fill it exactly.
 */
export function planSheets<Piece extends { kind: PieceKind }>(pieces: readonly Piece[], { margin, shortA3 = false }: PlanOptions): Sheet<Piece>[] {
  const waiting = (kind: PieceKind) => pieces.filter((piece) => piece.kind === kind);
  const sheets: Sheet<Piece>[] = [];
  /** Fills the free places of one kind, and gives back what is left over. */
  const fill = (kind: PieceKind, left: readonly Piece[]): Piece[] => {
    const rest = [...left];
    for (const sheet of sheets) {
      for (const place of sheet.places) {
        if (rest.length === 0) return rest;
        if (place.kind === kind && !place.piece) place.piece = rest.shift()!;
      }
    }
    return rest;
  };
  const start = (template: TemplateSlug, kind: PieceKind, left: readonly Piece[]) => {
    const most = placesOf(template, margin).filter((place) => place.kind === kind).length;
    for (let sheet = 0; sheet < Math.ceil(left.length / most); sheet += 1) sheets.push({ template, places: placesOf(template, margin) });
    fill(kind, left);
  };

  start(shortA3 ? 'a3Short' : 'a3', 'a3', waiting('a3'));
  start('a4', 'a4', waiting('a4'));
  const a6 = waiting('a6');
  const perSheet = placesOf('a6', margin).filter(({ kind }) => kind === 'a6').length;
  const half = sheets.find(({ template, places }) => template === 'a4' && places.some(({ kind, piece }) => kind === 'a4' && !piece));
  const over = a6.length % perSheet;
  // Only when it saves a sheet: a half with fewer A6 on it is no use otherwise
  if (half && over > 0 && over <= 4) {
    half.places = half.places.flatMap((place) =>
      place.kind === 'a4' && !place.piece ? gridOf({ kind: 'a6', size: lying(FINISHED.a6), across: 2, down: 2 }, place.x, place.y) : [place],
    );
  }
  start('a6', 'a6', fill('a6', a6));
  start('strips', 'strip', fill('strip', waiting('strip')));
  start('cards', 'card', fill('card', waiting('card')));
  start('calendar', 'calendar', waiting('calendar'));
  fill('slim', waiting('slim'));
  return sheets;
}

/** How many places of a kind are still free on these sheets. */
export const freePlaces = (sheets: readonly Sheet<unknown>[], kind: PieceKind): number =>
  sheets.reduce((sum, { places }) => sum + places.filter((place) => place.kind === kind && !place.piece).length, 0);

export const planCost = (sheets: readonly Sheet<unknown>[], costs: Record<TemplateSlug, Paise>): Paise =>
  sheets.reduce((sum, { template }) => sum + costs[template], 0);

/** Whether a piece has to be turned by a quarter to fit its place. `wide` pieces are made lying down. */
export const isTurned = ({ kind, width, height }: SheetPlace<unknown>, wide: boolean): boolean => {
  const upright = kind === 'a3' ? height > width : PIECE_SIZE[kind].width === width;
  return upright === wide;
};

interface Mark {
  x1: Hmm;
  y1: Hmm;
  x2: Hmm;
  y2: Hmm;
}
const MARK_GAP = 100;
const MARK_LENGTH = 400;

/** Thin lines at the corners that show where to cut. None of them touches a piece, also not one next to it. */
export function cutMarks(places: readonly SheetPlace<unknown>[]): Mark[] {
  const filled = places.filter(({ piece }) => piece);
  const near = MARK_GAP;
  const far = MARK_GAP + MARK_LENGTH;
  const inSheet = (value: Hmm, most: Hmm) => Math.min(Math.max(value, 0), most);
  const marks = filled.flatMap(({ x, y, width, height }) => {
    const [right, bottom] = [x + width, y + height];
    return [
      ...[y, bottom].flatMap((line) => [
        { x1: inSheet(x - far, SHEET.width), y1: line, x2: x - near, y2: line },
        { x1: right + near, y1: line, x2: inSheet(right + far, SHEET.width), y2: line },
      ]),
      ...[x, right].flatMap((line) => [
        { x1: line, y1: inSheet(y - far, SHEET.height), x2: line, y2: y - near },
        { x1: line, y1: bottom + near, x2: line, y2: inSheet(bottom + far, SHEET.height) },
      ]),
    ];
  });
  const free = marks.filter(({ x1, y1, x2, y2 }) =>
    // On the edge between two pieces counts as touching, because a printer is not exact to the last dot
    filled.every(({ x, y, width, height }) => x2 < x || x1 > x + width || y2 < y || y1 > y + height),
  );
  return [...new Map(free.map((mark) => [Object.values(mark).join(' '), mark])).values()];
}
