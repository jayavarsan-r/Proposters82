import { describe, expect, it } from 'vitest';
import { demoRules, demoWalls } from '~/data/demo/shop';
import { checkFit, describeFit } from '~/domain/fit';
import { formatRupees, rupees } from '~/domain/money';
import { priceWall, quoteBag, type BagLine } from '~/domain/pricing';
import { FINISHED, PRINT_DPI, PRINT_PIXELS } from '~/domain/sizes';
import { formatCm, formatSizeCm, mm } from '~/domain/units';
import { countSizes, fillWall, layoutWall, slotSizes, type Gap, type WallTemplate } from '~/domain/walls';

function wall(slug: string): WallTemplate {
  const found = demoWalls.find((template) => template.slug === slug);
  if (!found) throw new Error(`No wall ${slug}`);
  return found;
}
const layout = (slug: string, gap?: Gap) =>
  layoutWall(wall(slug).rows, gap ?? wall(slug).defaultGap);
const wallLine = (slug: string): BagLine => ({
  kind: 'wall',
  template: wall(slug),
  sizes: slotSizes(wall(slug)),
  quantity: 1,
});
const quote = (lines: BagLine[], handover: 'delivery' | 'pickup' = 'delivery') =>
  quoteBag(lines, handover, demoRules);

describe('units and money', () => {
  it('stores lengths as whole hundredths of a millimetre', () => {
    expect(mm(77.75)).toBe(7775);
    expect(mm(148.5)).toBe(14850);
    expect(() => mm(1.234)).toThrow(RangeError);
  });

  it('shows centimetres and rupees the way people read them', () => {
    expect(formatCm(mm(797))).toBe('79.7');
    expect(formatSizeCm({ width: mm(797), height: mm(420) })).toBe('79.7 × 42 cm');
    expect(formatRupees(rupees(249))).toBe('₹249');
    expect(formatRupees(rupees(1249))).toBe('₹1,249');
    expect(() => formatRupees(24950)).toThrow(RangeError);
  });

  it('keeps every print file within a pixel of its finished size', () => {
    for (const item of Object.keys(FINISHED) as (keyof typeof FINISHED)[]) {
      const { width, height } = FINISHED[item];
      const [pixelsWide, pixelsHigh] = PRINT_PIXELS[item];
      expect(Math.abs((width / 2540) * PRINT_DPI - pixelsWide), `${item} width`).toBeLessThan(1);
      expect(Math.abs((height / 2540) * PRINT_DPI - pixelsHigh), `${item} height`).toBeLessThan(1);
    }
  });
});

describe('ready walls', () => {
  it.each([
    ['pit-lane', 797, 420, 249],
    ['mini-grid', 395, 337, 120],
    ['double-feature', 634, 420, 198],
    ['star-wall', 757, 925.5, 575],
    ['house-full', 864, 757, 518],
    ['big-grid', 605, 654, 400],
  ])('%s is %d × %d mm and ₹%d', (slug, width, height, price) => {
    expect(layout(slug).size).toEqual({ width: mm(width), height: mm(height) });
    expect(priceWall(wall(slug), slotSizes(wall(slug)), demoRules).total).toBe(rupees(price));
  });

  it('hangs a stack one above the other, centred beside a taller print', () => {
    const { size, prints } = layoutWall([[['a6', 'a6'], 'a3']], 2000);
    expect(size).toEqual({ width: mm(422), height: mm(420) });
    expect(prints.map(({ x, y }) => [x, y])).toEqual([
      [mm(0), mm(51.5)],
      [mm(0), mm(220)],
      [mm(125), mm(0)],
    ]);
  });

  it('never lets two prints overlap', () => {
    for (const { slug } of demoWalls) {
      const { prints } = layout(slug, 2000);
      for (const [index, a] of prints.entries()) {
        for (const b of prints.slice(index + 1)) {
          const apart =
            a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
          expect(apart, slug).toBe(true);
        }
      }
    }
  });

  it('says what is on a wall in words', () => {
    expect(countSizes(slotSizes(wall('star-wall')))).toBe('1 A3, 4 A4 and 8 A6 prints');
    expect(countSizes(slotSizes(wall('pit-lane')))).toBe('1 A3 and 2 A4 prints');
  });

  it('fills a wall with one theme, without using a design twice', () => {
    const theme = [
      { slug: 'both', sizes: ['a3', 'a6'] },
      { slug: 'small', sizes: ['a6'] },
    ] as const;
    // "both" is the only A3, so the A6 place must not take it
    expect(fillWall(['a6', 'a3'], theme)).toEqual(['small', 'both']);
    expect(fillWall(['a6', 'a6'], theme)).toEqual(['small', 'both']);
    expect(fillWall(['a6', 'a6', 'a6'], theme)).toBeNull();
    expect(fillWall(['a4'], theme)).toBeNull();
  });

  it('places Pit Lane from its top left', () => {
    expect(layout('pit-lane').prints.map(({ size, x, y }) => [size, x, y])).toEqual([
      ['a4', mm(0), mm(61.5)],
      ['a3', mm(250), mm(0)],
      ['a4', mm(587), mm(61.5)],
    ]);
  });

  it.each([
    [2000, 757],
    [6000, 837],
  ] as const)('is wider or narrower with a gap of %d', (gap, width) => {
    expect(layout('pit-lane', gap).size.width).toBe(mm(width));
  });

  it('drops the set saving when a size changes or a print is removed', () => {
    const pitLane = wall('pit-lane');
    expect(priceWall(pitLane, ['a4', 'a3', 'a4'], demoRules)).toEqual({
      separately: rupees(257),
      saving: rupees(8),
      total: rupees(249),
    });
    expect(priceWall(pitLane, ['a3', 'a3', 'a4'], demoRules).saving).toBe(0);
    expect(priceWall(pitLane, ['a4', 'a3'], demoRules).total).toBe(rupees(178));
  });
});

describe('fit', () => {
  const pitLane = layout('pit-lane').size;

  it('fits a 900 mm wall with 51.5 mm free on each side', () => {
    const result = checkFit(pitLane, { width: mm(900) });
    expect(result).toMatchObject({ fits: true, freeEachSide: mm(51.5) });
    expect(describeFit(result)).toBe('Fits, with 5.15 cm free on each side');
  });

  it('is 1 mm too wide for a 796 mm wall', () => {
    const result = checkFit(pitLane, { width: mm(796) });
    expect(result).toEqual({ fits: false, tooWideBy: mm(1), tooTallBy: 0 });
    expect(describeFit(result)).toBe('0.1 cm too wide');
  });

  it('checks the height only when it is given', () => {
    expect(checkFit(pitLane, { width: mm(797), height: mm(420) }).fits).toBe(true);
    expect(describeFit(checkFit(pitLane, { width: mm(790), height: mm(400) }))).toBe(
      '0.7 cm too wide and 2 cm too tall',
    );
  });
});

describe('bag totals', () => {
  it.each<[string, BagLine[], number, number]>([
    ['Pit Lane', [wallLine('pit-lane')], 249, 298],
    ['Pit Lane and 4 added photos', [wallLine('pit-lane'), { kind: 'cardAddOn', quantity: 1 }], 298, 347],
    ['Pit Lane and 3 strips', [wallLine('pit-lane'), { kind: 'strip', quantity: 3 }], 348, 397],
  ])('%s, delivered', (_name, lines, prints, total) => {
    const result = quote(lines);
    expect(result.prints).toBe(rupees(prints));
    expect(result.knownTotal).toBe(rupees(total));
    expect(result.blockers).toEqual([]);
  });

  it('delivers free from ₹349', () => {
    const over = quote([
      { kind: 'poster', size: 'a4', quantity: 2 },
      { kind: 'poster', size: 'a3', quantity: 1 },
      { kind: 'poster', size: 'a6', quantity: 6 },
    ]);
    expect(over).toMatchObject({ prints: rupees(377), delivery: 0, addForFreeDelivery: null });
    const exactly = quoteBag([wallLine('pit-lane')], 'delivery', {
      ...demoRules,
      delivery: { ...demoRules.delivery, freeFrom: rupees(249) },
    });
    expect(exactly.delivery).toBe(0);
    expect(quote([wallLine('pit-lane')]).addForFreeDelivery).toBe(rupees(100));
  });

  it('blocks Mini Grid alone for delivery, ₹79 short, and allows pickup', () => {
    expect(quote([wallLine('mini-grid')]).blockers).toEqual([
      { reason: 'belowMinimumOrder', addMore: rupees(79) },
    ]);
    expect(quote([wallLine('mini-grid')], 'pickup')).toMatchObject({
      blockers: [],
      delivery: 0,
      knownTotal: rupees(120),
    });
  });

  it('needs at least 10 Polaroid-style prints', () => {
    expect(quote([{ kind: 'card', quantity: 9 }], 'pickup').blockers).toEqual([
      { reason: 'piecesShort', item: 'card', addMore: 1 },
    ]);
    expect(quote([{ kind: 'card', quantity: 10 }], 'pickup')).toMatchObject({
      prints: rupees(150),
      blockers: [],
    });
  });

  it('counts A6 across single prints and walls', () => {
    const three: BagLine = { kind: 'poster', size: 'a6', quantity: 3 };
    expect(quote([three], 'pickup').blockers).toEqual([
      { reason: 'piecesShort', item: 'a6', addMore: 3 },
    ]);
    expect(quote([three, wallLine('mini-grid')], 'pickup').blockers).toEqual([]);
  });

  it('allows the 4-photo add-on only beside an A3, an A4 or a wall', () => {
    const addOn: BagLine = { kind: 'cardAddOn', quantity: 1 };
    const a6: BagLine = { kind: 'poster', size: 'a6', quantity: 6 };
    expect(quote([addOn, a6], 'pickup').blockers).toEqual([{ reason: 'addOnNeedsPoster' }]);
    expect(quote([addOn, { kind: 'poster', size: 'a4', quantity: 1 }], 'pickup').blockers).toEqual([]);
  });

  it('shows a design request as a quote and never as ₹0', () => {
    expect(quote([wallLine('pit-lane'), { kind: 'designRequest' }])).toMatchObject({
      prints: rupees(249),
      quoteNeeded: true,
      blockers: [],
    });
    expect(quote([{ kind: 'designRequest' }])).toMatchObject({ quoteNeeded: true, delivery: null });
  });

  it('keeps the calendar off sale until it has a price', () => {
    expect(quote([{ kind: 'calendar', quantity: 1 }], 'pickup').blockers).toEqual([
      { reason: 'notOnSale', item: 'calendar' },
    ]);
  });

  it('refuses quantities that are not whole numbers from 1', () => {
    for (const quantity of [0, -1, 1.5]) {
      expect(() => quote([{ kind: 'card', quantity }])).toThrow(RangeError);
    }
  });
});
