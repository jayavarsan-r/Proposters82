import { FILL } from '~/domain/crop';
import { isTurned, PIECE_SIZE, SHORT_A3, type Sheet, type SheetPlace } from '~/domain/sheets';
import { FINISHED } from '~/domain/sizes';
import type { PrintPiece } from '~/owner/pieces';
import { CalendarPrint, CardPrint, PosterPrint, StripPrint } from '../photo-print';
import { pictureFrom } from './order-prints';
import styles from './sheet-view.module.css';

const { sheet: SHEET } = FINISHED;
const part = (value: number, whole: number) => `${((value / whole) * 100).toFixed(3)}%`;

interface SheetViewProps {
  sheet: Sheet<PrintPiece>;
  links: Record<string, string>;
  /** The letter of an order. It stands on every piece of it. */
  letter: (order: string) => string;
  label: string;
}

/** A sheet as it comes out of the printer, with the letter of its order on every piece. */
export function SheetView({ sheet: { template, places }, links, letter, label }: SheetViewProps) {
  return (
    <div className={styles.sheet} role="img" aria-label={label}>
      {places.map((place) => (
        <div
          key={`${place.x} ${place.y}`}
          className={styles.place}
          data-free={!place.piece || undefined}
          style={{ left: part(place.x, SHEET.width), top: part(place.y, SHEET.height), width: part(place.width, SHEET.width), height: part(place.height, SHEET.height) }}
        >
          {place.piece && (
            <>
              <div className={styles.piece} style={isTurned(place, place.piece.wide) ? { width: part(place.height, place.width), height: part(place.width, place.height), rotate: '-90deg' } : { width: '100%', height: '100%' }}>
                <Piece place={place} piece={place.piece} links={links} short={template === 'a3Short'} />
              </div>
              <span>{letter(place.piece.order)}</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

function Piece({ piece: { wide, art }, place: { kind }, links, short }: { piece: PrintPiece; place: SheetPlace<unknown>; links: Record<string, string>; short: boolean }) {
  switch (art.from) {
    case 'file':
      if (art.framed && art.picture) return <CardPrint picture={{ image: art.picture, width: FINISHED.a4.width, height: FINISHED.a4.height, crop: FILL }} caption="" />;
      return art.picture ? <img src={art.picture} alt="" /> : <p>{art.title}</p>;
    case 'photo': {
      const size = kind === 'a3' && short ? SHORT_A3 : PIECE_SIZE[kind];
      return <PosterPrint picture={pictureFrom(art.photo, links)} paper={wide ? { width: size.height, height: size.width } : size} />;
    }
    case 'card':
      return <CardPrint picture={pictureFrom(art.photo, links)} caption={art.photo.caption} />;
    case 'strip':
      return <StripPrint pictures={art.photos.map((photo) => pictureFrom({ ...photo, crop: photo.crop ?? FILL }, links))} caption={art.caption} borders={art.borders} paper={PIECE_SIZE[kind]} />;
    case 'calendar':
      return <CalendarPrint picture={pictureFrom(art.photo, links)} year={art.year} month={art.month} />;
  }
}
