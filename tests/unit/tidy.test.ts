import { describe, expect, it } from 'vitest';
import { demoProducts } from '~/data/demo/catalogue';
import { demoRules, demoWalls } from '~/data/demo/shop';
import splits from '~/data/demo/splits.json';
import { boundsOf, hangsWell, MOST_PRINTS } from '~/domain/arrange';
import { hangs, isListed } from '~/domain/catalogue';
import { rupees } from '~/domain/money';
import { priceWall } from '~/domain/pricing';
import { FINISHED, sizesToSell, type PosterSize } from '~/domain/sizes';
import { makeSpace } from '~/domain/space';
import { nextLook, tidyWalls } from '~/domain/tidy';
import { mm } from '~/domain/units';
import { layoutWall, slotSizes } from '~/domain/walls';
import { countEnlarged, readBag } from '~/lib/bag';
import { isSplit, packChoices, packWall, printsOf, toBagItem } from '~/lib/packs';
import { readWallLink, wallLink } from '~/lib/wall-link';

const SIZES: PosterSize[] = ['a3', 'a4', 'a6'];
const desk = makeSpace('desk');
const prints = (sizes: string) => sizes.split(' ').map((size, at) => ({ design: `d${at}`, size: `a${size}` as PosterSize }));

/** The same "random" sets every time. */
function* sets(count: number) {
  let seed = 7;
  const next = (most: number) => (seed = (seed * 16807) % 2147483647) % most;
  for (let set = 0; set < count; set += 1) {
    yield Array.from({ length: 1 + next(MOST_PRINTS) }, (_, at) => ({ design: `d${at}`, size: SIZES[next(3)]! }));
  }
}

describe('a wall that arranges itself', () => {
  it('hangs any set of posters inside the space, without one over another', () => {
    for (const set of sets(150)) {
      for (const gap of [2000, 6000] as const) {
        const looks = tidyWalls(set, gap, desk);
        expect(looks.length).toBeGreaterThan(0);
        for (const { prints: hung, space } of looks) {
          expect(hangsWell(hung, space)).toBe(true);
          expect(hung.map(({ design, size }) => ({ design, size }))).toEqual(set);
        }
      }
    }
    // 300 walls take a while on a busy computer
  }, 30_000);

  it('gives the same answer for the same posters, and a neat first one', () => {
    expect(tidyWalls(prints('4 3 4'), 4000, desk)).toEqual(tidyWalls(prints('4 3 4'), 4000, desk));
    const [first] = tidyWalls(prints('4 3 4'), 4000, desk);
    // Pit Lane again: A4, A3 and A4 in one row, 79.7 cm wide
    expect(boundsOf(first!.prints)).toMatchObject({ width: mm(797), height: mm(420) });
  });

  it('makes the space larger for many posters, and small again for few', () => {
    const many = tidyWalls(prints('3 3 3 3 4 4 4 4 4 4'), 4000, desk)[0]!;
    expect(many.space.width * many.space.height).toBeGreaterThan(desk.width * desk.height);
    expect(tidyWalls(prints('4 4'), 4000, many.space)[0]!.space).toEqual(desk);
  });

  it('never changes a wall the customer measured, and says when nothing fits', () => {
    const measured = { ...desk, width: mm(600), height: mm(700), fixed: true as const };
    for (const { space } of tidyWalls(prints('4 4'), 2000, measured)) expect(space).toBe(measured);
    expect(tidyWalls(prints('3 3 3 3'), 2000, measured)).toEqual([]);
    expect(tidyWalls([], 2000, measured)).toEqual([{ prints: [], space: measured }]);
  });

  it('shuffles through every arrangement and comes back to the first', () => {
    const looks = tidyWalls(prints('3 4 4 6 6 6'), 2000, desk);
    expect(looks.length).toBeGreaterThan(4);
    let now = looks[0]!.prints;
    for (const { prints: expected } of [...looks.slice(1), looks[0]!]) {
      now = nextLook(looks, now)!.prints;
      expect(now).toEqual(expected);
    }
  });

  it('keeps the arrangement and the measured wall in the link', () => {
    const [pitLane] = demoWalls;
    const space = { ...desk, width: mm(1200), fixed: true as const };
    const hung = tidyWalls([{ design: 'kratos', size: 'a4' }, { design: 'smoke', size: 'a3' }], 2000, space)[0]!;
    const state = { designs: ['kratos', 'smoke'], gap: 2000 as const, selected: -1, space, free: hung.prints, tidy: true };
    const link = wallLink(pitLane!, state);
    expect(readWallLink(link.split('?')[1]!, pitLane!, demoProducts)).toMatchObject(state);
  });
});

describe('sizes a design is sold in', () => {
  it.each([
    ['a sharp A3 file', 'a3', 1333, ['a3', 'a4', 'a6'], []],
    ['a page of the A4 PDF', 'a4', 950, ['a4', 'a6'], []],
    ['an A6 file at 300 DPI', 'a6', 1240, ['a4', 'a6'], ['a4']],
    ['a small phone picture', 'a6', 720, ['a6'], []],
  ] as const)('%s', (_, madeFor, pixels, sizes, enlarged) => {
    expect(sizesToSell([{ madeFor, pixels }])).toEqual({ sizes, enlarged });
  });

  it('has an enlarged size only where the file allows it', () => {
    expect(demoProducts.find(({ slug }) => slug === 'hulk')).toMatchObject({ sizes: ['a4', 'a6'], enlarged: ['a4'] });
    expect(demoProducts.find(({ slug }) => slug === 'sea-of-lights')).toMatchObject({ sizes: ['a6'] });
    for (const { sizes, enlarged = [] } of demoProducts) for (const size of enlarged) expect(sizes).toContain(size);
  });
});

describe('walls and combo packs', () => {
  it('only hang upright designs that are sold in that size, each once', () => {
    for (const wall of demoWalls) {
      const hung = printsOf(wall, demoProducts);
      expect(hung.map(({ slug }) => slug)).toEqual(wall.defaultDesigns);
      expect(new Set(wall.defaultDesigns).size).toBe(slotSizes(wall).length);
      for (const [slot, size] of slotSizes(wall).entries()) expect(hung[slot]!.sizes).toContain(size);
      expect(hung.every(hangs)).toBe(true);
    }
  });

  it('have one code and one address each', () => {
    for (const key of ['code', 'slug'] as const) expect(new Set(demoWalls.map((wall) => wall[key])).size).toBe(demoWalls.length);
  });

  it('go in the bag in every size on offer, at the price on the card', () => {
    for (const pack of demoWalls.filter((wall) => wall.pack)) {
      const choices = packChoices(pack, printsOf(pack, demoProducts), demoRules);
      for (const { size, price } of choices) {
        const { groups, gone } = readBag([{ id: 'a', ...toBagItem(pack, packWall(pack, size)) }], demoWalls, demoProducts, []);
        expect(gone).toEqual([]);
        const [group] = groups;
        if (group?.line.kind !== 'wall') throw new Error('Not a wall');
        expect(priceWall(pack, group.line.sizes, demoRules)).toEqual(price);
        if (size) expect(new Set(group.line.sizes)).toEqual(new Set([size]));
      }
      expect(choices[0]!.price.saving).toBe(pack.setSaving);
    }
  });

  it('count the prints that need a look before printing', () => {
    const hitman = demoWalls.find(({ slug }) => slug === 'hitman-45')!;
    const enlarged = (size: 'a4' | null) =>
      countEnlarged(readBag([{ id: 'a', ...toBagItem(hitman, packWall(hitman, size)) }], demoWalls, demoProducts, []).groups);
    expect([enlarged(null), enlarged('a4')]).toEqual([0, 6]);
  });

  it('keep the set saving when posters are only added', () => {
    const [pitLane] = demoWalls;
    expect(priceWall(pitLane!, ['a4', 'a3', 'a4', 'a6', 'a4'], demoRules).saving).toBe(rupees(8));
    expect(priceWall(pitLane!, ['a4', 'a3', 'a6'], demoRules).saving).toBe(0);
  });

  it('hang every sheet of a split poster in its own place', () => {
    const found = demoWalls.filter((wall) => isSplit(wall, demoProducts));
    expect(found.map(({ slug }) => slug)).toEqual(['the-big-picture', 'rise', 'carbon', 'unleash', 'the-bandaged-fist', 'by-the-fire']);
    for (const { columns, rows, name } of splits) {
      const wall = found.find((one) => one.name === name)!;
      const { prints } = layoutWall(wall.rows, wall.defaultGap);
      // Left to right, then down: the order in which the picture was cut
      const across = FINISHED.a4.width + wall.defaultGap;
      const down = FINISHED.a4.height + wall.defaultGap;
      expect(prints.map(({ x, y }) => [x / across, y / down])).toEqual(
        Array.from({ length: rows * columns }, (_, sheet) => [sheet % columns, Math.floor(sheet / columns)]),
      );
    }
  });

  it('never list or sell one sheet of a big picture alone', () => {
    const sheets = demoProducts.filter((product) => !isListed(product));
    // Six of The Big Picture, and those of splits.json
    expect(sheets).toHaveLength(6 + splits.reduce((total, { columns, rows }) => total + columns * rows, 0));
    const alone = { id: 'a', kind: 'poster' as const, design: sheets[0]!.slug, size: 'a4' as const, quantity: 1 };
    expect(readBag([alone], demoWalls, demoProducts, []).gone).toEqual([alone]);
  });
});
