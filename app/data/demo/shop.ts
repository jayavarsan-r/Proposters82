import { rupees } from '../../domain/money';
import type { ShopRules } from '~/domain/pricing';
import type { WallTemplate } from '~/domain/walls';

const shareImages = import.meta.glob<string>('/assets/wall-previews/*.jpg', { eager: true, query: '?url', import: 'default' });

/** Made by `npm run share-pictures`. Null for a wall that is newer than the last run. */
const shareImage = (slug: string): string | null => shareImages[`/assets/wall-previews/${slug}.jpg`] ?? null;

/** Starting prices and rules from the contract, section 4. */
export const demoRules: ShopRules = {
  poster: { a3: rupees(99), a4: rupees(79), a6: rupees(20) },
  card: rupees(15),
  strip: rupees(33),
  cardAddOn: rupees(49),
  calendar: null,
  minimumPieces: { a6: 6, card: 10, strip: 3 },
  delivery: { charge: rupees(49), freeFrom: rupees(349), minimumOrder: rupees(199) },
};

export const demoWalls: WallTemplate[] = [
  {
    slug: 'pit-lane',
    code: 'PITLANE',
    name: 'Pit Lane',
    rows: [['a4', 'a3', 'a4']],
    defaultGap: 4000,
    setSaving: rupees(8),
    defaultDesigns: ['with-great-responsibility', 'porsche-racing', 'cr7'],
    shareImage: shareImage('pit-lane'),
  },
  {
    slug: 'mini-grid',
    code: 'MINIGRID',
    name: 'Mini Grid',
    rows: [
      ['a6', 'a6', 'a6'],
      ['a6', 'a6', 'a6'],
    ],
    defaultGap: 4000,
    setSaving: 0,
    defaultDesigns: ['spider-man-freefall', 'loki-yellow', 'thor-storm', 'hulk', 'joker', 'worthy'],
    shareImage: shareImage('mini-grid'),
  },
  {
    slug: 'double-feature',
    code: 'DOUBLE',
    name: 'Double Feature',
    rows: [['a3', 'a3']],
    defaultGap: 4000,
    setSaving: 0,
    defaultDesigns: ['white-shirt', 'smoke'],
    shareImage: shareImage('double-feature'),
  },
  {
    slug: 'star-wall',
    code: 'STARWALL',
    name: 'Star Wall',
    rows: [
      ['a6', 'a6', 'a6', 'a6'],
      ['a4', 'a3', 'a4'],
      [['a6', 'a6'], 'a4', 'a4', ['a6', 'a6']],
    ],
    defaultGap: 2000,
    setSaving: 0,
    defaultDesigns: [
      'take-it-easy', 'leo', 'check-shirt', 'always-be-happy',
      'playlist', 'heart-hands', 'on-fire',
      'on-stage', 'flag-and-microphone', 'thalapathy-collage', 'maroon-and-gold', 'signing-off-heart', 'red-and-gold-flag',
    ],
    shareImage: shareImage('star-wall'),
  },
  {
    slug: 'house-full',
    code: 'HOUSEFULL',
    name: 'House Full',
    rows: [
      ['a6', 'a6', 'a6', 'a6', 'a6', 'a6'],
      [['a6', 'a6'], 'a3', 'a3', ['a6', 'a6']],
      ['a6', 'a6', 'a6', 'a6', 'a6', 'a6'],
    ],
    defaultGap: 2000,
    setSaving: 0,
    defaultDesigns: [
      'joker', 'thor-storm', 'spider-man-freefall', 'hulk', 'loki-yellow', 'worthy',
      'tony-stark', 'doctor-doom', 'spider-man-red', 'loki-engraved', 'spider-man-leap', 'glorious-purpose',
      'avengers', 'iron-man-embers', 'spider-man-skyline', 'thor-inked', 'loki-emerald', 'the-point',
    ],
    shareImage: shareImage('house-full'),
  },
  {
    slug: 'big-grid',
    code: 'BIGGRID',
    name: 'Big Grid',
    rows: Array.from({ length: 4 }, () => ['a6', 'a6', 'a6', 'a6', 'a6'] as const),
    defaultGap: 2000,
    setSaving: 0,
    defaultDesigns: [
      'virat-18', 'yellow-cap', 'blue-flame', 'hitman', 'goat-in-red',
      'dhoni-07', 'looking-up', 'balam', 'ring-of-bats', 'blue-drip',
      'nee-singam-dha', 'fearless', 'believe', 'kings-in-red', 'my-forever-captain',
      'number-33', 'helmet-off', '07-and-08', 'one-sun-one-moon', 'believe-in-gods-plan',
    ],
    shareImage: shareImage('big-grid'),
  },
];

/**
 * A few known PIN codes, enough to try every answer. This is NOT the official list: that must be
 * imported before real orders open.
 */
export const demoPins: Readonly<Record<string, string>> = {
  '600001': 'Tamil Nadu',
  '641001': 'Tamil Nadu',
  '625001': 'Tamil Nadu',
  '620001': 'Tamil Nadu',
  '605602': 'Tamil Nadu',
  '605001': 'Puducherry',
  '609602': 'Puducherry',
  '560001': 'Karnataka',
  '682001': 'Kerala',
};
