import type { ReactNode } from 'react';
import { countCopies } from '~/domain/photo-prints';
import { sheetsText } from '~/domain/sets';
import { FINISHED, POSTER_LABEL } from '~/domain/sizes';
import { formatCm, formatSizeCm } from '~/domain/units';
import { paperOf, type Picture } from '~/lib/own-photos';
import type { OrderItem, OrderPhoto, OrderWall } from '~/owner/orders';
import { isGift, madeOf, stripBordersOf } from '~/owner/pieces';
import { CalendarPrint, CardPrint, PhotoArea, PosterPrint, StripPrint } from '../photo-print';
import styles from './order-prints.module.css';

/** A photo from the private store, with the customer's crop. `links` are its short-lived addresses. */
export const pictureFrom = ({ file, crop }: OrderPhoto, links: Record<string, string>): Picture | null => {
  const image = file && links[file.id];
  return image && crop ? { image, width: file.width, height: file.height, crop } : null;
};

interface OrderPrintsProps {
  walls: readonly OrderWall[];
  items: readonly OrderItem[];
  links: Record<string, string>;
  /** What belongs under a design request: its proofs. */
  underRequest: (item: OrderItem) => ReactNode;
}

/** Everything in an order, as it must come out of the printer and hang on the wall. */
export function OrderPrints({ walls, items, links, underRequest }: OrderPrintsProps) {
  const gifts = items.filter(isGift);
  const parts = [
    ...walls.map((wall) => ({ place: wall.place, key: wall.id, view: <WallPart wall={wall} prints={items.filter(({ wallId }) => wallId === wall.id)} links={links} /> })),
    ...items.filter((item) => item.wallId === null && !isGift(item)).map((item) => ({ place: item.place, key: item.id, view: <ItemPart item={item} links={links}>{item.kind === 'request' && underRequest(item)}</ItemPart> })),
    ...(gifts.length > 0 ? [{ place: Infinity, key: 'gifts', view: <GiftsPart gifts={gifts} /> }] : []),
  ];
  return <ul className={styles.parts}>{parts.toSorted((a, b) => a.place - b.place).map(({ key, view }) => <li key={key}>{view}</li>)}</ul>;
}

/** The wall as the customer saw it, with a number on every print. The numbers are on the hanging list too. */
function WallPart({ wall: { name, free, gap, width, height }, prints, links }: { wall: OrderWall; prints: readonly OrderItem[]; links: Record<string, string> }) {
  return (
    <article>
      <h3>{name}{free && name !== 'Own wall' && ', changed by the customer'}</h3>
      <p className={styles.facts}>{formatSizeCm({ width, height })}, {free ? 'arranged freely' : `${formatCm(gap)} cm gap`}</p>
      <div className={styles.wall}>
        <div style={{ aspectRatio: `${width} / ${height}`, maxWidth: `${(width / height) * 340}px` }}>
          <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Map of ${name}`}>
            {prints.map((print) => {
              const paper = paperOf(print.size!, print.wide);
              const [photo] = print.photos;
              return photo ? <PhotoArea key={print.id} picture={pictureFrom(photo, links)} frame={paper} x={print.x!} y={print.y!} />
                : print.picture ? <image key={print.id} href={print.picture} x={print.x!} y={print.y!} {...paper} preserveAspectRatio="none" />
                : <rect key={print.id} x={print.x!} y={print.y!} {...paper} fill="#d8d5cf" />;
            })}
          </svg>
          {prints.map((print, index) => (
            <span key={print.id} aria-hidden="true" style={{ left: `${(print.x! / width) * 100}%`, top: `${(print.y! / height) * 100}%` }}>{index + 1}</span>
          ))}
        </div>
      </div>
      <ol className={styles.prints}>
        {prints.map((print) => <li key={print.id}><PrintLine print={print} /></li>)}
      </ol>
    </article>
  );
}

const PrintLine = ({ print: { title, size, sku, enlarged, photos } }: { print: OrderItem }) => (
  <span className={styles.line}>
    <span>{title}{photos[0] && !photos[0].file && <em> Photo missing</em>}</span>
    <strong>{POSTER_LABEL[size!]}</strong>
    <span>{sku ?? 'Own photo'}{enlarged && ', enlarged: check the sharpness'}</span>
  </span>
);

/** What the offers added. The customer knows how many there are, and not which. */
const GiftsPart = ({ gifts }: { gifts: readonly OrderItem[] }) => (
  <article>
    <h3>Free gifts</h3>
    <p className={styles.facts}>A surprise for the customer. They are in the print plan like everything else.</p>
    <ul className={styles.pieces}>
      {gifts.map(({ id, kind, title, picture }) => (
        <li key={id} style={{ width: 118 }}>
          {picture && <img src={picture} alt="" loading="lazy" />}
          <p><strong>{kind === 'gift' ? 'Polaroid-style' : 'A4'}</strong> {title}</p>
        </li>
      ))}
    </ul>
  </article>
);

const REQUEST_LINES = [['format', 'What'], ['style', 'Style'], ['text', 'Text on it'], ['colours', 'Colours'], ['notes', 'Notes']] as const;

function ItemPart({ item, links, children }: { item: OrderItem; links: Record<string, string>; children: ReactNode }) {
  const { kind, title, quantity, photos, details, picture, size, wide } = item;
  const caption = typeof details?.caption === 'string' ? details.caption : '';
  const pictures = photos.map((photo) => pictureFrom(photo, links));

  if (kind === 'poster') {
    const paper = paperOf(size!, wide);
    return (
      <article className={styles.single}>
        <div className={styles.poster} style={{ aspectRatio: `${paper.width} / ${paper.height}` }}>
          {photos[0] ? <PosterPrint picture={pictures[0]!} paper={paper} /> : picture && <img src={picture} alt="" />}
        </div>
        <div>
          <h3>{quantity} × {title}</h3>
          <PrintLine print={item} />
        </div>
      </article>
    );
  }
  if (kind === 'set') {
    const made = madeOf(details);
    return (
      <article className={styles.single}>
        <div className={styles.set}>{picture && <img src={picture} alt="" />}</div>
        <div>
          <h3>{quantity} × {title}</h3>
          <p>{sheetsText({ sheets: made })}{quantity > 1 && ' each'}, {formatSizeCm(made)} on the wall</p>
          <p>{item.sku}</p>
        </div>
      </article>
    );
  }
  if (kind === 'request') {
    return (
      <article>
        <h3>{title}</h3>
        <dl className={styles.request}>
          {REQUEST_LINES.map(([key, name]) => details?.[key] ? <div key={key}><dt>{name}</dt><dd>{String(details[key])}</dd></div> : null)}
          {photos.length > 0 && <div><dt>Photos</dt><dd>{photos.length}, below</dd></div>}
        </dl>
        {children}
      </article>
    );
  }
  if (kind === 'strip') {
    return (
      <article>
        <h3>{quantity} × {title}</h3>
        <p className={styles.facts}>{caption ? `Caption: ${caption}` : 'No caption'}</p>
        <div className={styles.pieces}><div style={{ width: 92 }}><StripPrint pictures={pictures} caption={caption} borders={stripBordersOf(details)} /></div></div>
      </article>
    );
  }
  if (kind === 'calendar') {
    return (
      <article>
        <h3>{quantity} × {title}</h3>
        <ul className={styles.pieces}>
          {pictures.map((one, month) => <li key={photos[month]!.id} style={{ width: 118 }}><CalendarPrint picture={one} year={Number(details?.year)} month={month + 1} /></li>)}
        </ul>
      </article>
    );
  }
  return (
    <article>
      <h3>{kind === 'addOn' ? title : `${countCopies(photos)} ${title}`}</h3>
      <ul className={styles.pieces}>
        {photos.map((photo, index) => (
          <li key={photo.id} style={{ width: `${FINISHED.card.width / 50}px` }}>
            <CardPrint picture={pictures[index]!} caption={photo.caption} />
            <p>{!photo.file && <em>Photo missing. </em>}{photo.copies > 1 && <strong>{photo.copies} copies. </strong>}{photo.caption || 'No caption'}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}
