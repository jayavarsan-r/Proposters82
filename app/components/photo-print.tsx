import { CARD_BORDER, FINISHED, STRIP_WIDE } from '~/domain/sizes';
import styles from './photo-print.module.css';

/** A Polaroid-style card drawn from its real print template. Decorative: the parent describes it. */
export function CardPrint({ photo }: { photo: string }) {
  const { width, height } = FINISHED.card;
  const area = FINISHED.cardPhoto;
  return (
    <svg className={styles.paper} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} fill="#fff" />
      <image href={photo} x={CARD_BORDER.side} y={CARD_BORDER.top} {...area} preserveAspectRatio="xMidYMid slice" />
    </svg>
  );
}

/** The wide photo strip drawn from its real print template. */
export function StripPrint({ photos, caption }: { photos: readonly string[]; caption?: string }) {
  const { width, height } = FINISHED.stripWide;
  const { photo, side, top, gap, bottom } = STRIP_WIDE;
  return (
    <svg className={styles.paper} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <rect width={width} height={height} fill="#fff" />
      {photos.map((name, space) => (
        <image key={space} href={name} x={side} y={top + space * (photo.height + gap)} {...photo} preserveAspectRatio="xMidYMid slice" />
      ))}
      {caption && (
        <text x={width / 2} y={height - bottom / 2 + 170} textAnchor="middle" fontSize="480" fontWeight="500" fill="#111">
          {caption}
        </text>
      )}
    </svg>
  );
}
