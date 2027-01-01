import type { CSSProperties } from 'react';
import type { Hmm, Size } from '~/domain/units';
import type { Picture } from '~/lib/own-photos';
import { posterSet } from '~/lib/poster-image';
import type { Look, Room } from '~/lib/rooms';
import { PosterPrint } from './photo-print';
import styles from './room-scene.module.css';

export interface RoomPrint {
  slug: string;
  image: string;
  /** 400 px wide. The browser takes it where that is enough. */
  imageSmall?: string;
  /** The customer's own photo with its crop. Then `image` is not used. */
  picture?: Picture;
  /** Empty when the words beside the picture already say it. */
  alt: string;
  paper: Size;
  /** From the top left of the free wall. */
  x: Hmm;
  y: Hmm;
}

interface RoomSceneProps {
  room: Room;
  prints: readonly RoomPrint[];
  /** Default: the whole photo, with the free wall in view. */
  look?: Look | undefined;
  /** For a small picture, such as a button. */
  small?: boolean;
  /** For the top of a page. */
  eager?: boolean;
  className?: string | undefined;
}

const share = (part: number, whole: number) => `${(part / whole) * 100}%`;

/** Prints on the wall of a real room, to scale. The photo fills the box, whatever its shape. */
export function RoomScene({ room, prints, look, small = false, eager = false, className }: RoomSceneProps) {
  const { photo, wall } = room;
  const x = look?.x ?? wall.x + wall.width / 2;
  const y = look?.y ?? wall.y + wall.height / 2;
  const view = { '--x': x / photo.width, '--y': y / photo.height, ...(look && { '--zoom': look.zoom }) } as CSSProperties;
  const first = eager ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const };
  return (
    <div className={`${styles.room} ${className ?? ''}`} style={view}>
      <div className={styles.photo} style={{ '--light': room.light ?? 'none' } as CSSProperties}>
        <img
          key={room.slug}
          className={styles.wall}
          src={room.imageSmall}
          srcSet={small ? undefined : `${room.imageSmall} 900w, ${room.image} 1920w`}
          sizes={small ? undefined : '(min-width: 1000px) 1400px, 130vw'}
          alt=""
          {...first}
        />
        {prints.map(({ slug, image, imageSmall, picture, alt, paper, x, y }) => (
          <span
            key={slug}
            className={styles.print}
            data-print={slug}
            style={{
              left: share(wall.x + x, photo.width),
              top: share(wall.y + y, photo.height),
              width: share(paper.width, photo.width),
              height: share(paper.height, photo.height),
            }}
          >
            {picture ? <PosterPrint picture={picture} paper={paper} /> : <img src={image} srcSet={imageSmall && posterSet({ image, imageSmall })} sizes={eager ? '30vw' : 'auto, 30vw'} alt={alt} {...first} />}
          </span>
        ))}
      </div>
    </div>
  );
}
