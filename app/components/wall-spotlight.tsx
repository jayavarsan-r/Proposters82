import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatRupees } from '~/domain/money';
import { pricedSingly, quoteBag, type ShopRules } from '~/domain/pricing';
import { countSheets, type SetPicture, type ShopSet } from '~/domain/sets';
import { formatSizeCm } from '~/domain/units';
import { onCalmChange, prefersCalm } from '~/lib/calm';
import { PauseIcon, PlayIcon } from './icons';
import { EarnedWith } from './offers';
import styles from './wall-spotlight.module.css';

/** A wall collection in the spotlight, with its picture on a wall. */
export type SpotlightWall = Pick<ShopSet, 'slug' | 'kind' | 'title' | 'sheets' | 'width' | 'height' | 'price'> & { picture: SetPicture };

const SIZES = '(min-width: 1000px) 66vw, 100vw';
const sourceSet = ({ small, medium, large }: SetPicture) => `${small} 400w, ${medium} 800w, ${large} 1600w`;
/** "Virat - The Run Machine Wall" is "Virat" on its button. */
const shortName = (title: string) => title.split(' - ')[0]!;

/** Loaded before it is shown, so the room is never empty. A picture that fails is no reason to stop. */
async function load(picture: SetPicture) {
  const image = new Image();
  image.sizes = SIZES;
  image.srcset = sourceSet(picture);
  await image.decode().catch(() => undefined);
}

interface WallSpotlightProps {
  /** The first one is there at once. */
  walls: readonly SpotlightWall[];
  rules: ShopRules;
  /** How many collections there are in all. */
  count: number;
  /** The title, with the id `spotlight-title`, and a line under it. */
  children: ReactNode;
}

/**
 * The first thing on the home page: a wall collection in a real room, with its price and what comes free with it. The
 * next one comes by itself, until someone picks one or presses stop.
 */
export function WallSpotlight({ walls, rules, count, children }: WallSpotlightProps) {
  const [[at, before], setAt] = useState<readonly [number, number | null]>([0, null]);
  const calm = useSyncExternalStore(onCalmChange, prefersCalm, () => false);
  // Null until the visitor uses the button. Then their choice counts.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [inView, setInView] = useState(true);
  const playing = (wanted ?? !calm) && walls.length > 1;
  const section = useRef<HTMLElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  /** The one that was asked for last. A slower one that comes after it is left out. */
  const asked = useRef(0);
  const wall = walls[at]!;
  const singly = pricedSingly(wall, rules);

  useEffect(() => {
    const watcher = new IntersectionObserver(([entry]) => setInView(entry!.isIntersecting));
    watcher.observe(section.current!);
    return () => watcher.disconnect();
  }, []);

  // Its name stays in view. Only the row of names moves, never the page
  useEffect(() => {
    const row = pills.current!;
    const pill = row.children[at] as HTMLElement;
    row.scrollTo({ left: pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2, behavior: prefersCalm() ? 'auto' : 'smooth' });
  }, [at]);

  async function show(index: number) {
    asked.current = index;
    await load(walls[index]!.picture);
    if (asked.current === index) setAt(([now]) => (now === index ? [now, null] : [index, now]));
  }

  return (
    <section ref={section} className={`panel ${styles.spotlight}`} aria-labelledby="spotlight-title">
      <div className={styles.words}>{children}</div>

      <div className={styles.stage}>
        <Link to={`/sets/${wall.slug}`} prefetch="intent" className={styles.picture} tabIndex={-1} aria-hidden="true">
          {[before, at].flatMap((index) => (index === null ? [] : [walls[index]!])).map(({ slug, picture }) => (
            <img key={slug} src={picture.medium} srcSet={sourceSet(picture)} sizes={SIZES} alt="" width="1600" height="1200" fetchPriority="high" />
          ))}
        </Link>
        <div className={styles.controls}>
          <div ref={pills} role="group" aria-label="Show one wall" className={styles.names}>
            {walls.map(({ slug, title }, index) => (
              <button
                key={slug}
                type="button"
                aria-pressed={index === at}
                data-playing={(playing && inView) || undefined}
                onClick={() => { setWanted(false); void show(index); }}
                // The bar in the open button fills up, and when it is full the next wall comes
                onAnimationEnd={() => void show((at + 1) % walls.length)}
              >
                {shortName(title)}
              </button>
            ))}
          </div>
          {walls.length > 1 && (
            <button type="button" className={styles.pause} aria-label={playing ? 'Stop changing the walls' : 'Change the walls by themselves'} onClick={() => setWanted(!playing)}>
              {playing ? <PauseIcon /> : <PlayIcon />}
            </button>
          )}
        </div>
      </div>

      <div className={styles.about}>
        <div aria-live={playing ? 'off' : 'polite'} className={styles.wall}>
          <h2>{wall.title}</h2>
          <p className={styles.price}>
            {singly !== null && <><span className="visually-hidden">Instead of </span><s>{formatRupees(singly)}</s> </>}
            <strong>{formatRupees(wall.price)}</strong>
            {singly !== null && <span className={styles.saving}>Save {formatRupees(singly - wall.price)}</span>}
          </p>
          <p className={styles.facts}>{countSheets(wall)} posters, {formatSizeCm(wall)} on the wall</p>
          <EarnedWith quote={quoteBag([{ kind: 'set', set: wall, quantity: 1 }], 'delivery', rules)} rules={rules} />
        </div>
        <div className={styles.actions}>
          <Link to={`/sets/${wall.slug}`} prefetch="intent" className="button">See this wall</Link>
          <Link to="/sets" className="button button-quiet">All {count} collections</Link>
        </div>
      </div>
    </section>
  );
}
