import { CARD_BORDER, FINISHED, STRIP_WIDE } from '~/domain/sizes';
import beach from '/assets/demo-photos/beach.jpg';
import cat from '/assets/demo-photos/cat.jpg';
import friends from '/assets/demo-photos/friends.jpg';
import portrait from '/assets/demo-photos/portrait.jpg';
import styles from './photo-print.module.css';

const PHOTOS = { beach, cat, friends, portrait };
export type DemoPhoto = keyof typeof PHOTOS;

/** A Polaroid-style card drawn from its real print template. Decorative: the parent describes it. */
export function CardPrint({ photo }: { photo: DemoPhoto }) {
  const { width, height } = FINISHED.card;
  const area = FINISHED.cardPhoto;
  return (
    <svg className={styles.paper} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} fill="#fff" />
      <image href={PHOTOS[photo]} x={CARD_BORDER.side} y={CARD_BORDER.top} {...area} preserveAspectRatio="xMidYMid slice" />
    </svg>
  );
}

/** The wide photo strip drawn from its real print template. */
export function StripPrint({ photos, caption }: { photos: readonly DemoPhoto[]; caption?: string }) {
  const { width, height } = FINISHED.stripWide;
  const { photo, side, top, gap, bottom } = STRIP_WIDE;
  return (
    <svg className={styles.paper} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} fill="#fff" />
      {photos.map((name, space) => (
        <image key={space} href={PHOTOS[name]} x={side} y={top + space * (photo.height + gap)} {...photo} preserveAspectRatio="xMidYMid slice" />
      ))}
      {caption && (
        <text x={width / 2} y={height - bottom / 2 + 170} textAnchor="middle" fontSize="480" fontWeight="700" fill="#10142b">
          {caption}
        </text>
      )}
    </svg>
  );
}
