import { rupees } from '../../domain/money';
import type { WallTemplate } from '~/domain/walls';
import { wallPreview } from '../pictures';
import type { DesignLine } from './designs';
import list from './splits.json';

/**
 * Split posters: one picture that was made for several A4 sheets. Never cut up a single poster for this.
 * Each line of splits.json names a file in design/. `npm run import-designs` cuts it, and calls sheet 2 of
 * number 3 "a4s-302". A number is never used again, because print files and orders go by it.
 */
const splits = list.map((split) => ({
  ...split,
  slug: split.name.toLowerCase().replaceAll(' ', '-'),
  sheets: Array.from({ length: split.columns * split.rows }, (_, sheet) => sheet),
}));

/** "Top left", or "Bottom, 3 of 4 from the left" where there are more than two. */
function placeOf(sheet: number, columns: number) {
  const row = sheet < columns ? 'Top' : 'Bottom';
  const column = sheet % columns;
  return columns === 2 ? `${row} ${column === 0 ? 'left' : 'right'}` : `${row}, ${column + 1} of ${columns} from the left`;
}

export const splitDesigns: readonly DesignLine[] = splits.flatMap(({ number, name, theme, columns, sheets, description }) =>
  sheets.map((sheet): DesignLine => [`a4s-${number * 100 + sheet + 1}`, `${name}, sheet ${sheet + 1}`, theme, `${placeOf(sheet, columns)}: ${description}`]),
);

/** The savings are starting figures, like those of the packs. */
export const splitWalls: WallTemplate[] = splits.map(({ slug, name, code, theme, columns, rows, saving, sheets }) => ({
  slug,
  code,
  name,
  rows: Array.from({ length: rows }, () => Array.from({ length: columns }, () => 'a4' as const)),
  defaultGap: 2000,
  setSaving: rupees(saving),
  defaultDesigns: sheets.map((sheet) => `${slug}-sheet-${sheet + 1}`),
  shareImage: wallPreview(slug),
  theme,
  pack: true,
}));
