import type { Over } from '~/domain/space';
import { mm, type Hmm, type Size } from '~/domain/units';
import desk from '/assets/rooms/desk.webp';
import deskSmall from '/assets/rooms/desk-small.webp';
import evening from '/assets/rooms/evening.webp';
import eveningSmall from '/assets/rooms/evening-small.webp';
import living from '/assets/rooms/living.webp';
import livingSmall from '/assets/rooms/living-small.webp';
import loft from '/assets/rooms/loft.webp';
import loftSmall from '/assets/rooms/loft-small.webp';

/** What a picture of a room is centred on, from the top left of the photo, and how close it comes. */
export interface Look {
  x: Hmm;
  y: Hmm;
  zoom: number;
}

/**
 * A photo of a real room with a free wall. The sizes were worked out from things of a known size in the
 * photo: a 27-inch screen, a sofa. So a print on this wall is as big as it would really look.
 */
export interface Room {
  slug: string;
  name: string;
  /** 1920 × 1440. */
  image: string;
  /** 900 × 675. */
  imageSmall: string;
  /** How much of the room the photo shows. Always 4:3. */
  photo: Size;
  /** The free part of the wall, from the top left of the photo. Always in the middle. */
  wall: Size & { x: Hmm; y: Hmm };
  /** Where a small set and the picture of it end on the right, from the left of the photo. Default: both in the middle. */
  beside?: { set: Hmm; picture: Hmm };
  /** What this room is in the studio. */
  over: Over;
  /** The light in the room, as a CSS filter, so a print does not glow in a dark corner. */
  light?: string;
}

interface PosterRoom extends Room {
  /** Where one poster hangs, by its middle, and the part of the photo that shows it best. */
  single: { x: Hmm; y: Hmm; look: Look };
}

const LIVING: PosterRoom = {
  slug: 'living',
  name: 'Living room',
  image: living,
  imageSmall: livingSmall,
  photo: { width: mm(3458), height: mm(2594) },
  wall: { x: mm(829), y: mm(270), width: mm(1800), height: mm(1200) },
  // Left of the plant, with its leaves in the picture
  beside: { set: mm(2480), picture: mm(2850) },
  over: 'sofa',
  single: { x: mm(2160), y: mm(900), look: { x: mm(2330), y: mm(930), zoom: 1.7 } },
  light: 'brightness(0.97) sepia(0.06)',
};
const DESK: PosterRoom = {
  slug: 'desk',
  name: 'Study desk',
  image: desk,
  imageSmall: deskSmall,
  photo: { width: mm(2778), height: mm(2083) },
  wall: { x: mm(489), y: mm(180), width: mm(1800), height: mm(750) },
  over: 'desk',
  single: { x: mm(1389), y: mm(590), look: { x: mm(1389), y: mm(640), zoom: 1.4 } },
};
const LOFT: Room = {
  slug: 'loft',
  name: 'Loft',
  image: loft,
  imageSmall: loftSmall,
  photo: { width: mm(3520), height: mm(2640) },
  wall: { x: mm(860), y: mm(360), width: mm(1800), height: mm(1200) },
  over: 'sofa',
  light: 'brightness(0.92)',
};
const EVENING: PosterRoom = {
  slug: 'evening',
  name: 'Evening',
  image: evening,
  imageSmall: eveningSmall,
  photo: { width: mm(2132), height: mm(1599) },
  wall: { x: mm(466), y: mm(228), width: mm(1200), height: mm(510) },
  over: 'sofa',
  single: { x: mm(1160), y: mm(510), look: { x: mm(1120), y: mm(620), zoom: 1.04 } },
  light: 'brightness(0.72) sepia(0.32) saturate(1.15)',
};

/** Rooms with a wall big enough for a whole set. */
export const WALL_ROOMS = [LIVING, LOFT, DESK] as const;
/** Rooms that show one poster. */
export const POSTER_ROOMS = [LIVING, DESK, EVENING] as const;
