import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { CALENDAR_CARD, MONTHS } from '~/domain/calendar';
import { placePhoto, sharpness } from '~/domain/crop';
import { formatRupees, type Paise } from '~/domain/money';
import { FINISHED } from '~/domain/sizes';
import { useBag } from '~/lib/bag';
import { pictureOf } from '~/lib/own-photos';
import type { Photo } from '~/lib/photo-box';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { forgetWork, useKeep } from '~/lib/unfinished';
import { useAddPhotos } from '~/lib/use-add-photos';
import { allFilled, useShots, type Shots } from '~/lib/use-shots';
import bench from './photo-bench.module.css';
import { CropHandle, ZoomSlider } from './crop-handle';
import { EmptyBench, paperStyle, PhotoBench, SoftNote } from './photo-bench';
import { CalendarPrint } from './photo-print';
import { countUse, PhotoTray } from './photo-tray';
import { ShotList } from './shot-list';
import { Stepper } from './stepper';
import { WallBuyRow } from './wall-buy-row';

const CARD = FINISHED.calendarCard;
const FRAME = CALENDAR_CARD.photo;
const part = (length: number, whole: number) => `${(length / whole) * 100}%`;
const PHOTO_AREA = {
  inset: 'auto',
  left: part(CALENDAR_CARD.side, CARD.width),
  top: part(CALENDAR_CARD.top, CARD.height),
  width: part(FRAME.width, CARD.width),
  height: part(FRAME.height, CARD.height),
};

interface CalendarEditorProps {
  heading: string;
  photos: readonly Photo[];
  forgetful: boolean;
  ready: boolean;
  price: Paise;
  initial: { shots: Shots; year: number; quantity: number };
  editing: string | undefined;
}

/** Twelve cards, one photo for each month. The page only exists once the shop has set a price. */
export function CalendarEditor({ heading, photos, forgetful, ready, price, initial, editing }: CalendarEditorProps) {
  const navigate = useNavigate();
  const { add, replace } = useBag();
  const { shots, at, select, putIn, move, changeCrop } = useShots(initial.shots);
  const [year, setYear] = useState(initial.year);
  const [quantity, setQuantity] = useState(initial.quantity);
  const [said, setSaid] = useState('');
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const started = shots.some((shot) => shot !== null);
  useKeep('calendar', useMemo(() => (started ? { shots } : null), [started, shots]), ready && !editing);

  const use = (ids: readonly string[]) => {
    setSaid('');
    putIn(ids);
  };
  const adding = useAddPhotos((added) => use(added.map(({ id }) => id)));
  const lead = `Twelve cards, one of your photos for each month. ${formatRupees(price)}.`;

  if (!started) {
    return (
      <EmptyBench
        heading={heading}
        lead={lead}
        adding={adding}
        forgetful={forgetful}
        light={SAMPLE_PHOTOS[7]!.small}
        button={ready ? 'Choose 12 photos' : null}
        example={
          <div className={bench.paper} style={paperStyle(CARD)}>
            <CalendarPrint picture={samplePicture(SAMPLE_PHOTOS[7]!.image)} year={year} month={1} />
          </div>
        }
      >
        {photos.length > 0 && <PhotoTray photos={photos} adding={adding} forgetful={false} used={new Map()} action="Use photo" onPick={({ id }) => use([id])} />}
      </EmptyBench>
    );
  }

  const shot = shots[at] ?? null;
  const photo = photos.find(({ id }) => id === shot?.photo);
  const pictures = shots.map((one) => pictureOf(one, photos));
  const sharp = shot && photo ? sharpness(placePhoto(photo, FRAME, shot.crop)) : null;

  function finish() {
    const empty = pictures.indexOf(null);
    if (empty >= 0 || !allFilled(shots)) {
      select(Math.max(0, empty));
      return setSaid(`${MONTHS[empty]} has no photo yet. The same one may be there twice.`);
    }
    const item = { kind: 'calendar' as const, year, shots: [...shots], quantity };
    if (editing) replace(editing, item);
    else {
      add(item);
      forgetWork('calendar');
    }
    navigate('/cart');
  }

  return (
    <PhotoBench
      heading={heading}
      lead={lead}
      adding={adding}
      light={photo?.small}
      stage={
        <div className={bench.paper} style={paperStyle(CARD)}>
          <CalendarPrint picture={pictures[at] ?? null} year={year} month={at + 1} />
          {shot && photo && <CropHandle photo={photo} frame={FRAME} crop={shot.crop} onCrop={changeCrop} name={MONTHS[at]!} place={PHOTO_AREA} />}
        </div>
      }
    >
      <fieldset className={bench.choices}>
        <legend>Year</legend>
        {[initial.year, initial.year + 1].map((option) => (
          <label key={option}>
            <input type="radio" name="year" checked={option === year} onChange={() => setYear(option)} />
            {option}
          </label>
        ))}
      </fieldset>
      {shot && photo && <ZoomSlider photo={photo} frame={FRAME} crop={shot.crop} onCrop={changeCrop} />}
      {shot && sharp?.level === 'soft' && !accepted.has(shot.photo) && (
        <SoftNote ppi={sharp.ppi} onAccept={() => setAccepted(new Set([...accepted, shot.photo]))} />
      )}
      <PhotoTray photos={photos} adding={adding} forgetful={forgetful} used={countUse(shots.map((one) => one?.photo))} action={`Put in ${MONTHS[at]}: photo`} onPick={({ id }) => use([id])} />
      <ShotList names={MONTHS} pictures={pictures} frame={FRAME} selected={at} onSelect={select} onMove={move} />
      <div className={bench.between}>
        <span className={bench.fieldName}>How many calendars</span>
        <Stepper label="How many calendars" value={quantity} onChange={setQuantity} />
      </div>
      <p role="status" className={bench.said}>{said}</p>
      <WallBuyRow className={bench.buy} price={price * quantity}>
        <button type="button" className="button" onClick={finish}>
          {editing ? 'Save changes' : 'Add to bag'}
        </button>
      </WallBuyRow>
    </PhotoBench>
  );
}
