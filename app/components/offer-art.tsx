import type { CSSProperties } from 'react';
import { FILL } from '~/domain/crop';
import { evenWall } from '~/domain/even-wall';
import { FINISHED } from '~/domain/sizes';
import { SAMPLE_PHOTOS, samplePicture } from '~/lib/photos';
import { WALL_ROOMS } from '~/lib/rooms';
import { ParcelRoad } from './parcel-road';
import { CardPrint } from './photo-print';
import { RoomScene } from './room-scene';
import styles from './offer-art.module.css';

/** What an offer is about. */
export type Art = 'delivery' | 'cards' | 'posters' | 'photos' | 'a6' | 'wallPhoto';

interface OfferArtProps {
  art: Art;
  /** Small pictures of posters, at least 12. */
  posters: readonly string[];
  a6: { of: number; free: number };
}

/** -1 at the left end, 0 in the middle, 1 at the right end. */
const at = (index: number, count: number) => ({ '--at': index - (count - 1) / 2, zIndex: count - Math.abs(index - (count - 1) / 2) * 2 }) as CSSProperties;
/** The small copy of a poster is 400 × 566. */
const asPicture = (image: string) => ({ image, width: 400, height: 566, crop: FILL });
const ROOM = WALL_ROOMS[0];

/** A picture of what is in the parcel. Decorative: the words below it say the same. */
export function OfferArt({ art, posters, a6 }: OfferArtProps) {
  switch (art) {
    case 'cards':
      return (
        <div className={styles.cards}>
          {posters.slice(0, 5).map((image, index) => <span key={image} style={at(index, 5)}><CardPrint picture={asPicture(image)} /></span>)}
        </div>
      );
    case 'posters':
      // Nobody knows which ones they get, so these cannot be made out
      return (
        <div className={styles.mystery}>
          {posters.slice(5, 7).map((image, index) => <span key={image} style={at(index, 2)}><img src={image} alt="" loading="lazy" /><b>?</b></span>)}
        </div>
      );
    case 'photos':
      return (
        <div className={styles.cards}>
          {[5, 1, 3, 6].map((photo, index) => <span key={photo} style={at(index, 4)}><CardPrint picture={samplePicture(SAMPLE_PHOTOS[photo]!.small)} /></span>)}
        </div>
      );
    case 'a6': {
      const shown = Math.min(a6.of, 12);
      return (
        <div className={styles.small}>
          {posters.slice(0, shown).map((image, index) => <span key={image} data-free={index >= shown - a6.free || undefined}><img src={image} alt="" loading="lazy" />{index >= shown - a6.free && <b>Free</b>}</span>)}
        </div>
      );
    }
    case 'wallPhoto': {
      const wall = evenWall(FINISHED.a3, 3, 'wall', ROOM.wall.width, 4000)!;
      const left = Math.min(...wall.places.map(({ x }) => x));
      return (
        <div className={styles.room}><RoomScene
          room={ROOM}
          small
          prints={wall.places.map(({ x }, index) => ({
            slug: `offer-${index}`, image: posters[index + 7]!, alt: '', paper: FINISHED.a3,
            x: x - left + Math.round((ROOM.wall.width - wall.size.width) / 2), y: Math.round((ROOM.wall.height - wall.size.height) / 2),
          }))}
        /></div>
      );
    }
    case 'delivery':
      return <ParcelRoad className={styles.road} />;
  }
}
