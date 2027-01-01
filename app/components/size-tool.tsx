import { useState } from 'react';
import { Link } from 'react-router';
import type { ToolPoster } from '~/data/tool-posters';
import { evenWall, mostThatFit } from '~/domain/even-wall';
import { formatRupees } from '~/domain/money';
import { quoteBag, type BagLine, type ShopRules } from '~/domain/pricing';
import { POSTER_LABEL } from '~/domain/sizes';
import { SPACES, type Over } from '~/domain/space';
import { formatCm, formatSizeCm, formatSizeInches, mm } from '~/domain/units';
import { EMPTY_WALL, type Gap } from '~/domain/walls';
import { PHONE, SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { wallLink } from '~/lib/wall-link';
import { FreeWith } from './offers';
import { CardPrint, StripPrint } from './photo-print';
import { paperOf, SizeStage, type ToolSize } from './size-stage';
import { MinusIcon, PlusIcon } from './icons';
import styles from './size-tool.module.css';

const SIZES: readonly { size: ToolSize; name: string; about: string }[] = [
  { size: 'a3', name: 'A3', about: 'The main poster of a wall. You can read it from the door.' },
  { size: 'a4', name: 'A4', about: 'As big as a page of a notebook. Three in a row go over a desk.' },
  { size: 'a6', name: 'A6', about: 'As big as a postcard. Made for small corners and for many at once.' },
  { size: 'strip', name: 'Photo strip', about: 'Four of your photos, like from a photo booth.' },
  { size: 'card', name: 'Polaroid-style', about: 'One of your photos with a white border, smaller than a phone.' },
];
/** How many there are at first: a wall that looks good above a desk. */
const AT_FIRST: Record<ToolSize, number> = { a3: 2, a4: 3, a6: 8, strip: 6, card: 20 };
const PLACES: readonly Over[] = ['desk', 'bed', 'sofa', 'door'];
const PLACE_NAMES: Partial<Record<Over, string>> = { desk: 'Desk', bed: 'Bed', sofa: 'Sofa', door: 'Door' };
const GAP: Gap = 4000;
const NARROWEST = mm(400);
const WIDEST = mm(3000);
/** The studio takes this many, and nobody counts further with a button. */
const MOST = 24;

interface SizeToolProps {
  rules: ShopRules;
  posters: readonly ToolPoster[];
  /** One poster for each paper size, for the comparison. */
  samples: Record<'a3' | 'a4' | 'a6', string>;
}

/** All prints to scale beside each other, and next to them a wall to try the chosen one on. */
export function SizeTool({ rules, posters, samples }: SizeToolProps) {
  const [size, setSize] = useState<ToolSize>('a4');
  const [over, setOver] = useState<Over>('desk');
  const [width, setWidth] = useState(SPACES.desk.width);
  const [wanted, setWanted] = useState(AT_FIRST.a4);

  const chosen = SIZES.find((one) => one.size === size)!;
  const paper = paperOf(size);
  const most = Math.min(MOST, mostThatFit(paper, over, width, GAP));
  const count = Math.max(1, Math.min(wanted, most));
  const wall = evenWall(paper, count, over, width, GAP)!;

  const poster = size === 'strip' || size === 'card' ? null : size;
  const line: BagLine = poster ? { kind: 'poster', size: poster, quantity: count } : { kind: size as 'strip' | 'card', quantity: count };
  const quote = quoteBag([line], 'delivery', rules);
  const short = quote.blockers.flatMap((blocker) => (blocker.reason === 'piecesShort' ? blocker.addMore : []))[0];
  const priceOf = (one: ToolSize) => (one === 'strip' ? rules.strip : one === 'card' ? rules.card : rules.poster[one]);
  const least = { a3: 1, a4: 1, ...rules.minimumPieces }[size];

  const free = poster ? wall.places.map((place, at) => ({ ...place, size: poster, design: posters[at % posters.length]!.slug })) : null;
  const studio = free && wallLink(EMPTY_WALL, { designs: free.map(({ design }) => design), gap: GAP, selected: -1, space: wall.space, free, tidy: true });

  const choose = (next: ToolSize) => {
    setSize(next);
    setWanted(AT_FIRST[next]);
  };
  const scale = (one: { width: number }) => ({ flexGrow: one.width, flexBasis: 0 });
  const pictures = {
    a3: <img src={samples.a3} alt="" loading="lazy" />,
    a4: <img src={samples.a4} alt="" loading="lazy" />,
    a6: <img src={samples.a6} alt="" loading="lazy" />,
    strip: <StripPrint pictures={SAMPLE_PHOTOS.slice(0, 4).map(({ small }) => samplePicture(small))} borders={rules.stripBorders} />,
    card: <CardPrint picture={samplePicture(SAMPLE_PHOTOS[1]!.small)} />,
  } satisfies Record<ToolSize, unknown>;

  return (
    <div className={styles.tool}>
      <div className={styles.compare}>
        <div className={styles.lineup} aria-hidden="true">
          {(['a3', 'a4', 'a6'] as const).map((one) => <div key={one} style={scale(paperOf(one))} data-chosen={one === size || undefined}>{pictures[one]}</div>)}
          {/* Photo prints are as small as a phone, so one stands beside them */}
          <div style={{ ...scale(PHONE), aspectRatio: `${PHONE.width} / ${PHONE.height}` }} className={styles.phone} />
          {(['strip', 'card'] as const).map((one) => <div key={one} style={scale(paperOf(one))} data-chosen={one === size || undefined}>{pictures[one]}</div>)}
        </div>
        <fieldset className={styles.sizes}>
          <legend className="visually-hidden">Print size</legend>
          {SIZES.map((one) => (
            <label key={one.size}>
              <input type="radio" name="tool-size" checked={one.size === size} onChange={() => choose(one.size)} />
              <strong>{one.name}</strong>
              <span>{formatSizeCm(paperOf(one.size))}</span>
              <b>{formatRupees(priceOf(one.size))}</b>
            </label>
          ))}
        </fieldset>
        <div className={styles.about}>
          <strong>{chosen.name}</strong>
          <p>{formatSizeCm(paper)}<br />{formatSizeInches(paper)}</p>
          <p>{chosen.about}{least > 1 && ` From ${least} pieces, any mix.`}</p>
        </div>
      </div>

      <div className={styles.try}>
        <SizeStage wall={wall} size={size} posters={posters} />
        <div className={styles.controls}>
          <fieldset className={styles.places}>
            <legend>Where does it go?</legend>
            {PLACES.map((place) => (
              <label key={place}>
                <input type="radio" name="tool-place" checked={place === over} onChange={() => { setOver(place); setWidth(SPACES[place].width); }} />
                {PLACE_NAMES[place]}
              </label>
            ))}
          </fieldset>
          <div className={styles.count} role="group" aria-label="How many">
            <span aria-hidden="true">How many?</span>
            <button type="button" aria-label="One less" disabled={count <= 1} onClick={() => setWanted(count - 1)}><MinusIcon /></button>
            <output>{count}</output>
            <button type="button" aria-label="One more" disabled={count >= most} onClick={() => setWanted(count + 1)}><PlusIcon /></button>
          </div>
          <label className={styles.width}>
            <span>How wide is it? <b>{formatCm(width)} cm</b></span>
            <input type="range" min={NARROWEST / 1000} max={WIDEST / 1000} step="5" value={width / 1000} onChange={(event) => setWidth(Number(event.target.value) * 1000)} />
          </label>
        </div>
        <div className={styles.result}>
          <p role="status">
            <strong>{count} {poster ? POSTER_LABEL[poster] : chosen.name} {count === 1 ? 'print' : 'prints'}, {formatSizeCm(wall.size)}.</strong>{' '}
            {count >= most ? (most === MOST ? 'That is the most we draw here.' : 'More do not fit there.') : `Up to ${most} fit there.`}
            {short !== undefined && ` You can order from ${count + short}.`}
          </p>
          <p className={styles.price}>{formatRupees(quote.prints)}</p>
          {studio ? <Link to={studio} className="button">Open this wall</Link> : <Link to={size === 'card' ? '/customize/prints' : '/customize/strip'} className="button">Use your photos</Link>}
        </div>
        <FreeWith quote={quote} rules={rules} />
      </div>
    </div>
  );
}
