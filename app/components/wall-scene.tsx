import type { Product } from '~/domain/catalogue';
import { layoutWall, type WallTemplate } from '~/domain/walls';
import { mm } from '~/domain/units';
import { WALL_ROOMS, type Room } from '~/lib/rooms';
import { RoomScene } from './room-scene';
import styles from './wall-scene.module.css';

interface WallSceneProps {
  wall: WallTemplate;
  prints: readonly Product[];
  room?: Room;
  /** For a small set: it hangs just above the furniture, and the picture comes closer. */
  close?: boolean;
  /** For the top of a page. */
  eager?: boolean;
}

/** Free wall between a small set and the furniture. */
const ABOVE = mm(70);

/** A ready wall in a real room, to scale. It hangs in the middle of the free wall. */
export function WallScene({ wall, prints, room = WALL_ROOMS[0], close = false, eager = false }: WallSceneProps) {
  const { size, prints: places } = layoutWall(wall.rows, wall.defaultGap);
  const beside = close ? room.beside : undefined;
  const left = beside ? beside.set - room.wall.x - size.width : Math.round((room.wall.width - size.width) / 2);
  const top = close ? room.wall.height - size.height - ABOVE : Math.round((room.wall.height - size.height) / 2);
  // Close enough to see the prints, far enough to see the room
  const zoom = Math.min((0.6 * room.photo.height) / size.width, (0.52 * room.photo.height) / size.height, 1.4);
  // The side of the square that is shown, for a small set
  const side = Math.min(Math.max(size.width / 0.64, size.height / 0.48), room.photo.height);
  const near = {
    x: beside ? beside.picture - side / 2 : room.wall.x + room.wall.width / 2,
    y: room.wall.y + top + size.height / 2 + side * 0.07,
    zoom: room.photo.height / side,
  };
  const far = {
    x: room.wall.x + room.wall.width / 2,
    // A little below the middle of the wall, so the furniture is in the picture
    y: room.wall.y + room.wall.height * 0.68,
    zoom: Math.max(1.1, zoom),
  };
  return (
    <RoomScene
      room={room}
      eager={eager}
      look={close ? near : far}
      className={styles.scene}
      prints={places.flatMap(({ x, y, width, height }, slot) => {
        const print = prints[slot];
        if (!print) return [];
        return { slug: print.slug, image: print.image, imageSmall: print.imageSmall, alt: '', paper: { width, height }, x: left + x, y: top + y };
      })}
    />
  );
}
