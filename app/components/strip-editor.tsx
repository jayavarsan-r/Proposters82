import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { placePhoto, sharpness } from '~/domain/crop';
import { formatRupees } from '~/domain/money';
import { describeStrips, LONGEST_CAPTION, PHOTOS_ON_STRIP } from '~/domain/photo-prints';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED, stripFrames } from '~/domain/sizes';
import { useBag, type BagItem } from '~/lib/bag';
import { pictureOf } from '~/lib/own-photos';
import type { Photo } from '~/lib/photo-box';
import { piecesShort, type Shot } from '~/lib/photo-items';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { forgetWork, useKeep } from '~/lib/unfinished';
import { useAddPhotos } from '~/lib/use-add-photos';
import { allFilled, useShots, type Shots } from '~/lib/use-shots';
import bench from './photo-bench.module.css';
import styles from './strip-editor.module.css';
import { CropHandle, ZoomSlider } from './crop-handle';
import { EmptyBench, paperStyle, PhotoBench, SoftNote } from './photo-bench';
import { PosterPrint, StripPrint } from './photo-print';
import { countUse, PhotoTray } from './photo-tray';
import { ShotList } from './shot-list';
import { Stepper } from './stepper';
import { WallBuyRow } from './wall-buy-row';

const STRIP = FINISHED.stripWide;
const NAMES = Array.from({ length: PHOTOS_ON_STRIP }, (_, index) => `Photo ${index + 1}`);
const EMPTY: Shots = NAMES.map(() => null);

interface StripEditorProps {
  heading: string;
  photos: readonly Photo[];
  forgetful: boolean;
  ready: boolean;
  rules: ShopRules;
  initial: { shots: Shots; caption: string; quantity: number } | null;
  editing: string | undefined;
  items: readonly BagItem[];
}

/** Four photos and a caption on one strip. */
export function StripEditor({ heading, photos, forgetful, ready, rules, initial, editing, items }: StripEditorProps) {
  const { stripBorders: borders } = rules;
  const { photo: frame, tops } = stripFrames(STRIP, borders);
  const navigate = useNavigate();
  const { add, replace } = useBag();
  const { shots, at, select, putIn, move, changeCrop } = useShots(initial?.shots ?? EMPTY);
  const [caption, setCaption] = useState(initial?.caption ?? '');
  const [quantity, setQuantity] = useState(initial?.quantity ?? rules.minimumPieces.strip);
  const [said, setSaid] = useState('');
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const started = shots.some((shot) => shot !== null);
  useKeep('strip', useMemo(() => (started ? { shots, caption } : null), [started, shots, caption]), ready && !editing);

  const use = (ids: readonly string[]) => {
    setSaid('');
    putIn(ids);
  };
  const adding = useAddPhotos((added) => use(added.map(({ id }) => id)));
  const lead = `Four photos on one strip, 4.22 × 14 cm. ${formatRupees(rules.strip)} each, ${rules.minimumPieces.strip} or more.`;

  if (!started) {
    return (
      <EmptyBench
        heading={heading}
        lead={lead}
        adding={adding}
        forgetful={forgetful}
        light={SAMPLE_PHOTOS[6]!.small}
        button={ready ? 'Choose 4 photos' : null}
        example={[0, 3, 5].map((first, index) => (
          <div key={first} className={`${bench.paper} ${styles.example}`} data-fan={index} style={paperStyle(STRIP)}>
            <StripPrint
              pictures={[0, 1, 2, 3].map((step) => samplePicture(SAMPLE_PHOTOS[(first + step) % SAMPLE_PHOTOS.length]!.image))}
              caption={['Batch of 2026', 'Weekend', 'Us'][index]!}
              borders={borders}
            />
          </div>
        ))}
      >
        {photos.length > 0 && <PhotoTray photos={photos} adding={adding} forgetful={false} used={new Map()} action="Use photo" onPick={({ id }) => use([id])} />}
      </EmptyBench>
    );
  }

  const shot = shots[at] ?? null;
  const photo = photos.find(({ id }) => id === shot?.photo);
  const pictures = shots.map((one) => pictureOf(one, photos));
  const sharpnessOf = (one: Shot | null) => {
    const of = photos.find(({ id }) => id === one?.photo);
    return one && of ? sharpness(placePhoto(of, frame, one.crop)) : null;
  };
  const isSoft = (one: Shot | null) => one !== null && !accepted.has(one.photo) && sharpnessOf(one)?.level === 'soft';
  const sharp = sharpnessOf(shot);
  const short = piecesShort(items, { kind: 'strip', quantity }, rules, editing);

  function finish() {
    const empty = pictures.indexOf(null);
    const soft = shots.findIndex(isSoft);
    if (empty >= 0 || !allFilled(shots)) {
      select(Math.max(0, empty));
      return setSaid(`Space ${empty + 1} is empty. Pick a photo for it. The same one may be there twice.`);
    }
    if (soft >= 0) {
      select(soft);
      return setSaid(`Look at photo ${soft + 1} first.`);
    }
    const item = { kind: 'strip' as const, shots: [...shots], caption, quantity };
    if (editing) replace(editing, item);
    else {
      add(item);
      forgetWork('strip');
    }
    navigate('/cart');
  }

  return (
    <PhotoBench
      heading={heading}
      lead={lead}
      adding={adding}
      light={photo?.small ?? photos.find(({ id }) => shots.some((one) => one?.photo === id))?.small}
      stage={
        <div className={styles.pair}>
          <div className={styles.strip} style={paperStyle(STRIP)}>
            <StripPrint pictures={pictures} caption={caption} borders={borders} />
            {NAMES.map((name, index) => (
              <button
                key={name}
                type="button"
                data-print=""
                aria-label={`${name} on the strip`}
                aria-pressed={index === at}
                style={{
                  left: `${(borders.side / STRIP.width) * 100}%`,
                  top: `${(tops[index]! / STRIP.height) * 100}%`,
                  width: `${(frame.width / STRIP.width) * 100}%`,
                  height: `${(frame.height / STRIP.height) * 100}%`,
                }}
                onClick={() => select(index)}
              >
                {!pictures[index] && index + 1}
              </button>
            ))}
          </div>
          <div className={styles.close}>
            <p>{NAMES[at]}</p>
            <div className={styles.photo} style={paperStyle(frame)}>
              {shot && photo ? (
                <>
                  <PosterPrint picture={pictures[at]!} paper={frame} />
                  <CropHandle photo={photo} frame={frame} crop={shot.crop} onCrop={changeCrop} name={NAMES[at]!} />
                </>
              ) : (
                <span>Pick a photo</span>
              )}
            </div>
            {shot && photo && <p className={styles.tip}>Drag to move it</p>}
          </div>
        </div>
      }
    >
      {shot && photo && <ZoomSlider photo={photo} frame={frame} crop={shot.crop} onCrop={changeCrop} />}
      {shot && sharp && isSoft(shot) && <SoftNote ppi={sharp.ppi} onAccept={() => setAccepted(new Set([...accepted, shot.photo]))} />}
      <PhotoTray photos={photos} adding={adding} forgetful={forgetful} used={countUse(shots.map((one) => one?.photo))} action={`Put in space ${at + 1}: photo`} onPick={({ id }) => use([id])} />
      <ShotList names={NAMES} pictures={pictures} frame={frame} selected={at} onSelect={select} onMove={move} />
      <div className={bench.field}>
        <label htmlFor="caption">Caption at the bottom</label>
        <input id="caption" value={caption} maxLength={LONGEST_CAPTION} placeholder="Leave empty for none" autoComplete="off" onChange={(event) => setCaption(event.target.value)} />
      </div>
      <div className={bench.between}>
        <span className={bench.fieldName}>{describeStrips(quantity)}</span>
        <Stepper label="How many strips" value={quantity} onChange={setQuantity} />
      </div>
      <p role="status" className={bench.said}>{said}</p>
      {short > 0 && <p className={bench.hint}>Strips start at {rules.minimumPieces.strip}. {short} more to go, with these or other photos.</p>}
      <WallBuyRow className={bench.buy} price={rules.strip * quantity}>
        <button type="button" className="button" onClick={finish}>
          {editing ? 'Save changes' : `Add ${quantity} ${quantity === 1 ? 'strip' : 'strips'} to bag`}
        </button>
      </WallBuyRow>
    </PhotoBench>
  );
}
