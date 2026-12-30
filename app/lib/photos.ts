import dancing from '/assets/photos/dancing.webp';
import dancingSmall from '/assets/photos/dancing-small.webp';
import dog from '/assets/photos/dog.webp';
import dogSmall from '/assets/photos/dog-small.webp';
import graduation from '/assets/photos/graduation.webp';
import graduationSmall from '/assets/photos/graduation-small.webp';
import path from '/assets/photos/path.webp';
import pathSmall from '/assets/photos/path-small.webp';
import rooftop from '/assets/photos/rooftop.webp';
import rooftopSmall from '/assets/photos/rooftop-small.webp';
import shore from '/assets/photos/shore.webp';
import shoreSmall from '/assets/photos/shore-small.webp';
import sparkler from '/assets/photos/sparkler.webp';
import sparklerSmall from '/assets/photos/sparkler-small.webp';
import sunset from '/assets/photos/sunset.webp';
import sunsetSmall from '/assets/photos/sunset-small.webp';
import { FILL } from '~/domain/crop';
import { mm, type Size } from '~/domain/units';
import type { Picture } from './own-photos';

export interface SamplePhoto {
  /** What is on it, for people who cannot see it. */
  about: string;
  /** 840 × 1120. */
  image: string;
  /** 240 × 320. */
  small: string;
}

/** Photos like the ones people have on their phones. They stand in for the customer's own. */
export const SAMPLE_PHOTOS: readonly SamplePhoto[] = [
  { about: 'Graduates throwing their caps', image: graduation, small: graduationSmall },
  { about: 'A happy dog on the stairs', image: dog, small: dogSmall },
  { about: 'Two friends on a forest path', image: path, small: pathSmall },
  { about: 'Hands with a sparkler', image: sparkler, small: sparklerSmall },
  { about: 'Friends on a roof above the city', image: rooftop, small: rooftopSmall },
  { about: 'Three people by the sea at sunset', image: sunset, small: sunsetSmall },
  { about: 'Friends dancing at dusk', image: dancing, small: dancingSmall },
  { about: 'Three friends at the shore', image: shore, small: shoreSmall },
];

/** A sample photo as a print shows it. The small file will do for a small picture. */
export const samplePicture = (image: string): Picture => ({ image, width: 840, height: 1120, crop: FILL });

/** A common phone, about 7.2 × 15 cm, to show how big a photo print is. */
export const PHONE: Size = { width: mm(72), height: mm(150) };
