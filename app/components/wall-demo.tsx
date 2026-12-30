import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { boundsOf, type FreePrint } from '~/domain/arrange';
import type { Product } from '~/domain/catalogue';
import { formatRupees } from '~/domain/money';
import { priceWall, type ShopRules } from '~/domain/pricing';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { SPACES } from '~/domain/space';
import { nextLook, tidyWalls } from '~/domain/tidy';
import { formatSizeCm } from '~/domain/units';
import { countSizes, EMPTY_WALL, type Gap } from '~/domain/walls';
import { WALL_ROOMS, type Room } from '~/lib/rooms';
import { wallLink } from '~/lib/wall-link';
import { ShuffleIcon } from './icons';
import { RoomScene } from './room-scene';
import styles from './wall-demo.module.css';

const GAP: Gap = 2000;
const FEWEST = 1;
const START = 3;
/** The wall fills itself up to this many, until someone touches it. */
const PLAY_UNTIL = 7;

type Choice = Pick<FreePrint, 'design' | 'size'>;

const looksIn = ({ wall }: Room, prints: readonly Choice[]) =>
  tidyWalls(prints, GAP, { over: 'wall', width: wall.width, height: wall.height, fixed: true });

export interface DemoPoster {
  product: Pick<Product, 'slug' | 'title' | 'image' | 'imageSmall' | 'prices'>;
  size: PosterSize;
}

interface WallDemoProps {
  /** For the link to this part of the page. */
  id: string;
  /** At least START of them. The first ones hang at the start. */
  pool: readonly DemoPoster[];
  rules: ShopRules;
  /** A title with the id `${id}-title`, and what it is about. */
  children: ReactNode;
}

/**
 * A working wall in a real room. Tap a poster to hang it or to take it down, and the rest line up by
 * themselves, with the same rules as the studio.
 */
export function WallDemo({ id, pool, rules, children }: WallDemoProps) {
  const [room, setRoom] = useState<Room>(WALL_ROOMS[0]);
  const [hung, setHung] = useState(
    () => looksIn(WALL_ROOMS[0], pool.slice(0, START).map(({ product, size }) => ({ design: product.slug, size })))[0]!.prints,
  );
  const [touched, setTouched] = useState(false);
  const [full, setFull] = useState(false);
  const section = useRef<HTMLElement>(null);
  const sizes = hung.map(({ size }) => size);
  const productOf = (slug: string) => pool.find(({ product }) => product.slug === slug)!.product;

  // Shows what it does: hangs a few posters by itself as soon as it is in view
  useEffect(() => {
    if (touched || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let timer: ReturnType<typeof setInterval> | undefined;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        clearInterval(timer);
        if (!entry!.isIntersecting) return;
        timer = setInterval(
          () =>
            setHung((now) => {
              const next = now.length < PLAY_UNTIL ? pool[now.length] : undefined;
              if (!next) return now;
              return looksIn(WALL_ROOMS[0], [...now, { design: next.product.slug, size: next.size }])[0]?.prints ?? now;
            }),
          1300,
        );
      },
      { threshold: 0.45 },
    );
    watcher.observe(section.current!);
    return () => {
      clearInterval(timer);
      watcher.disconnect();
    };
  }, [touched, pool]);

  function hang(prints: readonly Choice[]) {
    setTouched(true);
    const [look] = looksIn(room, prints);
    setFull(!look);
    if (look) setHung(look.prints);
  }

  function tap({ product, size }: DemoPoster) {
    const without = hung.filter(({ design }) => design !== product.slug);
    if (without.length === hung.length) hang([...hung, { design: product.slug, size }]);
    else if (without.length >= FEWEST) hang(without);
  }

  function moveTo(next: Room) {
    setTouched(true);
    setFull(false);
    // A lower wall may have space for fewer. The last ones come down first
    for (let count = hung.length; count > 0; count -= 1) {
      const [look] = looksIn(next, hung.slice(0, count));
      if (!look) continue;
      setRoom(next);
      setHung(look.prints);
      return;
    }
  }

  const link = wallLink(EMPTY_WALL, {
    designs: hung.map(({ design }) => design),
    gap: GAP,
    selected: -1,
    space: { over: room.over, width: room.wall.width, height: room.wall.height + SPACES[room.over].clear },
    free: hung,
    tidy: true,
  });

  return (
    <section ref={section} id={id} className={`panel ${styles.demo}`} aria-labelledby={`${id}-title`}>
      <RoomScene
        room={room}
        className={styles.room}
        prints={hung.map(({ design, size, x, y }) => {
          const { image, imageSmall, title } = productOf(design);
          return { slug: design, image, imageSmall, alt: title, paper: FINISHED[size], x, y };
        })}
      />

      <div className={styles.words}>{children}</div>

      <div className={styles.tray}>
        <ul aria-label="Posters for this wall">
          {pool.map((poster) => {
            const { product, size } = poster;
            return (
              <li key={product.slug}>
                <button
                  type="button"
                  aria-pressed={hung.some(({ design }) => design === product.slug)}
                  aria-label={`${product.title}, ${POSTER_LABEL[size]}`}
                  onClick={() => tap(poster)}
                >
                  <img src={product.imageSmall} alt="" loading="lazy" />
                  <span aria-hidden="true">{POSTER_LABEL[size]}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className={styles.controls}>
        <div className={styles.rooms} role="group" aria-label="Room">
          {WALL_ROOMS.map((other) => (
            <button key={other.slug} type="button" aria-pressed={other === room} onClick={() => moveTo(other)}>
              <img src={other.imageSmall} alt="" loading="lazy" />
              {other.name}
            </button>
          ))}
        </div>
        <p role={touched ? 'status' : undefined} className={styles.sum}>
          <strong>{formatRupees(priceWall(EMPTY_WALL, sizes, rules, hung.map(({ design }) => productOf(design))).total)}</strong>{' '}
          {full ? 'This wall is full. Tap a poster to take it down.' : `${countSizes(sizes)}, ${formatSizeCm(boundsOf(hung))}`}
        </p>
        <div className={styles.actions}>
          <Link to={link} className="button">
            Open it in the studio
          </Link>
          <button
            type="button"
            className={styles.shuffle}
            onClick={() => {
              setTouched(true);
              setHung(nextLook(looksIn(room, hung), hung)?.prints ?? hung);
            }}
          >
            <ShuffleIcon />
            Shuffle
          </button>
        </div>
      </div>
    </section>
  );
}
