import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useBag } from '~/lib/bag';
import type { Photo } from '~/lib/photo-box';
import { LONGEST_REQUEST, REQUEST_FORMATS, REQUEST_STYLES, type RequestItem } from '~/lib/photo-items';
import { SAMPLE_PHOTOS } from '~/lib/photos';
import { useAddPhotos } from '~/lib/use-add-photos';
import bench from './photo-bench.module.css';
import styles from './design-request.module.css';
import { PhotoBench } from './photo-bench';
import { countUse, PhotoTray } from './photo-tray';
import { WallBuyRow } from './wall-buy-row';

interface DesignRequestProps {
  heading: string;
  photos: readonly Photo[];
  forgetful: boolean;
  ready: boolean;
  initial: RequestItem | undefined;
  editing: string | undefined;
}

type Fields = Omit<RequestItem, 'id' | 'kind'>;
const NEW: Fields = { format: 'A3 poster', style: 'You decide', text: '', colours: '', notes: '', photos: [] };

/** The note the shop gets, filled in while the customer types. */
function Note({ fields, photos }: { fields: Fields; photos: readonly Photo[] }) {
  const { format, style, text, colours } = fields;
  return (
    <div className={styles.sheet} data-shape={format} aria-hidden="true">
      <div className={styles.pictures}>
        {photos.slice(0, 4).map(({ id, image }) => <img key={id} src={image} alt="" />)}
        {photos.length === 0 && <span>Your photos</span>}
      </div>
      <p className={styles.words}>{text || 'Your words'}</p>
      <p className={styles.small}>{[format, style === 'You decide' ? '' : style, colours].filter(Boolean).join(' · ')}</p>
    </div>
  );
}

/** For something the shop draws first. It has no price until the shop has seen it. */
export function DesignRequest({ heading, photos, forgetful, ready, initial, editing }: DesignRequestProps) {
  const navigate = useNavigate();
  const { add, replace } = useBag();
  const [fields, setFields] = useState<Fields>(initial ?? NEW);
  const [said, setSaid] = useState('');
  const change = (part: Partial<Fields>) => {
    setSaid('');
    setFields((old) => ({ ...old, ...part }));
  };
  const adding = useAddPhotos((added) => setFields((old) => ({ ...old, photos: [...old.photos, ...added.map(({ id }) => id)] })));
  const chosen = fields.photos.flatMap((id) => photos.find((photo) => photo.id === id) ?? []);

  function send(event: FormEvent) {
    event.preventDefault();
    const { format, style } = fields;
    const [text, colours, notes] = [fields.text.trim(), fields.colours.trim(), fields.notes.trim()];
    if (!text && !notes && chosen.length === 0) return setSaid('Tell us a little more first: a photo, a few words or a note.');
    const item = { kind: 'request' as const, format, style, text, colours, notes, photos: chosen.map(({ id }) => id) };
    if (editing) replace(editing, item);
    else add(item);
    navigate('/cart');
  }

  const choice = <Name extends 'format' | 'style'>(name: Name, legend: string, options: readonly Fields[Name][]) => (
    <fieldset className={bench.choices}>
      <legend>{legend}</legend>
      {options.map((option) => (
        <label key={option}>
          <input type="radio" name={name} checked={fields[name] === option} onChange={() => change({ [name]: option } as Partial<Fields>)} />
          {option}
        </label>
      ))}
    </fieldset>
  );

  return (
    <PhotoBench
      heading={heading}
      lead="Tell us what you want. We draw it, and you get a price first."
      adding={adding}
      light={chosen[0]?.small ?? SAMPLE_PHOTOS[3]!.small}
      stage={<Note fields={fields} photos={chosen} />}
    >
      <form id="request" className={styles.form} onSubmit={send}>
        {choice('format', 'What should it become?', REQUEST_FORMATS)}
        <div className={bench.field}>
          <label htmlFor="text">Words on it</label>
          <input id="text" value={fields.text} maxLength={LONGEST_REQUEST.text} placeholder="A name, a date, a line" autoComplete="off" onChange={(event) => change({ text: event.target.value })} />
        </div>
        <PhotoTray
          photos={photos}
          adding={adding}
          forgetful={forgetful}
          used={countUse(fields.photos)}
          action="Use photo"
          onPick={({ id }) => change({ photos: fields.photos.includes(id) ? fields.photos.filter((one) => one !== id) : [...fields.photos, id] })}
        />
        {choice('style', 'Style', REQUEST_STYLES)}
        <div className={bench.field}>
          <label htmlFor="colours">Colours</label>
          <input id="colours" value={fields.colours} maxLength={LONGEST_REQUEST.colours} placeholder="Black and gold" autoComplete="off" onChange={(event) => change({ colours: event.target.value })} />
        </div>
        <div className={bench.field}>
          <label htmlFor="notes">Anything else</label>
          <textarea id="notes" value={fields.notes} maxLength={LONGEST_REQUEST.notes} placeholder="Who is it for, and by when?" onChange={(event) => change({ notes: event.target.value })} />
        </div>
        <p role="status" className={bench.said}>{said}</p>
        <p className={bench.hint}>We answer on WhatsApp with a price. Nothing is printed before you say yes to it.</p>
      </form>
      <WallBuyRow className={bench.buy} price="Quote needed">
        <button type="submit" form="request" className="button" disabled={!ready}>
          {editing ? 'Save changes' : 'Add to bag'}
        </button>
      </WallBuyRow>
    </PhotoBench>
  );
}
