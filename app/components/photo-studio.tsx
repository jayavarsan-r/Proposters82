import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import type { ShopRules } from '~/domain/pricing';
import { FINISHED } from '~/domain/sizes';
import { formatSizeCm, mm, type Size } from '~/domain/units';
import { PHONE, SAMPLE_PHOTOS, samplePicture, type SamplePhoto } from '~/lib/photos';
import { WALL_ROOMS } from '~/lib/rooms';
import { CheckIcon } from './icons';
import { CardPrint, StripPrint } from './photo-print';
import { RoomScene, type RoomPrint } from './room-scene';
import styles from './photo-studio.module.css';

type Kind = 'card' | 'strip' | 'poster';
const KINDS: readonly Kind[] = ['card', 'strip', 'poster'];
/** Prints on the table. The newest is the first. */
const CARDS = 5;
const CAPTIONS = ['Batch of 2026', 'Weekend', 'Us'];
/** It shows this many photos by itself, then stops. */
const PLAY_STEPS = 9;
const PHOTOS_EACH = 3;

/** The size of a thing on the table, in millimetres. CSS draws them all at one scale. */
const paper = ({ width, height }: Size) => ({ '--w': width / 100, '--h': height / 100 }) as CSSProperties;

interface Open {
  now: number;
  /** Its light stays until that of the new one is there. */
  before: number;
}
const turnTo = (next: number) => ({ now }: Open): Open => ({ now: next, before: now });

/** Six posters on the wall of a living room: two A3 between four A4, 40 mm apart. */
const LIVING = WALL_ROOMS[0];
const POSTERS = [
  { paper: FINISHED.a4, x: mm(333), y: mm(560) },
  { paper: FINISHED.a4, x: mm(333), y: mm(897) },
  { paper: FINISHED.a3, x: mm(583), y: mm(667) },
  { paper: FINISHED.a3, x: mm(920), y: mm(667) },
  { paper: FINISHED.a4, x: mm(1257), y: mm(560) },
  { paper: FINISHED.a4, x: mm(1257), y: mm(897) },
];
/** The place of the open photo. */
const FIRST = 2;
const LOOK = { x: mm(1729), y: mm(1310), zoom: 1.6 };

/** `count` photos from the chosen one on, round and round. */
const from = (start: number, count: number): SamplePhoto[] =>
  Array.from({ length: count }, (_, step) => SAMPLE_PHOTOS[(start + step) % SAMPLE_PHOTOS.length]!);

/**
 * A phone full of photos, and what they become on paper: small prints beside it at true size, posters on
 * the wall of a room. It shows how it works by itself until someone touches it.
 */
export function PhotoStudio({ rules }: { rules: ShopRules }) {
  const [kind, setKind] = useState<Kind>('card');
  const [{ now: chosen, before }, setOpen] = useState<Open>({ now: 0, before: 0 });
  const [touched, setTouched] = useState(false);
  const section = useRef<HTMLElement>(null);
  const { minimumPieces: least } = rules;
  // Each print keeps its name, so on another photo they all change places
  const posters = from(chosen + SAMPLE_PHOTOS.length - FIRST, POSTERS.length).map(
    ({ about, image }, index): RoomPrint => ({ slug: about, image, alt: '', ...POSTERS[index]! }),
  );

  useEffect(() => {
    if (touched || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    let step = 0;
    const next = () => {
      step += 1;
      if (step >= PLAY_STEPS) clearInterval(timer);
      setOpen(turnTo(step % SAMPLE_PHOTOS.length));
      setKind(KINDS[Math.floor(step / PHOTOS_EACH) % KINDS.length]!);
    };
    const watcher = new IntersectionObserver(
      ([entry]) => {
        clearInterval(timer);
        if (entry!.isIntersecting && step < PLAY_STEPS) timer = setInterval(next, 2200);
      },
      { threshold: 0.4 },
    );
    watcher.observe(section.current!);
    return () => {
      clearInterval(timer);
      watcher.disconnect();
    };
  }, [touched]);

  const choices: { kind: Kind; name: string; about: string; price: string; page: string }[] = [
    { kind: 'card', name: 'Polaroid-style', about: `${formatSizeCm(FINISHED.card)}, ${least.card} or more`, price: formatRupees(rules.card), page: 'prints' },
    { kind: 'strip', name: 'Photo strip', about: `4 photos, ${formatSizeCm(FINISHED.stripWide)}, ${least.strip} or more`, price: formatRupees(rules.strip), page: 'strip' },
    { kind: 'poster', name: 'Poster', about: 'A6, A4 or A3', price: `from ${formatRupees(rules.poster.a6)}`, page: 'poster' },
  ];

  const open = choices.find((choice) => choice.kind === kind)!;

  return (
    <section ref={section} className={`panel ${styles.studio}`} data-tone="accent" aria-labelledby="photos-title">
      <div className={styles.words}>
        <h2 id="photos-title">Get your photos off your phone</h2>
        <p>Pick a print, then tap a photo to see it on paper.</p>
        <fieldset className={styles.kinds}>
          <legend className="visually-hidden">Kind of print</legend>
          {choices.map((choice) => (
            <label key={choice.kind}>
              <input
                type="radio"
                name="photo-print"
                checked={choice.kind === kind}
                onChange={() => {
                  setTouched(true);
                  setKind(choice.kind);
                }}
              />
              <strong>{choice.name}</strong>
              <span className={styles.price}>{choice.price}</span>
              <span className={styles.about}>{choice.about}</span>
            </label>
          ))}
        </fieldset>
        <p className={styles.aboutChosen}>{open.about}</p>
        <Link to={`/customize/${open.page}`} className="button">
          Print your photos
        </Link>
      </div>

      <div className={styles.stage} data-kind={kind}>
        {/* The light in the room comes from the open photo */}
        {[...new Set([before, chosen])].map((index) => (
          <img key={index} className={styles.light} src={SAMPLE_PHOTOS[index]!.small} alt="" />
        ))}
        {kind === 'poster' && <RoomScene room={LIVING} look={LOOK} prints={posters} className={styles.onWall} />}
        <div className={styles.table}>
          <div aria-hidden="true">
            {kind === 'card' &&
              from(chosen - CARDS + 1 + SAMPLE_PHOTOS.length, CARDS).map(({ image, about }, index) => (
                <div key={about} className={styles.print} data-place={`card-${CARDS - 1 - index}`} style={paper(FINISHED.card)}>
                  <CardPrint picture={samplePicture(image)} />
                </div>
              ))}
            {kind === 'strip' &&
              CAPTIONS.map((caption, index) => (
                <div key={caption} className={styles.print} data-place={`strip-${index}`} style={paper(FINISHED.stripWide)}>
                  <StripPrint pictures={from(chosen + index * 2, 4).map(({ small }) => samplePicture(small))} caption={caption} borders={rules.stripBorders} />
                </div>
              ))}
          </div>

          <div className={styles.phone} style={paper(PHONE)}>
            <div role="group" aria-label="Photos to print">
              {SAMPLE_PHOTOS.map(({ about, small }, index) => (
                <button
                  key={about}
                  type="button"
                  aria-label={about}
                  aria-pressed={index === chosen}
                  onClick={() => {
                    setTouched(true);
                    setOpen(turnTo(index));
                  }}
                >
                  <img src={small} alt="" loading="lazy" />
                  {index === chosen && <CheckIcon />}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className={styles.note}>
          {kind === 'poster' ? 'A4 and A3 posters, to scale' : `${kind === 'strip' ? 'Photo strips' : 'Polaroid-style prints'}, true size next to a phone`}
        </p>
      </div>
    </section>
  );
}
