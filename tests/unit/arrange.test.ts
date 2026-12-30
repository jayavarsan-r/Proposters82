import { describe, expect, it } from 'vitest';
import { demoWalls } from '~/data/demo/shop';
import {
  checkPlace,
  findFreePlace,
  findGaps,
  freeSet,
  hangsWell,
  layoutFree,
  moveIntoSpace,
  nudgePlace,
  placeSet,
  readingOrder,
  resizePrint,
  snapPlace,
  type FreePrint,
} from '~/domain/arrange';
import { addStep, MOST_STEPS, redo, startHistory, undo } from '~/domain/history';
import { FINISHED, type PosterSize } from '~/domain/sizes';
import { makeSpace, SPACES } from '~/domain/space';
import { mm, sizeMm } from '~/domain/units';
import { layoutWall, widestSet } from '~/domain/walls';
import { makeGuide } from '~/domain/hanging-guide';
import { writeGuidePdf } from '~/lib/guide-pdf';
import { zoomAt } from '~/lib/use-zoom';

const pitLane = demoWalls[0]!;
const miniGrid = demoWalls.find(({ slug }) => slug === 'mini-grid')!;
const print = (size: PosterSize, x: number, y: number, design = 'apex'): FreePrint => ({
  design,
  size,
  x: mm(x),
  y: mm(y),
});
const desk = sizeMm(900, 800);

describe('arranging freely', () => {
  const free = freeSet(pitLane, pitLane.defaultDesigns, 4000, makeSpace('desk'));

  it('starts exactly where the ready wall was', () => {
    expect(layoutFree(free)).toEqual(layoutWall(pitLane.rows, 4000));
    expect(free[0]).toMatchObject({ design: pitLane.defaultDesigns[0], x: mm(51.5) });
    expect(hangsWell(free, makeSpace('desk'))).toBe(true);
  });

  it('refuses overlaps and places outside the wall, but lets prints touch', () => {
    const wall = [print('a4', 100, 100)];
    expect(checkPlace(print('a4', 309, 100), wall, desk)).toEqual({ reason: 'overlap', with: 0 });
    expect(checkPlace(print('a4', 310, 100), wall, desk)).toBeNull();
    expect(checkPlace(print('a4', 690, 100), wall, desk)).toBeNull();
    expect(checkPlace(print('a4', 690.01, 100), wall, desk)).toEqual({ reason: 'outside' });
    expect(checkPlace(print('a4', 400, -0.01), wall, desk)).toEqual({ reason: 'outside' });
  });

  it('snaps to a usual gap and to the middle of a neighbour, else to 5 mm', () => {
    const wall = [print('a3', 100, 100)];
    expect(snapPlace(print('a4', 443, 158), wall, desk)).toEqual({ x: mm(437), y: mm(161.5) });
    expect(snapPlace(print('a6', 583.4, 372.4), wall, desk)).toEqual({ x: mm(585), y: mm(371.5) });
    expect(snapPlace(print('a6', 603.4, 345.4), wall, desk)).toEqual({ x: mm(605), y: mm(345) });
  });

  it('nudges by 5 mm and stops at the edge', () => {
    expect(nudgePlace(print('a4', 100, 100), 1, 0, desk)).toMatchObject({ x: mm(105), y: mm(100) });
    expect(nudgePlace(print('a4', 2, 100), -1, 0, desk).x).toBe(0);
    expect(nudgePlace(print('a4', 688, 100), 1, 0, desk).x).toBe(mm(690));
  });

  it('changes a size around the same middle, or says it cannot', () => {
    const wall = [print('a4', 100, 100), print('a4', 350, 100)];
    expect(resizePrint(wall, 0, 'a6', desk)).toMatchObject({ size: 'a6', x: mm(152.5), y: mm(174.25) });
    expect(resizePrint(wall, 1, 'a3', desk)).toMatchObject({ size: 'a3', x: mm(350) });
    expect(resizePrint([...wall, print('a4', 600, 100)], 1, 'a3', desk)).toBeNull();
  });

  it('moves everything back inside when the space gets smaller', () => {
    const moved = moveIntoSpace([print('a4', 100, 100), print('a4', 500, 200)], sizeMm(650, 800));
    expect(moved).toMatchObject([{ x: mm(40), y: mm(100) }, { x: mm(440), y: mm(200) }]);
    expect(moveIntoSpace(free, sizeMm(700, 800))[0]!.x).toBe(0);
  });
});

describe('a place for a new print', () => {
  it('starts in the middle and then keeps a 4 cm gap', () => {
    expect(findFreePlace('a4', [], desk)).toEqual({ x: mm(345), y: mm(251.5) });
    const wall = [print('a4', 345, 251.5)];
    const place = findFreePlace('a4', wall, desk)!;
    expect(findGaps([...wall, { ...wall[0]!, ...place }].map((p) => ({ ...p, ...FINISHED[p.size] })))).toMatchObject([{ size: 4000 }]);
  });

  it('never covers a print, and uses the last space before giving up', () => {
    const space = sizeMm(630, 600);
    const wall: FreePrint[] = [];
    for (let place = findFreePlace('a4', wall, space); place; place = findFreePlace('a4', wall, space)) {
      expect(checkPlace({ size: 'a4', ...place }, wall, space)).toBeNull();
      wall.push({ design: 'apex', size: 'a4', ...place });
    }
    expect(wall.length).toBeGreaterThanOrEqual(2);
    const last = [print('a4', 0, 0), print('a4', 210, 0), print('a4', 420, 0), print('a4', 0, 297), print('a4', 420, 297)];
    expect(findFreePlace('a4', last, sizeMm(630, 594))).toEqual({ x: mm(210), y: mm(297) });
    expect(findFreePlace('a4', [...last, print('a4', 210, 297)], sizeMm(630, 594))).toBeNull();
    expect(findFreePlace('a3', [], sizeMm(296, 420))).toBeNull();
  });
});

describe('reading a wall', () => {
  it('numbers rows from the top, left to right', () => {
    const boxes = (template = pitLane) => layoutWall(template.rows, 4000).prints;
    expect(readingOrder(boxes())).toEqual([0, 1, 2]);
    expect(readingOrder(boxes(miniGrid))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(readingOrder([...boxes()].reverse())).toEqual([2, 1, 0]);
  });

  it('finds the gaps between neighbours only', () => {
    expect(findGaps(layoutWall(pitLane.rows, 4000).prints)).toEqual([
      { axis: 'x', size: 4000, x: mm(230), y: mm(210) },
      { axis: 'x', size: 4000, x: mm(567), y: mm(210) },
    ]);
    const grid = findGaps(layoutWall(miniGrid.rows, 2000).prints);
    expect(grid.filter(({ axis }) => axis === 'x')).toHaveLength(4);
    expect(grid.filter(({ axis }) => axis === 'y')).toHaveLength(3);
    expect(grid.every(({ size }) => size === 2000)).toBe(true);
  });
});

describe('undo', () => {
  it('goes back 30 steps and forward again', () => {
    let history = startHistory(0);
    for (let step = 1; step <= 35; step += 1) history = addStep(history, step);
    for (let step = 0; step < 40; step += 1) history = undo(history);
    expect(history.present).toBe(35 - MOST_STEPS);
    history = redo(history);
    expect(history.present).toBe(6);
    history = addStep(history, 100);
    expect(redo(history)).toBe(history);
  });

  it('undoes a run of small changes in one step', () => {
    let history = addStep(startHistory('a'), 'b', 'nudge-1');
    history = addStep(history, 'c', 'nudge-1');
    history = addStep(history, 'd', 'nudge-2');
    expect(undo(history).present).toBe('c');
    expect(undo(undo(history)).present).toBe('a');
    expect(addStep(undo(history), 'e', 'nudge-1').past).toHaveLength(2);
  });
});

describe('the space', () => {
  it('leaves the desk clear under every ready wall, at every gap', () => {
    for (const wall of demoWalls) {
      const space = makeSpace('desk', widestSet(wall));
      for (const gap of [2000, 4000, 6000] as const) {
        const { size } = layoutWall(wall.rows, gap);
        const { y } = placeSet(size, space);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(space.height - y - size.height).toBe(SPACES.desk.clear);
      }
      expect(space.width).toBe(mm(900));
    }
  });

  it('starts a set that is too wide at the left edge, never outside it', () => {
    const free = freeSet(pitLane, pitLane.defaultDesigns, 4000, makeSpace('door'));
    expect(Math.min(...free.map(({ x }) => x))).toBe(0);
    expect(hangsWell(free, makeSpace('door'))).toBe(false);
  });
});

describe('hanging guide', () => {
  const words = { name: 'Pit Lane', start: { x: mm(51.5), y: mm(85) }, space: makeSpace('desk') };
  const textOf = (pdf: Uint8Array) => Array.from(pdf, (byte) => String.fromCharCode(byte)).join('');

  it('numbers the prints and measures each corner from the starting point', () => {
    const guide = makeGuide(layoutWall(pitLane.rows, 4000), ['One', 'Two', 'Three']);
    expect(guide.sameGap).toBe(4000);
    expect(guide.steps).toMatchObject([
      { number: 1, title: 'One', label: 'A4', x: 0, y: mm(61.5) },
      { number: 2, title: 'Two', label: 'A3', x: mm(250), y: 0 },
      { number: 3, title: 'Three', label: 'A4', x: mm(587), y: mm(61.5) },
    ]);
  });

  it('writes every print of the biggest wall on one page, inside its edges', () => {
    const many = Array.from({ length: 24 }, (_, index) => print('a6', (index % 6) * 125, Math.floor(index / 6) * 168.5));
    const text = textOf(writeGuidePdf(makeGuide(layoutFree(many), many.map(() => 'A very long poster title (part two)')), words));
    expect(text.match(/\/Type \/Page /g)).toHaveLength(1);
    const places = [...text.matchAll(/Tf ([\d.-]+) ([\d.-]+) Td/g)].map(([, x, y]) => [Number(x), Number(y)]);
    expect(places.length).toBeGreaterThan(24 * 3);
    for (const [x, y] of places) {
      expect(x).toBeGreaterThanOrEqual(42);
      expect(x).toBeLessThan(553);
      expect(y).toBeGreaterThanOrEqual(40);
      expect(y).toBeLessThan(800);
    }
  });

  it('is a sound PDF file, and leaves out a title its font cannot write', () => {
    const text = textOf(writeGuidePdf(makeGuide(layoutWall(pitLane.rows, 4000), ['மழை', 'Two (2)', 'Three']), words));
    const table = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(table, table + 4)).toBe('xref');
    for (const [index, [, at]] of [...text.slice(table).matchAll(/^(\d{10}) 00000 n/gm)].entries()) {
      expect(text.slice(Number(at))).toMatch(new RegExp(`^${index + 1} 0 obj`));
    }
    expect(text).toContain('(A4, 21 \xd7 29.7 cm)');
    expect(text).toContain('Two \\(2\\), A3');
    expect(text).toContain('It is 5.15 cm from the left end of the desk and 81.5 cm above the desk top.');
  });
});

describe('zoom', () => {
  it('keeps the point under the fingers and never leaves an empty edge', () => {
    const fit = { scale: 1, x: 0, y: 0 };
    expect(zoomAt(fit, 2, { x: 0.5, y: 0.25 })).toEqual({ scale: 2, x: -0.5, y: -0.25 });
    expect(zoomAt(fit, 100, { x: 1, y: 1 })).toEqual({ scale: 4, x: -3, y: -3 });
    expect(zoomAt({ scale: 2, x: -1, y: -1 }, 1, { x: 0.5, y: 0.5 }, { x: 9, y: 9 })).toMatchObject({ x: 0, y: 0 });
    expect(zoomAt({ scale: 2, x: -1, y: -1 }, 0.1, { x: 0.5, y: 0.5 })).toMatchObject({ scale: 1, x: 0, y: 0 });
  });
});
