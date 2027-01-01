import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { FILL, placePhoto, sharpness, type PhotoSize, type Sharpness } from '~/domain/crop';
import { checkPhotoFile, describePhotoProblem, HEAD_BYTES } from '~/domain/photo-file';
import { FINISHED, type PosterSize } from '~/domain/sizes';
import { formatSizeCm } from '~/domain/units';
import { copySize, openImage } from '~/lib/draw-photo';
import { paperOf } from '~/lib/own-photos';
import { addPhotos } from '~/lib/photo-box';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { PhotoIcon } from './icons';
import { PhotoArea } from './photo-print';
import styles from './photo-check.module.css';

type PrintSize = PosterSize | 'card';
const PRINTS: readonly { size: PrintSize; name: string }[] = [
  { size: 'a3', name: 'A3' },
  { size: 'a4', name: 'A4' },
  { size: 'a6', name: 'A6' },
  { size: 'card', name: 'Polaroid-style' },
];
const WORDS: Record<Sharpness['level'], { name: string; about: string }> = {
  sharp: { name: 'Sharp', about: 'Sharp, also from close up.' },
  fine: { name: 'Good', about: 'Good from a normal distance. From close up it is a little soft.' },
  soft: { name: 'Too soft', about: 'It will look soft or blocky. Choose a smaller print, or find the original photo.' },
};

interface Checked extends PhotoSize {
  image: string;
  file: File;
  /** Over the limit of an order, so it can only be looked at. */
  tooBig: boolean;
}

const frameOf = (size: PrintSize, wide: boolean) => (size === 'card' ? FINISHED.cardPhoto : paperOf(size, wide));
const EXAMPLE = samplePicture(SAMPLE_PHOTOS[3]!.image);

/** Says for every size how sharp a photo gets on paper. The photo is opened in the browser and goes nowhere. */
export function PhotoCheck() {
  const [photo, setPhoto] = useState<Checked | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [size, setSize] = useState<PrintSize>('a3');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => () => {
    if (photo) URL.revokeObjectURL(photo.image);
  }, [photo]);

  async function look(file: File | undefined) {
    if (!file) return;
    setProblem(null);
    const wrong = checkPhotoFile(new Uint8Array(await file.slice(0, HEAD_BYTES).arrayBuffer()), file.size);
    if (wrong && wrong !== 'tooBig') {
      setProblem(describePhotoProblem(wrong, file.name));
      return;
    }
    const image = URL.createObjectURL(file);
    try {
      const { naturalWidth: width, naturalHeight: height } = await openImage(image);
      setPhoto({ image, width, height, file, tooBig: wrong === 'tooBig' });
    } catch {
      URL.revokeObjectURL(image);
      setProblem(describePhotoProblem('broken', file.name));
    }
  }

  async function order(file: File) {
    setBusy(true);
    const { problems } = await addPhotos([file]);
    setBusy(false);
    if (problems.length > 0) setProblem(problems.join(' '));
    else navigate(size === 'card' ? '/customize/prints' : '/customize/poster');
  }

  const picture = photo ? { ...photo, crop: FILL } : EXAMPLE;
  const wide = picture.width > picture.height;
  // We print from a copy, which is never larger than a print can use
  const copy = copySize(picture);
  const results = PRINTS.map((print) => ({ ...print, ...sharpness(placePhoto(copy, frameOf(print.size, wide), FILL)) }));
  const chosen = results.find((result) => result.size === size)!;
  const frame = frameOf(size, wide);

  return (
    <div className={styles.check}>
      <div className={styles.picture}>
        <svg viewBox={`0 0 ${frame.width} ${frame.height}`} style={{ aspectRatio: `${frame.width} / ${frame.height}` }} aria-hidden="true">
          <PhotoArea picture={picture} frame={frame} />
        </svg>
        <p>{photo ? `Your photo: ${photo.width} × ${photo.height} pixels` : `An example: ${EXAMPLE.width} × ${EXAMPLE.height} pixels, like many photos from WhatsApp`}</p>
      </div>
      <div className={styles.answer}>
        <label className="button">
          <PhotoIcon /> {photo ? 'Check another photo' : 'Check your photo'}
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="visually-hidden"
            onChange={(event) => {
              void look(event.target.files?.[0]);
              // So the same photo can be picked again
              event.target.value = '';
            }}
          />
        </label>
        <p className={styles.private}>It stays on this device. Nothing is uploaded.</p>
        {problem && <p role="alert" className={styles.problem}>{problem}</p>}
        <fieldset className={styles.sizes}>
          <legend className="visually-hidden">Print size</legend>
          {results.map((result) => (
            <label key={result.size}>
              <input type="radio" name="check-size" checked={result.size === size} onChange={() => setSize(result.size)} />
              <strong>{result.name}</strong>
              <span>{formatSizeCm(result.size === 'card' ? FINISHED.card : frameOf(result.size, wide))}</span>
              <b data-level={result.level}>{WORDS[result.level].name}</b>
            </label>
          ))}
        </fieldset>
        <p role="status" className={styles.words}>
          <strong>{chosen.name}: {chosen.ppi} dots per inch.</strong> {WORDS[chosen.level].about}
        </p>
        {photo?.tooBig && <p className={styles.private}>This file is over 10 MB. Save a copy under 10 MB before you order it.</p>}
        {photo && !photo.tooBig && chosen.level !== 'soft' && (
          <button type="button" className="button button-quiet" disabled={busy} onClick={() => void order(photo.file)}>
            {busy ? 'Getting it ready…' : 'Print this photo'}
          </button>
        )}
      </div>
    </div>
  );
}
