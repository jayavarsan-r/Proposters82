import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import type { Product } from '~/domain/catalogue';
import { FINISHED, POSTER_LABEL, type PosterSize } from '~/domain/sizes';
import { formatSizeCm, mm, type Size } from '~/domain/units';
import { POSTER_ROOMS } from '~/lib/rooms';
import styles from './poster-gallery.module.css';
import { RoomScene } from './room-scene';

interface PosterGalleryProps {
  product: Product;
  size: PosterSize;
  /** The open picture. 0 is the poster alone. */
  at: number;
  onShow: (picture: number) => void;
}

/** The poster alone, in three real rooms in the chosen size, and all its sizes side by side. */
export function PosterGallery({ product, size, at, onShow }: PosterGalleryProps) {
  const track = useRef<HTMLDivElement>(null);
  const paperOf = (option: PosterSize): Size => {
    const { width, height } = FINISHED[option];
    return product.wide ? { width: height, height: width } : { width, height };
  };

  const inRoom = (room: (typeof POSTER_ROOMS)[number], small = false) => {
    const paper = paperOf(size);
    const { look, ...middle } = room.single;
    const x = Math.round(middle.x - room.wall.x - paper.width / 2);
    const y = Math.round(middle.y - room.wall.y - paper.height / 2);
    const image = small ? product.imageSmall : product.image;
    const view = small ? { ...middle, zoom: look.zoom * 2 } : look;
    return <RoomScene room={room} look={view} small={small} className={styles.room} prints={[{ slug: product.slug, image, ...(!small && { imageSmall: product.imageSmall }), alt: '', paper, x, y }]} />;
  };

  // All sizes on one line, in percent of a box that is as wide and as high as they are together
  const papers = product.sizes.map((option) => ({ option, ...paperOf(option) }));
  const tallest = Math.max(...papers.map(({ height }) => height));
  const between = mm(45);
  const total = papers.reduce((sum, { width }) => sum + width + between, -between);
  const lineup = (
    <div className={styles.sizes}>
      <div style={{ '--shape': total / tallest } as CSSProperties}>
        {papers.map(({ option, width, height }, index) => {
          const left = papers.slice(0, index).reduce((sum, paper) => sum + paper.width + between, 0);
          return (
            <span
              key={option}
              data-chosen={option === size || undefined}
              style={{ left: `${(left / total) * 100}%`, width: `${(width / total) * 100}%`, height: `${(height / tallest) * 100}%` }}
            >
              <img src={product.imageSmall} alt="" loading="lazy" />
              <strong>{POSTER_LABEL[option]}</strong>
            </span>
          );
        })}
      </div>
    </div>
  );

  const pictures: { name: string; about: string; picture: ReactNode; thumb: ReactNode }[] = [
    {
      name: 'The poster',
      about: '',
      picture: (
        <div className={styles.alone}>
          <img src={product.image} alt={product.description} width={product.wide ? 1061 : 750} height={product.wide ? 750 : 1061} fetchPriority="high" />
        </div>
      ),
      thumb: <img src={product.imageSmall} alt="" />,
    },
    ...POSTER_ROOMS.map((room) => ({
      name: room.name,
      about: `${POSTER_LABEL[size]}, ${formatSizeCm(paperOf(size))}`,
      picture: inRoom(room),
      thumb: inRoom(room, true),
    })),
    ...(product.sizes.length > 1
      ? [{ name: 'All sizes', about: 'To scale', picture: lineup, thumb: <span className={styles.sizesThumb}>{papers.map(({ option, height }) => <i key={option} style={{ height: `${(height / tallest) * 100}%` }} />)}</span> }]
      : []),
  ];

  /** The row of pictures moves, never the page. */
  function show(picture: number) {
    const row = track.current!;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    row.scrollTo({ left: picture * row.clientWidth, behavior: calm ? 'auto' : 'smooth' });
  }

  // The poster alone looks the same in every size, so a new size opens the first room
  const lastSize = useRef(size);
  useEffect(() => {
    if (lastSize.current === size) return;
    lastSize.current = size;
    if (at === 0) show(1);
  }, [size, at]);

  return (
    <div className={styles.gallery}>
      <div
        ref={track}
        className={styles.track}
        role="region"
        aria-label={`Pictures of ${product.title}`}
        // Without this the keyboard cannot scroll it
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        onScroll={({ currentTarget: row }) => {
          const next = Math.round(row.scrollLeft / row.clientWidth);
          if (next !== at) onShow(next);
        }}
      >
        {pictures.map(({ name, about, picture }) => (
          <figure key={name}>
            {picture}
            {about && (
              <figcaption>
                <strong>{name}</strong> {about}
              </figcaption>
            )}
          </figure>
        ))}
      </div>
      <div role="group" aria-label="Choose a picture" className={styles.thumbs}>
        {pictures.map(({ name, thumb }, picture) => (
          <button key={name} type="button" aria-label={name} aria-pressed={picture === at} onClick={() => show(picture)}>
            {thumb}
          </button>
        ))}
      </div>
    </div>
  );
}
