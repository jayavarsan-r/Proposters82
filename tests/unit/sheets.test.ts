import { describe, expect, it } from 'vitest';
import { rupees } from '~/domain/money';
import { cutMarks, freePlaces, isTurned, PIECE_SIZE, placesOf, planCost, planSheets, SHORT_A3, TEMPLATES, type PieceKind, type Sheet } from '~/domain/sheets';
import { FINISHED } from '~/domain/sizes';

const COSTS = { a3: 2500, a3Short: 2500, a4: 2400, a6: 2500, strips: 2500, cards: 2500, calendar: 2500 };
const margin = 400;
const make = (counts: Partial<Record<PieceKind, number>>) =>
  Object.entries(counts).flatMap(([kind, count]) => Array.from({ length: count }, (_, index) => ({ kind: kind as PieceKind, id: `${kind}-${index}` })));
const plan = (counts: Partial<Record<PieceKind, number>>, options = {}) => planSheets(make(counts), { margin, ...options });
const names = (sheets: readonly Sheet<unknown>[]) => sheets.map(({ template }) => template);
const placed = (sheets: readonly Sheet<{ id: string }>[]) => sheets.flatMap(({ places }) => places.flatMap(({ piece }) => piece?.id ?? []));

describe('sheets for the printer', () => {
  it('prints one Pit Lane on an A3 and an A4 sheet for ₹49, with 8 free card spaces', () => {
    const sheets = plan({ a3: 1, a4: 2 });
    expect(names(sheets)).toEqual(['a3', 'a4']);
    expect(planCost(sheets, COSTS)).toBe(rupees(49));
    expect(freePlaces(sheets, 'card')).toBe(8);
  });

  it('prints 9 A6 on 2 sheets', () => {
    expect(names(plan({ a6: 9 }))).toEqual(['a6', 'a6']);
  });

  it('has the pieces of the contract on every template', () => {
    const count = (template: (typeof TEMPLATES)[number]) => {
      const kinds = placesOf(template, margin).map(({ kind }) => kind);
      return Object.fromEntries([...new Set(kinds)].map((kind) => [kind, kinds.filter((other) => other === kind).length]));
    };
    expect(count('a3')).toEqual({ a3: 1, slim: 3, card: 4 });
    expect(count('a3Short')).toEqual({ a3: 1, strip: 3, card: 4 });
    expect(count('a4')).toEqual({ a4: 2, card: 4 });
    expect(count('a6')).toEqual({ a6: 8, card: 4 });
    expect(count('strips')).toEqual({ strip: 21 });
    expect(count('cards')).toEqual({ card: 32 });
    expect(count('calendar')).toEqual({ calendar: 12 });
  });

  it('puts cards into free spaces first, and starts a card sheet only for the rest', () => {
    expect(names(plan({ a3: 1, a4: 1, card: 8 }))).toEqual(['a3', 'a4']);
    expect(names(plan({ a3: 1, a4: 1, card: 9 }))).toEqual(['a3', 'a4', 'cards']);
    expect(names(plan({ card: 33 }))).toEqual(['cards', 'cards']);
    expect(names(plan({ strip: 22 }))).toEqual(['strips', 'strips']);
  });

  it('lays up to four A6 into a free half of an A4 sheet, when that saves a sheet', () => {
    expect(names(plan({ a4: 1, a6: 4 }))).toEqual(['a4']);
    expect(names(plan({ a4: 1, a6: 12 }))).toEqual(['a4', 'a6']);
    expect(names(plan({ a4: 1, a6: 5 }))).toEqual(['a4', 'a6']);
    expect(names(plan({ a4: 2, a6: 4 }))).toEqual(['a4', 'a6']);
  });

  it('leaves slim strips empty until somebody wants them', () => {
    expect(freePlaces(plan({ a3: 2 }), 'slim')).toBe(6);
    expect(freePlaces(plan({ a3: 2, slim: 6 }), 'slim')).toBe(0);
  });

  it('uses the 280 mm template only when asked, with wide strips beside it', () => {
    const sheets = plan({ a3: 1, strip: 3 }, { shortA3: true });
    expect(names(sheets)).toEqual(['a3Short']);
    expect(sheets[0]!.places[0]).toMatchObject(SHORT_A3);
    expect(names(plan({ a3: 1, strip: 3 }))).toEqual(['a3', 'strips']);
  });

  const MIX = { a3: 2, a4: 3, a6: 11, card: 41, strip: 25, calendar: 12, slim: 4 };
  it.each([0, 400, 500, 900, 1500])('prints every piece once, inside the edge and beside each other, with %i Hmm at the edge', (edge) => {
    const pieces = make({ ...MIX, ...(edge > 400 && { slim: 0 }) });
    for (const shortA3 of [false, true]) {
      const sheets = planSheets(shortA3 ? pieces.filter(({ kind }) => kind !== 'slim') : pieces, { margin: edge, shortA3 });
      expect(placed(sheets).sort()).toEqual(pieces.filter(({ kind }) => !shortA3 || kind !== 'slim').map(({ id }) => id).sort());
      for (const { places } of sheets) {
        for (const [index, one] of places.entries()) {
          expect(Number.isInteger(one.x) && Number.isInteger(one.y)).toBe(true);
          expect(one.x >= edge && one.y >= edge && one.x + one.width <= FINISHED.sheet.width - edge && one.y + one.height <= FINISHED.sheet.height - edge).toBe(true);
          for (const other of places.slice(index + 1)) {
            expect(one.x + one.width <= other.x || other.x + other.width <= one.x || one.y + one.height <= other.y || other.y + other.height <= one.y).toBe(true);
          }
        }
      }
    }
  });

  it('turns A4, A6 and cards on their side, and leaves wide designs as they are', () => {
    const place = (template: (typeof TEMPLATES)[number], kind: PieceKind) => placesOf(template, margin).find((one) => one.kind === kind)!;
    expect(place('a4', 'a4')).toMatchObject({ width: 29700, height: 21000 });
    expect(isTurned(place('a4', 'a4'), false)).toBe(true);
    expect(isTurned(place('a4', 'a4'), true)).toBe(false);
    expect(isTurned(place('a3', 'a3'), false)).toBe(false);
    expect(isTurned(place('a3', 'a3'), true)).toBe(true);
    expect(isTurned(place('a3Short', 'a3'), false)).toBe(false);
    expect(isTurned(place('cards', 'card'), false)).toBe(true);
    expect(isTurned(place('strips', 'strip'), false)).toBe(false);
    expect(PIECE_SIZE.calendar).toMatchObject({ width: 10470 });
  });

  it('marks every cut outside the artwork', () => {
    for (const counts of [{ a3: 1 }, { a4: 1, card: 2 }, MIX]) {
      for (const { places } of plan(counts)) {
        const filled = places.filter(({ piece }) => piece);
        const marks = cutMarks(places);
        expect(marks.length).toBeGreaterThanOrEqual(8);
        for (const { x1, y1, x2, y2 } of marks) {
          expect(filled.some(({ x, y, width, height }) => x1 <= x + width && x2 >= x && y1 <= y + height && y2 >= y)).toBe(false);
          expect(Math.min(x1, y1) >= 0 && x2 <= FINISHED.sheet.width && y2 <= FINISHED.sheet.height).toBe(true);
        }
        // Each side of each piece can be found from a mark on its line
        for (const { x, y, width, height } of filled) {
          for (const line of [x, x + width]) expect(marks.some(({ x1, x2 }) => x1 === line && x2 === line)).toBe(true);
          for (const line of [y, y + height]) expect(marks.some(({ y1, y2 }) => y1 === line && y2 === line)).toBe(true);
        }
      }
    }
  });
});
