import { mm } from '../../domain/units';
import { rupees } from '../../domain/money';
import type { SetPicture, ShopSet } from '~/domain/sets';
import { wallPreview } from '../pictures';

/**
 * Made-up sets, so that their pages can be tried without the owner's catalogue. The real ones are in the live shop, and
 * these never go there. Their pictures are those of ready walls.
 */
const picturesOf = (title: string, [whole, onWall]: readonly [string, string]): SetPicture[] =>
  ([['', whole], [', wall preview', onWall], [', how to place it', whole]] as const).map(([what, wall]) => {
    const image = wallPreview(wall) ?? '';
    return { alt: title + what, small: image, medium: image, large: image };
  });

const words = { searchWords: ['sample'], description: 'A made-up set of the demo.' };

export const demoSets: ShopSet[] = [
  {
    ...words, slug: 'sample-racer-split-4-a4', sku: 'SPL-DEMO-1', kind: 'split', tier: null, title: 'Sample Racer - 4 Sheet Split Poster (A4)', category: 'Cars',
    configuration: '4 sheets (2 x 2)', width: mm(420), height: mm(594), sheets: { a3: 0, a4: 4, a6: 0 }, price: rupees(299),
    pictures: picturesOf('Sample Racer - 4 Sheet Split Poster (A4)', ['carbon', 'carbon']),
  },
  {
    ...words, slug: 'sample-peak-split-2-a3', sku: 'SPL-DEMO-2', kind: 'split', tier: null, title: 'Sample Peak - 2 Sheet Split Poster (A3)', category: 'Nature',
    configuration: '2 sheets (1 x 2)', width: mm(420), height: mm(594), sheets: { a3: 2, a4: 0, a6: 0 }, price: rupees(189),
    pictures: picturesOf('Sample Peak - 2 Sheet Split Poster (A3)', ['rise', 'rise']),
  },
  {
    ...words, slug: 'sample-garage-wall', sku: 'COL-DEMO-1', kind: 'collection', tier: 'mini', title: 'Sample Garage', category: 'Cars',
    configuration: 'Centre: 2 x A4 (1 x 2)', width: mm(767), height: mm(507), sheets: { a3: 0, a4: 4, a6: 2 }, price: rupees(329),
    pictures: picturesOf('Sample Garage', ['pit-lane', 'full-throttle']),
  },
  {
    ...words, slug: 'sample-cinema-wall', sku: 'COL-DEMO-2', kind: 'collection', tier: 'standard', title: 'Sample Cinema', category: 'Tamil Cinema',
    configuration: 'Centre: 4 x A4 (2 x 2)', width: mm(1200), height: mm(800), sheets: { a3: 0, a4: 8, a6: 4 }, price: rupees(639),
    pictures: picturesOf('Sample Cinema', ['house-full', 'late-show']),
  },
];
