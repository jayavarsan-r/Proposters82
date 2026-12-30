import type { Product } from '~/domain/catalogue';
import { layoutWall, type WallTemplate } from '~/domain/walls';
import { Furniture, ROOM } from './furniture';
import styles from './wall-scene.module.css';

/** How much wall shows above the desk drawing. Enough for the tallest ready wall. */
const ABOVE = 420;
/** The height every wall is centred on, a little above the eyes of someone at the desk. */
const EYE_LEVEL = 92;

interface WallSceneProps {
  wall: WallTemplate;
  prints: readonly Product[];
}

/** A ready wall above a 90 cm desk. Every scene has the same scale, so walls can be compared. */
export function WallScene({ wall, prints }: WallSceneProps) {
  const { size, prints: places } = layoutWall(wall.rows, wall.defaultGap);
  const left = (ROOM.width - size.width / 100) / 2;
  const top = EYE_LEVEL - size.height / 200;
  return (
    <svg viewBox={`0 ${-ABOVE} ${ROOM.width} ${ROOM.height + ABOVE}`} className={styles.scene} aria-hidden="true">
      <Furniture />
      <g className={styles.prints}>
        {places.map((place, slot) => (
          <image
            key={slot}
            href={place.size === 'a6' ? prints[slot]?.imageSmall : prints[slot]?.image}
            x={left + place.x / 100}
            y={top + place.y / 100}
            width={place.width / 100}
            height={place.height / 100}
          />
        ))}
      </g>
    </svg>
  );
}
