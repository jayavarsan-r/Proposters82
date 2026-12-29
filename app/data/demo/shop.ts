import { rupees } from '../../domain/money';
import type { ShopRules } from '~/domain/pricing';
import type { WallTemplate } from '~/domain/walls';
import { shareImage } from './catalogue';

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
    defaultDesigns: ['apex', 'lights-out', 'slipstream'],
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
    defaultDesigns: ['zha', 'sikku', 'marina-545', 'vaazhai', 'davara', 'kurinji'],
    shareImage: shareImage('mini-grid'),
  },
  {
    slug: 'double-feature',
    code: 'DOUBLE',
    name: 'Double Feature',
    rows: [['a3', 'a3']],
    defaultGap: 4000,
    setSaving: 0,
    defaultDesigns: ['summa', 'polaam'],
    shareImage: shareImage('double-feature'),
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
