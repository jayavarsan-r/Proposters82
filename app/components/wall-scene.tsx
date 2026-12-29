import type { Product } from '~/domain/catalogue';
import { layoutWall, type WallTemplate } from '~/domain/walls';
import { Furniture, ROOM } from './furniture';
import styles from './wall-scene.module.css';

/** Where the lowest print ends. High enough to clear the things on the desk. */
const PRINTS_END = 590;
const VIEW_TOP = PRINTS_END - 500;

interface WallSceneProps {
  wall: WallTemplate;
  prints: readonly Product[];
}

/** A ready wall above a 90 cm desk. Every scene has the same scale, so walls can be compared. */
export function WallScene({ wall, prints }: WallSceneProps) {
  const { size, prints: places } = layoutWall(wall.rows, wall.defaultGap);
  const left = (ROOM.width - size.width / 100) / 2;
  const top = PRINTS_END - size.height / 100;
  return (
    <svg viewBox={`0 ${VIEW_TOP} ${ROOM.width} ${ROOM.height - VIEW_TOP}`} className={styles.scene} aria-hidden="true">
      <Furniture />
      {places.map((place, slot) => {
        const x = left + place.x / 100;
        const y = top + place.y / 100;
        const width = place.width / 100;
        const height = place.height / 100;
        return (
          <image key={slot} href={prints[slot]?.image} x={x} y={y} width={width} height={height} className={styles.print} />
        );
      })}
    </svg>
  );
}
