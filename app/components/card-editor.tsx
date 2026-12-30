import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router';
import { FILL, placePhoto, sharpness, type Crop } from '~/domain/crop';
import { formatRupees } from '~/domain/money';
import { countCopies, describeCards, LONGEST_CAPTION, PHOTOS_IN_ADD_ON } from '~/domain/photo-prints';
import { quoteBag, type BagLine, type ShopRules } from '~/domain/pricing';
import { CARD_BORDER, FINISHED } from '~/domain/sizes';
import { useBag, type BagItem } from '~/lib/bag';
import { pictureOf } from '~/lib/own-photos';
import type { Photo } from '~/lib/photo-box';
import { fillCopies, piecesShort, type Card } from '~/lib/photo-items';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { forgetWork, useKeep } from '~/lib/unfinished';
import { useAddPhotos } from '~/lib/use-add-photos';
import bench from './photo-bench.module.css';
import styles from './card-editor.module.css';
import { CropHandle, ZoomSlider } from './crop-handle';
import { EmptyBench, paperStyle, PhotoBench, SoftNote } from './photo-bench';
import { CardPrint } from './photo-print';
import { countUse, PhotoTray } from './photo-tray';
import { Stepper } from './stepper';
import { WallBuyRow } from './wall-buy-row';

const FRAME = FINISHED.cardPhoto;
const part = (length: number, whole: number) => `${(length / whole) * 100}%`;
const PHOTO_AREA = {
  inset: 'auto',
  left: part(CARD_BORDER.side, FINISHED.card.width),
  top: part(CARD_BORDER.top, FINISHED.card.height),
  width: part(FRAME.width, FINISHED.card.width),
  height: part(FRAME.height, FINISHED.card.height),
};

const newCard = (photo: string): Card => ({ photo, crop: FILL, caption: '', copies: 1 });

interface CardEditorProps {
  heading: string;
  photos: readonly Photo[];
  forgetful: boolean;
  /** False while the photo box opens. */
  ready: boolean;
  rules: ShopRules;
  /** The four prints for one price, next to a poster. */
  four: boolean;
  initial: readonly Card[];
  editing: string | undefined;
  items: readonly BagItem[];
}

/** Many photos at once, each with its own crop, caption and number of copies. */
export function CardEditor({ heading, photos, forgetful, ready, rules, four, initial, editing, items }: CardEditorProps) {
  const navigate = useNavigate();
  const { add, replace } = useBag();
  const [{ cards, at }, setWork] = useState({ cards: [...initial], at: 0 });
  const [said, setSaid] = useState('');
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  useKeep('cards', cards, ready && !four && !editing);

  const adding = useAddPhotos((added) => putIn(added.map(({ id }) => id)));

  /** Adds these photos. Of the four, a fifth takes the place of the chosen one. */
  function putIn(ids: readonly string[]) {
    setSaid('');
    setWork((work) => {
      const room = four ? Math.max(0, PHOTOS_IN_ADD_ON - work.cards.length) : ids.length;
      if (four && room === 0) return { ...work, cards: work.cards.map((card, index) => (index === work.at ? newCard(ids[0]!) : card)) };
      return { cards: [...work.cards, ...ids.slice(0, room).map(newCard)], at: work.cards.length };
    });
  }

  function pick({ id }: Photo) {
    const known = cards.findIndex(({ photo }) => photo === id);
    if (four || known < 0) putIn([id]);
    else setWork({ cards, at: known });
  }

  const changeCard = useCallback((change: Partial<Card>) => {
    setWork((work) => ({ ...work, cards: work.cards.map((card, index) => (index === work.at ? { ...card, ...change } : card)) }));
  }, []);
  const changeCrop = useCallback((crop: Crop) => changeCard({ crop }), [changeCard]);

  const lead = four
    ? `Four Polaroid-style prints for ${formatRupees(rules.cardAddOn)}, next to a poster or a wall.`
    : `${formatRupees(rules.card)} each, ${rules.minimumPieces.card} or more. Pick many photos at once.`;

  const card = cards[at];
  if (!card) {
    return (
      <EmptyBench
        heading={heading}
        lead={lead}
        adding={adding}
        forgetful={forgetful}
        light={SAMPLE_PHOTOS[5]!.small}
        button={ready ? (four ? 'Choose 4 photos' : 'Choose photos') : null}
        example={[5, 1, 3, 0, 6].map((photo, index) => (
          <div key={photo} className={`${bench.paper} ${styles.card}`} data-fan={index} style={paperStyle(FINISHED.card)}>
            <CardPrint picture={samplePicture(SAMPLE_PHOTOS[photo]!.image)} caption={['Marina, 6 pm', '', 'Diwali', 'Batch of 2026', ''][index]!} />
          </div>
        ))}
      >
        {photos.length > 0 && <PhotoTray photos={photos} adding={adding} forgetful={false} used={new Map()} action="Print photo" onPick={pick} />}
      </EmptyBench>
    );
  }

  const photo = photos.find(({ id }) => id === card.photo);
  const total = countCopies(cards);
  const line: BagLine = four ? { kind: 'cardAddOn', quantity: 1 } : { kind: 'card', quantity: total };
  const short = four ? PHOTOS_IN_ADD_ON - cards.length : piecesShort(items, line, rules, editing);
  const softness = (one: Card) => {
    const of = photos.find(({ id }) => id === one.photo);
    return of ? sharpness(placePhoto(of, FRAME, one.crop)) : null;
  };
  const isSoft = (one: Card) => !accepted.has(one.photo) && softness(one)?.level === 'soft';
  const sharp = softness(card);

  function remove() {
    setWork({ cards: cards.filter((_, index) => index !== at), at: Math.max(0, Math.min(at, cards.length - 2)) });
    setSaid('');
  }

  function finish() {
    const missing = cards.findIndex((one) => !photos.some(({ id }) => id === one.photo));
    const soft = cards.findIndex(isSoft);
    if (four && short > 0) return setSaid(`Pick ${short} more ${short === 1 ? 'photo' : 'photos'}. The same one may be there twice.`);
    if (missing >= 0) {
      setWork({ cards, at: missing });
      return setSaid(`The photo of print ${missing + 1} is not on this phone any more. Take it out, or pick another.`);
    }
    if (soft >= 0) {
      setWork({ cards, at: soft });
      return setSaid(`Look at print ${soft + 1} first.`);
    }
    const item = four
      ? { kind: 'addOn' as const, cards: cards.map((one) => ({ ...one, copies: 1 as const })) }
      : { kind: 'cards' as const, cards };
    if (editing) replace(editing, item);
    else add(item);
    if (!four && !editing) forgetWork('cards');
    navigate('/cart');
  }

  return (
    <PhotoBench
      heading={heading}
      lead={lead}
      adding={adding}
      light={photo?.small}
      stage={
        <>
          {cards.map((one, index) => {
            const away = index - at;
            if (Math.abs(away) > 2) return null;
            return (
              <div key={index} className={`${bench.paper} ${styles.card}`} data-away={away} style={paperStyle(FINISHED.card)}>
                <CardPrint picture={pictureOf(one, photos, away !== 0)} caption={one.caption} />
                {away === 0 && photo && (
                  <CropHandle photo={photo} frame={FRAME} crop={one.crop} onCrop={changeCrop} name={`Photo ${at + 1}`} place={PHOTO_AREA} />
                )}
              </div>
            );
          })}
          <ol className={styles.row} aria-label="Your prints">
            {cards.map((one, index) => (
              <li key={index}>
                <button
                  type="button"
                  aria-current={index === at || undefined}
                  aria-label={`Print ${index + 1}, ${one.copies} ${one.copies === 1 ? 'copy' : 'copies'}`}
                  onClick={() => setWork({ cards, at: index })}
                >
                  <CardPrint picture={pictureOf(one, photos, true)} caption={one.caption} />
                  {one.copies > 1 && <span>×{one.copies}</span>}
                </button>
              </li>
            ))}
          </ol>
        </>
      }
    >
      <div className={bench.between}>
        <h2>
          Print {at + 1} of {cards.length}
        </h2>
        <button type="button" className={bench.link} onClick={remove}>
          Take it out
        </button>
      </div>
      {photo && <ZoomSlider photo={photo} frame={FRAME} crop={card.crop} onCrop={changeCrop} />}
      {sharp && isSoft(card) && <SoftNote ppi={sharp.ppi} onAccept={() => setAccepted(new Set([...accepted, card.photo]))} />}
      <div className={bench.field}>
        <label htmlFor="caption">Caption in the white border</label>
        <input id="caption" value={card.caption} maxLength={LONGEST_CAPTION} placeholder="Leave empty for none" autoComplete="off" onChange={(event) => changeCard({ caption: event.target.value })} />
      </div>
      {!four && (
        <div className={bench.between}>
          <span className={styles.copies}>
            Copies <Stepper label="Copies of this photo" value={card.copies} onChange={(copies) => changeCard({ copies })} />
          </span>
          {cards.length > 1 && cards.some(({ copies }) => copies !== card.copies) && (
            <button type="button" className={bench.link} onClick={() => setWork({ at, cards: cards.map((one) => ({ ...one, copies: card.copies })) })}>
              {card.copies} of every photo
            </button>
          )}
        </div>
      )}
      <PhotoTray photos={photos} adding={adding} forgetful={forgetful} used={countUse(cards.map((one) => one.photo))} action="Print photo" onPick={pick} />
      <p role="status" className={bench.said}>{said}</p>
      {short > 0 && (
        <p className={bench.hint}>
          {four ? (
            `${short} more to pick.`
          ) : (
            <>
              Polaroid-style prints start at {rules.minimumPieces.card}, so {short} more.{' '}
              <button type="button" onClick={() => setWork({ at, cards: fillCopies(cards, total + short) })}>
                Add copies to make {total + short}
              </button>
            </>
          )}
        </p>
      )}
      {!four && short === 0 && <p className={bench.hint}>{describeCards(cards)}.</p>}
      <WallBuyRow className={bench.buy} price={quoteBag([line], 'pickup', rules).prints}>
        <button type="button" className="button" onClick={finish}>
          {editing ? 'Save changes' : four ? 'Add 4 prints to bag' : `Add ${total} ${total === 1 ? 'print' : 'prints'} to bag`}
        </button>
      </WallBuyRow>
    </PhotoBench>
  );
}
