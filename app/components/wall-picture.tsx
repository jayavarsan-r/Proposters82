import type { WallLayout } from '~/domain/walls';
import styles from './wall-picture.module.css';

interface WallPictureProps {
  layout: WallLayout;
  /** One without a picture leaves its place empty. */
  prints: readonly { imageSmall: string | null }[];
}

/** One wall, as large as fits, with its prints to scale with each other. Decorative: the text beside it says what it is. */
export function WallPicture({ layout, prints }: WallPictureProps) {
  const { size, prints: places } = layout;
  // The picture is 4:3, so a tall wall needs more room at its sides
  const width = Math.max(size.width, (size.height * 4) / 3) * 1.18;
  return (
    <svg className={styles.picture} viewBox={`${(size.width - width) / 2} ${(size.height - width * 0.75) / 2} ${width} ${width * 0.75}`} aria-hidden="true">
      {places.map((place, slot) => (
        <image key={slot} href={prints[slot]?.imageSmall ?? undefined} x={place.x} y={place.y} width={place.width} height={place.height} />
      ))}
    </svg>
  );
}
