import type { ReactNode } from 'react';
import { CALENDAR_CARD, MONTHS, monthGrid, WEEKDAYS } from '~/domain/calendar';
import { placePhoto } from '~/domain/crop';
import { captionHeight } from '~/domain/photo-prints';
import { CARD_BORDER, FINISHED, STRIP_BORDERS, stripFrames, type StripBorders } from '~/domain/sizes';
import type { Hmm, Size } from '~/domain/units';
import type { Picture } from '~/lib/own-photos';
import styles from './photo-print.module.css';

interface PhotoAreaProps {
  picture: Picture | null;
  frame: Size;
  x?: Hmm;
  y?: Hmm;
}

/** A cropped photo inside a drawing measured in Hmm. Everything that shows a crop shows it with this. */
export function PhotoArea({ picture, frame, x = 0, y = 0 }: PhotoAreaProps) {
  if (!picture) return <rect x={x} y={y} {...frame} fill="#e3e1de" />;
  const { source, target } = placePhoto(picture, frame, picture.crop);
  return (
    <svg
      x={x + target.x}
      y={y + target.y}
      width={target.width}
      height={target.height}
      viewBox={`${source.x} ${source.y} ${source.width} ${source.height}`}
      preserveAspectRatio="none"
    >
      <image href={picture.image} width={picture.width} height={picture.height} preserveAspectRatio="none" />
    </svg>
  );
}

function Paper({ size: { width, height }, children }: { size: Size; children: ReactNode }) {
  return (
    <svg className={styles.paper} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} fill="#fff" />
      {children}
    </svg>
  );
}

function Caption({ text, paper, bottom, room }: { text: string; paper: Size; bottom: Hmm; room: Hmm }) {
  if (!text) return null;
  const letters = captionHeight(text, room);
  return (
    <text x={paper.width / 2} y={paper.height - bottom / 2 + letters * 0.35} textAnchor="middle" fontSize={letters} fontWeight="500" fill="#111">
      {text}
    </text>
  );
}

/** A Polaroid-style card drawn from its real print template. Decorative: the parent describes it. */
export function CardPrint({ picture, caption = '' }: { picture: Picture | null; caption?: string }) {
  return (
    <Paper size={FINISHED.card}>
      <PhotoArea picture={picture} frame={FINISHED.cardPhoto} x={CARD_BORDER.side} y={CARD_BORDER.top} />
      <Caption text={caption} paper={FINISHED.card} bottom={CARD_BORDER.bottom} room={FINISHED.cardPhoto.width} />
    </Paper>
  );
}

interface StripPrintProps {
  pictures: readonly (Picture | null)[];
  caption?: string;
  borders?: StripBorders;
  /** The slim one is a free extra that fits beside an A3. */
  paper?: Size;
}

/** A photo strip drawn from its real print template. */
export function StripPrint({ pictures, caption = '', borders = STRIP_BORDERS, paper = FINISHED.stripWide }: StripPrintProps) {
  const { photo, tops } = stripFrames(paper, borders);
  return (
    <Paper size={paper}>
      {pictures.map((picture, space) => (
        <PhotoArea key={space} picture={picture} frame={photo} x={borders.side} y={tops[space]!} />
      ))}
      <Caption text={caption} paper={paper} bottom={borders.bottom} room={photo.width} />
    </Paper>
  );
}

/** A poster of one photo. `paper` is on its side for a wide one. */
export function PosterPrint({ picture, paper }: { picture: Picture | null; paper: Size }) {
  return (
    <Paper size={paper}>
      <PhotoArea picture={picture} frame={paper} />
    </Paper>
  );
}

/** One card of the photo calendar. `month` counts from 1. */
export function CalendarPrint({ picture, year, month }: { picture: Picture | null; year: number; month: number }) {
  const { side, top, photo, title, grid, row, column } = CALENDAR_CARD;
  const middle = (day: number) => side + (day + 0.5) * column;
  return (
    <Paper size={FINISHED.calendarCard}>
      <PhotoArea picture={picture} frame={photo} x={side} y={top} />
      <text x={side} y={title} fontSize="620" fontWeight="700" fill="#111">{MONTHS[month - 1]}</text>
      <text x={side + photo.width} y={title} textAnchor="end" fontSize="420" fill="#5f5d5a">{year}</text>
      {WEEKDAYS.map((letter, day) => (
        <text key={day} x={middle(day)} y={grid} textAnchor="middle" fontSize="260" fontWeight="600" fill="#5f5d5a">{letter}</text>
      ))}
      {monthGrid(year, month).map((week, line) =>
        week.map((day, at) =>
          day === null ? null : (
            <text key={day} x={middle(at)} y={grid + (line + 1) * row} textAnchor="middle" fontSize="330" fontWeight="500" fill={at === 0 ? '#b3201a' : '#111'}>
              {day}
            </text>
          ),
        ),
      )}
    </Paper>
  );
}
