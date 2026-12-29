import { describe, expect, it } from 'vitest';
import { demoWalls } from '~/data/demo/shop';
import {
  checkPlace,
  findFreePlace,
  findGaps,
  freeSet,
  layoutFree,
  moveIntoSpace,
  nudgePlace,
  readingOrder,
  resizePrint,
  snapPlace,
  type FreePrint,
} from '~/domain/arrange';
import { addStep, MOST_STEPS, redo, startHistory, undo } from '~/domain/history';
import { FINISHED, type PosterSize } from '~/domain/sizes';
import { DEFAULT_SPACE } from '~/domain/space';
import { mm, sizeMm } from '~/domain/units';
import { layoutWall } from '~/domain/walls';

const pitLane = demoWalls[0]!;
const print = (size: PosterSize, x: number, y: number, design = 'apex'): FreePrint => ({
  design,
  size,
  x: mm(x),
  y: mm(y),
});
const desk = sizeMm(900, 800);

describe('arranging freely', () => {
  const free = freeSet(pitLane, pitLane.defaultDesigns, 4000, DEFAULT_SPACE);

  it('starts exactly where the ready wall was', () => {
    expect(layoutFree(free)).toEqual(layoutWall(pitLane.rows, 4000));
    expect(free[0]).toMatchObject({ design: 'apex', x: mm(51.5) });
    for (const [index, at] of free.entries()) expect(checkPlace(at, free, desk, index)).toBeNull();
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
    expect(readingOrder(boxes(demoWalls[1]))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(readingOrder([...boxes()].reverse())).toEqual([2, 1, 0]);
  });

  it('finds the gaps between neighbours only', () => {
    expect(findGaps(layoutWall(pitLane.rows, 4000).prints)).toEqual([
      { axis: 'x', size: 4000, x: mm(230), y: mm(210) },
      { axis: 'x', size: 4000, x: mm(567), y: mm(210) },
    ]);
    const grid = findGaps(layoutWall(demoWalls[1]!.rows, 2000).prints);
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
