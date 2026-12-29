import type { Product } from '~/domain/catalogue';
import { layoutWall, type WallTemplate } from '~/domain/walls';
import { Furniture, ROOM } from './furniture';
import { Tape } from './tape';

/** Where the lowest print ends. High enough to clear the things on the desk. */
const PRINTS_END = 590;
const VIEW_TOP = PRINTS_END - 445;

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
    <svg viewBox={`0 ${VIEW_TOP} ${ROOM.width} ${ROOM.height - VIEW_TOP}`} width="100%" aria-hidden="true">
      <Furniture />
      {places.map((place, slot) => {
        const x = left + place.x / 100;
        const y = top + place.y / 100;
        const width = place.width / 100;
        const height = place.height / 100;
        const tape = Math.max(34, width * 0.3);
        return (
          <g key={slot}>
            <rect x={x + 2} y={y + 5} width={width} height={height} fill="var(--ink)" opacity="0.16" />
            <image href={prints[slot]?.image} x={x} y={y} width={width} height={height} />
            <Tape x={x + width / 2} y={y} width={tape} height={19} tilt={slot % 2 ? 2 : -3} />
          </g>
        );
      })}
    </svg>
  );
}
