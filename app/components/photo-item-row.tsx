import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { describeCards, describeStrips } from '~/domain/photo-prints';
import { quoteBag, type ShopRules } from '~/domain/pricing';
import { FINISHED } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import type { PhotoGroup } from '~/lib/bag';
import { pictureOf } from '~/lib/own-photos';
import type { Photo } from '~/lib/photo-box';
import type { PhotoItem } from '~/lib/photo-items';
import styles from './photo-item-row.module.css';
import { CalendarPrint, CardPrint, StripPrint } from './photo-print';
import { Stepper } from './stepper';

interface PhotoItemRowProps {
  group: PhotoGroup;
  photos: readonly Photo[];
  rules: ShopRules;
  /** A photo it needs is not on this phone. */
  missing: boolean;
  /** The row's own looks, from the bag. */
  classes: Record<'group' | 'actions' | 'remove' | 'price' | 'error', string>;
  onRemove: () => void;
  onQuantity: (quantity: number) => void;
}

const editLink = ({ id, kind }: PhotoItem): string => {
  const page = { cards: 'prints?', addOn: 'prints?four=1&', strip: 'strip?', calendar: 'calendar?', request: 'design?' }[kind];
  return `/customize/${page}edit=${encodeURIComponent(id)}`;
};

/** One order of own photos: what it is, how many pieces of paper, and the same crops as in the editor. */
export function PhotoItemRow({ group: { item, line }, photos, rules, missing, classes, onRemove, onQuantity }: PhotoItemRowProps) {
  let name: string;
  let picture: ReactNode;
  let about: string[];
  switch (item.kind) {
    case 'cards':
    case 'addOn':
      name = item.kind === 'cards' ? 'Polaroid-style prints' : '4 of your photos';
      about = [item.kind === 'cards' ? describeCards(item.cards) : 'Polaroid-style, added to your posters', `${formatSizeCm(FINISHED.card)} each`];
      picture = item.cards.slice(0, 3).map((card, index) => (
        <span key={index} data-card={index}><CardPrint picture={pictureOf(card, photos, true)} caption={card.caption} /></span>
      ));
      break;
    case 'strip':
      name = 'Photo strip';
      about = [describeStrips(item.quantity), ...(item.caption ? [`“${item.caption}”`] : [])];
      picture = <span data-strip=""><StripPrint pictures={item.shots.map((shot) => pictureOf(shot, photos, true))} caption={item.caption} borders={rules.stripBorders} /></span>;
      break;
    case 'calendar':
      name = `Photo calendar ${item.year}`;
      about = ['12 cards, one photo each'];
      picture = <span data-calendar=""><CalendarPrint picture={pictureOf(item.shots[0], photos, true)} year={item.year} month={1} /></span>;
      break;
    case 'request': {
      name = 'A design made for you';
      const count = item.photos.length;
      about = [item.format, item.style === 'You decide' ? '' : item.style, item.text && `“${item.text}”`, count > 0 ? `${count} ${count === 1 ? 'photo' : 'photos'}` : ''].filter(Boolean);
      const first = photos.find(({ id }) => id === item.photos[0]);
      picture = <span data-request="">{first ? <img src={first.small} alt="" /> : '?'}</span>;
    }
  }
  return (
    <li className={classes.group} data-quote={item.kind === 'request' || undefined}>
      <div className={styles.picture} aria-hidden="true">{picture}</div>
      <div>
        <h2>{name}</h2>
        {about.map((text) => <p key={text}>{text}</p>)}
        {missing && <p className={classes.error}>A photo is not on this phone any more. Edit this and pick another.</p>}
        <div className={classes.actions}>
          {(item.kind === 'strip' || item.kind === 'calendar') && <Stepper label={`How many of ${name}`} value={item.quantity} onChange={onQuantity} />}
          <Link to={editLink(item)} className="text-link">
            Edit<span className="visually-hidden"> {name}</span>
          </Link>
          <button type="button" className={classes.remove} onClick={onRemove}>
            Remove<span className="visually-hidden"> {name}</span>
          </button>
        </div>
      </div>
      <p className={classes.price}>{item.kind === 'request' ? 'Quote needed' : formatRupees(quoteBag([line], 'pickup', rules).prints)}</p>
    </li>
  );
}
