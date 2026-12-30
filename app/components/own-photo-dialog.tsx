import { useEffect, useRef, useState } from 'react';
import { placePhoto, sharpness, type Crop } from '~/domain/crop';
import { POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { cutOf, paperOf, pictureOf, startCrop } from '~/lib/own-photos';
import { makeCut, usePhotoBox, type Photo } from '~/lib/photo-box';
import { useAddPhotos } from '~/lib/use-add-photos';
import bench from './photo-bench.module.css';
import styles from './own-photo-dialog.module.css';
import { CropHandle, ZoomSlider } from './crop-handle';
import { CloseIcon } from './icons';
import { paperStyle, SoftNote } from './photo-bench';
import { PosterPrint } from './photo-print';
import { countUse, PhotoTray } from './photo-tray';

interface OwnPhotoDialogProps {
  size: PosterSize;
  /** The print it replaces. When that is an own photo too, its crop is where this starts. */
  design: string | undefined;
  /** With the new design, or null when the customer changed their mind. The old print stays until then. */
  onDone: (design: string | null) => void;
}

/** "Use my photo" on a wall. Walls hold upright paper, so this crop is upright. */
export default function OwnPhotoDialog({ size, design, onDone }: OwnPhotoDialogProps) {
  const box = usePhotoBox();
  const dialog = useRef<HTMLDialogElement>(null);
  const old = box.cuts.find(({ id }) => id === cutOf(design ?? ''));
  const [picked, setPicked] = useState<{ photo: string; crop: Crop } | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const work = picked ?? (old ? { photo: old.photo, crop: old.crop } : null);
  const photo = box.photos.find(({ id }) => id === work?.photo);
  const paper = paperOf(size, false);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  function use(next: Photo) {
    setAccepted(false);
    setSaid('');
    setPicked({ photo: next.id, crop: startCrop(next).crop });
  }
  const adding = useAddPhotos((added) => use(added[0]!));
  const changeCrop = (crop: Crop) => {
    setAccepted(false);
    setPicked({ photo: work!.photo, crop });
  };
  const sharp = work && photo ? sharpness(placePhoto(photo, paper, work.crop)) : null;
  const soft = sharp?.level === 'soft' && !accepted;

  async function hang() {
    if (!work || !photo || busy) return;
    if (soft) return setSaid('Read the note about the sharpness first.');
    setBusy(true);
    try {
      onDone(await makeCut(photo, work.crop, false));
    } catch {
      setBusy(false);
      setSaid('This phone could not cut the photo. Close other apps and try again.');
    }
  }

  return (
    <dialog ref={dialog} className={styles.dialog} aria-labelledby="own-title" onClose={() => onDone(null)}>
      <div className={styles.top}>
        <div>
          <h2 id="own-title">Use my photo</h2>
          <p>
            {POSTER_LABEL[size]}, {formatSizeCm(paper)}
          </p>
        </div>
        <button type="button" className={styles.close} aria-label="Close" onClick={() => dialog.current?.close()}>
          <CloseIcon />
        </button>
      </div>
      {work && photo && (
        <>
          <div className={styles.stage}>
            <img className={bench.light} src={photo.small} alt="" />
            <div className={bench.paper} style={paperStyle(paper)}>
              <PosterPrint picture={pictureOf(work, box.photos)} paper={paper} />
              <CropHandle photo={photo} frame={paper} crop={work.crop} onCrop={changeCrop} name="Your photo" />
            </div>
          </div>
          <fieldset className={bench.choices}>
            <legend className="visually-hidden">How the photo lies on the paper</legend>
            {([['fill', 'Fill the paper'], ['fit', 'Whole photo']] as const).map(([value, name]) => (
              <label key={value}>
                <input type="radio" name="own-fit" checked={value === work.crop.fit} onChange={() => changeCrop({ ...work.crop, fit: value })} />
                {name}
              </label>
            ))}
          </fieldset>
          {work.crop.fit === 'fill' && <ZoomSlider photo={photo} frame={paper} crop={work.crop} onCrop={changeCrop} />}
        </>
      )}
      {sharp && soft && <SoftNote ppi={sharp.ppi} onAccept={() => setAccepted(true)} />}
      <PhotoTray photos={box.photos} adding={adding} forgetful={box.status === 'forgetful'} used={countUse([work?.photo])} action="Hang photo" onPick={use} />
      {!photo && <p className={bench.hint}>JPEG, PNG or WebP, up to 10 MB each. They stay on this phone until you order.</p>}
      <p role="status" className={bench.said}>{said}</p>
      <button type="button" className={`button ${styles.done}`} disabled={!photo} onClick={() => void hang()}>
        {busy ? 'Cutting your photo…' : 'Hang it on the wall'}
      </button>
    </dialog>
  );
}
