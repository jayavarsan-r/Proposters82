import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { NextIcon, PauseIcon, PlayIcon } from './icons';
import styles from './hero-wall.module.css';

export interface HeroTheme {
  /** Of the collection it shows */
  slug: string;
  name: string;
  count: number;
  /** Exactly HERO_POSTERS of them. */
  posters: readonly { slug: string; image: string }[];
}

/** Posters go twice round the room, so the same one is never in view twice. */
export const HERO_POSTERS = 10;
const CARDS = HERO_POSTERS * 2;
const STEP = 360 / CARDS;
/** Degrees from the middle. Beyond this a poster would hang beside or behind the visitor. */
const IN_VIEW = 74;
const DEGREES_A_SECOND = 9;
/** After this turn every poster of the theme has gone by, and the next theme comes. */
const FULL_TURN = HERO_POSTERS * STEP;

/** Where a poster hangs in the round room, from -180 to 180. 0 is straight ahead. */
const angleOf = (card: number, turn: number) => ((((card * STEP + turn + 180) % 360) + 360) % 360) - 180;

const place = (angle: number): CSSProperties =>
  ({ '--angle': `${angle.toFixed(3)}deg`, visibility: Math.abs(angle) > IN_VIEW ? 'hidden' : undefined }) as CSSProperties;

const CALM = '(prefers-reduced-motion: reduce)';
const prefersCalm = () => window.matchMedia(CALM).matches;
function onMotionChange(tell: () => void) {
  const query = window.matchMedia(CALM);
  query.addEventListener('change', tell);
  return () => query.removeEventListener('change', tell);
}

interface HeroWallProps {
  themes: readonly HeroTheme[];
  children: ReactNode;
}

/**
 * The first thing people see: a dark round room full of posters, lit by the posters themselves. It turns
 * slowly. When all posters of a theme have gone by, the next theme comes, round and round. Drag to look
 * around, pick a theme, or stop it with the button.
 */
export function HeroWall({ themes, children }: HeroWallProps) {
  const [at, setAt] = useState(0);
  const calm = useSyncExternalStore(onMotionChange, prefersCalm, () => false);
  // Null until the visitor uses the button. Then their choice counts.
  const [wanted, setWanted] = useState<boolean | null>(null);
  const playing = wanted ?? !calm;
  const room = useRef<HTMLDivElement>(null);
  const pills = useRef<HTMLDivElement>(null);
  const turn = useRef(0);
  const speed = useRef(0);
  const grip = useRef<{ x: number; time: number; moved: boolean } | null>(null);
  const seen = useRef(true);
  /** How far the room has turned by itself since this theme came. Dragging does not count. */
  const turned = useRef(0);
  const theme = themes[at]!;

  function show(index: number) {
    turned.current = 0;
    setAt(index);
  }

  // Turns the room without React, 60 times a second, and only while someone can see it
  useEffect(() => {
    const element = room.current!;
    const pill = pills.current!.children[at] as HTMLElement;
    const next = (at + 1) % themes.length;
    let nextPictures: 'waiting' | 'loading' | 'ready' = 'waiting';
    // Loaded before they are needed, so the wall is never empty
    const loadNext = async () => {
      nextPictures = 'loading';
      await Promise.allSettled(
        themes[next]!.posters.map(({ image }) => {
          const picture = new Image();
          picture.src = image;
          return picture.decode();
        }),
      );
      nextPictures = 'ready';
    };
    const watcher = new IntersectionObserver(([entry]) => (seen.current = entry!.isIntersecting));
    watcher.observe(element);
    let frame = 0;
    let before = performance.now();
    const draw = (now: number) => {
      const seconds = Math.min(0.05, (now - before) / 1000);
      before = now;
      frame = requestAnimationFrame(draw);
      if (!seen.current) return;
      if (!grip.current) {
        speed.current *= Math.exp(-3 * seconds);
        const step = playing ? DEGREES_A_SECOND * seconds : 0;
        turn.current += speed.current * seconds - step;
        turned.current += step;
        if (!playing && Math.abs(speed.current) < 0.05) return;
      }
      pill.style.setProperty('--turned', String(Math.min(1, turned.current / FULL_TURN)));
      if (nextPictures === 'waiting' && turned.current > FULL_TURN / 3) void loadNext();
      if (nextPictures === 'ready' && turned.current >= FULL_TURN) {
        nextPictures = 'waiting';
        turned.current = 0;
        setAt(next);
      }
      [...element.children].forEach((card, index) => {
        const { style } = card as HTMLElement;
        const angle = angleOf(index, turn.current);
        const visibility = Math.abs(angle) > IN_VIEW ? 'hidden' : 'visible';
        // Half of the posters are behind the visitor, and cost nothing
        if (visibility === 'hidden' && style.visibility === 'hidden') return;
        style.visibility = visibility;
        style.setProperty('--angle', `${angle}deg`);
      });
    };
    frame = requestAnimationFrame(draw);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [at, playing, themes]);

  // The name of the open theme stays in view. Only the row of names moves, never the page
  useEffect(() => {
    const row = pills.current!;
    const pill = row.children[at] as HTMLElement;
    row.scrollTo({ left: pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2, behavior: prefersCalm() ? 'auto' : 'smooth' });
  }, [at]);

  /** A poster in the middle is `STEP` degrees wide, so it stays under the finger. */
  const degrees = (pixels: number) => (pixels / (room.current!.firstElementChild as HTMLElement).offsetWidth) * STEP * 0.93;

  function onPointerDown(event: PointerEvent) {
    if (event.button !== 0) return;
    grip.current = { x: event.clientX, time: event.timeStamp, moved: false };
    speed.current = 0;
  }

  function onPointerMove(event: PointerEvent) {
    const from = grip.current;
    if (!from) return;
    const dx = event.clientX - from.x;
    if (!from.moved && Math.abs(dx) < 6) return;
    if (!from.moved) event.currentTarget.setPointerCapture(event.pointerId);
    const moved = degrees(dx);
    turn.current += moved;
    speed.current = (moved / Math.max(8, event.timeStamp - from.time)) * 600;
    grip.current = { x: event.clientX, time: event.timeStamp, moved: true };
  }

  function onPointerUp() {
    // The click comes after this, and has to know that it was a drag
    const dragged = grip.current?.moved;
    grip.current = null;
    if (dragged) room.current!.dataset.dragged = '';
  }

  function onClick(event: MouseEvent) {
    if (room.current!.dataset.dragged === undefined) return;
    delete room.current!.dataset.dragged;
    event.preventDefault();
  }

  return (
    <section className={`panel ${styles.hero}`} aria-labelledby="hero-title">
      {/* The light in the room: this theme's posters, out of focus */}
      <div key={theme.slug} className={styles.light} aria-hidden="true">
        {[2, 0, 1].map((poster) => (
          <img key={poster} src={theme.posters[poster]!.image} alt="" />
        ))}
      </div>
      <div className={styles.words}>{children}</div>

      <div
        className={styles.stage}
        aria-hidden="true"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClickCapture={onClick}
      >
        <div ref={room} className={styles.room}>
          {Array.from({ length: CARDS }, (_, card) => {
            const { slug, image } = theme.posters[card % HERO_POSTERS]!;
            const angle = angleOf(card, 0);
            return (
              <Link key={card} to={`/product/${slug}`} tabIndex={-1} draggable={false} className={styles.poster} style={place(angle)}>
                <img
                  key={theme.slug}
                  src={image}
                  alt=""
                  width="400"
                  height="566"
                  draggable={false}
                  style={{ animationDelay: `${Math.round(Math.abs(angle) * 4)}ms` }}
                />
              </Link>
            );
          })}
        </div>
      </div>

      <div className={styles.controls}>
        <div ref={pills} role="group" aria-label="Show one collection" className={styles.themes}>
          {themes.map(({ slug, name }, index) => (
            <button key={slug} type="button" aria-pressed={index === at} onClick={() => show(index)}>
              {name}
            </button>
          ))}
        </div>
        <Link to={`/collections/${theme.slug}`} className={styles.all}>
          See all {theme.count} <span className="visually-hidden">{theme.name} posters</span>
          <NextIcon />
        </Link>
        <button type="button" className={styles.pause} aria-label={playing ? 'Stop the moving posters' : 'Move the posters'} onClick={() => setWanted(!playing)}>
          {playing ? <PauseIcon /> : <PlayIcon />}
        </button>
      </div>
    </section>
  );
}
