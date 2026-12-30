import { sizeMm } from './units';

/** Sunday first, as on calendars here. */
export const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** Starting template for one calendar card. The shop can change it later. */
export const CALENDAR_CARD = {
  photo: sizeMm(94.7, 62),
  side: 500,
  top: 500,
  /** The line the month's name stands on, from the top of the card. */
  title: 7650,
  /** The first line of the grid, and the space from line to line and from day to day. */
  grid: 8300,
  row: 510,
  column: 1353,
} as const;

/** The weeks of a month. `month` counts from 1. Null is a place without a day. */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return Array.from({ length: Math.ceil((first + days) / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, column) => {
      const day = week * 7 + column - first + 1;
      return day >= 1 && day <= days ? day : null;
    }),
  );
}
