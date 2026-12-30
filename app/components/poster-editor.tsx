import { useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { placePhoto, sharpness, type Crop } from '~/domain/crop';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { POSTER_LABEL, POSTER_SIZES, type PosterSize } from '~/domain/sizes';
import { tidyWalls } from '~/domain/tidy';
import { formatSizeCm } from '~/domain/units';
import { EMPTY_WALL } from '~/domain/walls';
import { useBag } from '~/lib/bag';
import { paperOf, pictureOf, softSizes, startCrop } from '~/lib/own-photos';
import { makeCut, type Photo } from '~/lib/photo-box';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { POSTER_ROOMS } from '~/lib/rooms';
import { useAddPhotos } from '~/lib/use-add-photos';
import { startingWall, wallLink } from '~/lib/wall-link';
import bench from './photo-bench.module.css';
import { CropHandle, ZoomSlider } from './crop-handle';
import { EmptyBench, paperStyle, PhotoBench, SoftNote } from './photo-bench';
import { PosterPrint } from './photo-print';
import { countUse, PhotoTray } from './photo-tray';
import { RoomScene } from './room-scene';
import { Stepper } from './stepper';
import { WallBuyRow } from './wall-buy-row';

export interface PosterWork {
  photo: string;
  crop: Crop;
  wide: boolean;
  size: PosterSize;
  quantity: number;
}

interface PosterEditorProps {
  heading: string;
  photos: readonly Photo[];
  forgetful: boolean;
  ready: boolean;
  rules: ShopRules;
  initial: PosterWork | null;
  editing: string | undefined;
}

/** Where the poster hangs in the preview: over a desk, with a chair and a lamp to compare it with. */
const ROOM = POSTER_ROOMS[1];

/** One photo as an A3, A4 or A6 poster. */
export function PosterEditor({ heading, photos, forgetful, ready, rules, initial, editing }: PosterEditorProps) {
  const navigate = useNavigate();
  const { addPoster, replace } = useBag();
  const [work, setWork] = useState(initial);
  const [inRoom, setInRoom] = useState(false);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');

  const use = (photo: Photo) => {
    setAccepted(false);
    setSaid('');
    setWork((old) => ({ size: old?.size ?? 'a4', quantity: old?.quantity ?? 1, photo: photo.id, ...startCrop(photo) }));
  };
  const adding = useAddPhotos((added) => use(added[0]!));
  const lead = `Upright or on its side, from ${formatRupees(rules.poster.a6)}. The whole photo, or right up to the edge.`;
  const photo = photos.find(({ id }) => id === work?.photo);

  if (!work || !photo) {
    const [sheet, room] = [paperOf('a3', false), ROOM.single];
    return (
      <EmptyBench
        heading={heading}
        lead={lead}
        adding={adding}
        forgetful={forgetful}
        light={SAMPLE_PHOTOS[4]!.small}
        button={ready ? 'Choose a photo' : null}
        example={
          <RoomScene
            room={ROOM}
            look={room.look}
            className={bench.room}
            prints={[{ slug: 'sample', image: '', picture: samplePicture(SAMPLE_PHOTOS[4]!.image), alt: '', paper: sheet, x: room.x - ROOM.wall.x - sheet.width / 2, y: room.y - ROOM.wall.y - sheet.height / 2 }]}
          />
        }
      >
        {work && ready && <p className={bench.said}>The photo of this poster is not on this phone any more. Pick it again.</p>}
        {photos.length > 0 && <PhotoTray photos={photos} adding={adding} forgetful={false} used={new Map()} action="Print photo" onPick={use} />}
      </EmptyBench>
    );
  }

  const { crop, wide, size, quantity } = work;
  const paper = paperOf(size, wide);
  const picture = pictureOf(work, photos)!;
  const sharp = sharpness(placePhoto(photo, paper, crop));
  const soft = sharp.level === 'soft' && !accepted;
  const softIn = softSizes(photo, crop, wide);
  const smaller = POSTER_SIZES.slice(POSTER_SIZES.indexOf(size) + 1).find((option) => !softIn.includes(option));

  /** `accepted` was for the old look. */
  const change = (next: Partial<PosterWork>) => {
    setAccepted(false);
    setSaid('');
    setWork({ ...work, ...next });
  };
  const changeCrop = (next: Crop) => change({ crop: next });

  /** Cuts the poster and does something with it. A tap while it works does nothing. */
  async function withCut(then: (design: string) => void) {
    if (busy) return;
    if (soft) return setSaid('Read the note about the sharpness first.');
    setBusy(true);
    try {
      then(await makeCut(photo!, crop, wide));
    } catch {
      setSaid('This phone could not cut the poster. Close other apps and try again.');
    }
    setBusy(false);
  }

  const putInBag = () =>
    withCut((design) => {
      if (editing) replace(editing, { kind: 'poster', design, size, quantity });
      else addPoster(design, size, quantity);
      navigate('/cart');
    });

  const hang = () =>
    withCut((design) => {
      const start = startingWall(EMPTY_WALL);
      const [look] = tidyWalls([{ design, size }], start.gap, start.space);
      // One poster always has room on an empty wall
      navigate(wallLink(EMPTY_WALL, { ...start, designs: [design], free: look!.prints, space: look!.space }));
    });

  const { look, x, y } = ROOM.single;
  return (
    <PhotoBench
      heading={heading}
      lead={lead}
      adding={adding}
      light={photo.small}
      stage={
        <>
          {inRoom ? (
            <RoomScene
              room={ROOM}
              look={look}
              className={bench.room}
              prints={[{ slug: 'own', image: '', picture, alt: `Your photo as an ${POSTER_LABEL[size]} poster above a desk`, paper, x: x - ROOM.wall.x - paper.width / 2, y: y - ROOM.wall.y - paper.height / 2 }]}
            />
          ) : (
            <div className={bench.paper} style={{ ...paperStyle(paper), '--most-h': '76cqh', '--top': '46%' } as CSSProperties}>
              <PosterPrint picture={picture} paper={paper} />
              <CropHandle photo={photo} frame={paper} crop={crop} onCrop={changeCrop} name="Your photo" />
            </div>
          )}
          <div className={bench.views} role="group" aria-label="How to look at it">
            <button type="button" aria-pressed={!inRoom} onClick={() => setInRoom(false)}>Close up</button>
            <button type="button" aria-pressed={inRoom} onClick={() => setInRoom(true)}>On a wall</button>
          </div>
        </>
      }
    >
      <fieldset className={bench.choices} data-even="">
        <legend>Size</legend>
        {POSTER_SIZES.map((option) => (
          <label key={option}>
            <input type="radio" name="size" checked={option === size} onChange={() => change({ size: option })} />
            {POSTER_LABEL[option]} <span>{formatRupees(rules.poster[option])}</span>
          </label>
        ))}
      </fieldset>
      <div className={bench.between}>
        <fieldset className={bench.choices}>
          <legend className="visually-hidden">Paper</legend>
          {([[false, 'Upright'], [true, 'On its side']] as const).map(([value, name]) => (
            <label key={name}>
              <input type="radio" name="paper" checked={value === wide} onChange={() => change({ wide: value })} />
              {name}
            </label>
          ))}
        </fieldset>
        <fieldset className={bench.choices}>
          <legend className="visually-hidden">How the photo lies on the paper</legend>
          {([['fill', 'Fill the paper'], ['fit', 'Whole photo']] as const).map(([value, name]) => (
            <label key={value}>
              <input type="radio" name="fit" checked={value === crop.fit} onChange={() => changeCrop({ ...crop, fit: value })} />
              {name}
            </label>
          ))}
        </fieldset>
      </div>
      {crop.fit === 'fill' && <ZoomSlider photo={photo} frame={paper} crop={crop} onCrop={changeCrop} />}
      {soft && (
        <SoftNote
          ppi={sharp.ppi}
          smaller={smaller ? { name: POSTER_LABEL[smaller], choose: () => change({ size: smaller }) } : null}
          onAccept={() => {
            setAccepted(true);
            setSaid('');
          }}
        />
      )}
      <PhotoTray photos={photos} adding={adding} forgetful={forgetful} used={countUse([work.photo])} action="Print photo" onPick={use} />
      <div className={bench.between}>
        <span className={bench.fieldName}>
          {formatSizeCm(paper)}, how many?
        </span>
        <Stepper label="How many posters" value={quantity} onChange={(next) => setWork({ ...work, quantity: next })} />
      </div>
      {size === 'a6' && <p className={bench.hint}>A6 posters start at {rules.minimumPieces.a6} pieces. Mix them with any of ours.</p>}
      {!wide && !editing && (
        <button type="button" className={bench.action} style={{ justifySelf: 'start' }} onClick={hang}>
          Build a wall around it
        </button>
      )}
      <p role="status" className={bench.said}>{said}</p>
      <WallBuyRow className={bench.buy} price={rules.poster[size] * quantity}>
        <button type="button" className="button" onClick={putInBag}>
          {busy ? 'Cutting your poster…' : editing ? 'Save changes' : 'Add to bag'}
        </button>
      </WallBuyRow>
    </PhotoBench>
  );
}
