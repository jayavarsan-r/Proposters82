import type { Product } from '~/domain/catalogue';
import { layoutWall, type WallTemplate } from '~/domain/walls';
import { WALL_ROOMS, type Room } from '~/lib/rooms';
import { RoomScene } from './room-scene';
import styles from './wall-scene.module.css';

interface WallSceneProps {
  wall: WallTemplate;
  prints: readonly Product[];
  room?: Room;
}

/** A ready wall in the middle of a real room, to scale. */
export function WallScene({ wall, prints, room = WALL_ROOMS[0] }: WallSceneProps) {
  const { size, prints: places } = layoutWall(wall.rows, wall.defaultGap);
  const left = Math.round((room.wall.width - size.width) / 2);
  const top = Math.round((room.wall.height - size.height) / 2);
  // Close enough to see the prints, far enough to see the room
  const zoom = Math.min((0.6 * room.photo.height) / size.width, (0.52 * room.photo.height) / size.height, 1.4);
  const look = {
    x: room.wall.x + room.wall.width / 2,
    // A little below the middle of the wall, so the furniture is in the picture
    y: room.wall.y + room.wall.height * 0.68,
    zoom: Math.max(1.1, zoom),
  };
  return (
    <RoomScene
      room={room}
      look={look}
      className={styles.scene}
      prints={places.flatMap(({ x, y, width, height, size: paper }, slot) => {
        const print = prints[slot];
        if (!print) return [];
        const image = paper === 'a3' ? print.image : print.imageSmall;
        return { slug: print.slug, image, alt: '', paper: { width, height }, x: left + x, y: top + y };
      })}
    />
  );
}
