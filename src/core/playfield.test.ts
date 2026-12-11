import { describe, expect, it } from 'vitest';
import { createGrid } from './grid';
import { CellPlayfield } from './playfield';

describe('cell playfield', () => {
  it('reports the blocks of a cleared row so they can blink', () => {
    const grid = createGrid();
    for (let x = 4; x < 10; x++) grid[21][x] = { color: 2, bomb: false };
    const playfield = new CellPlayfield(grid);
    const outcome = playfield.lock({
      type: 'I',
      rotation: 0,
      x: 0,
      y: 20,
      blocks: Array.from({ length: 4 }, () => ({ color: 5, bomb: false })),
    });
    expect(outcome?.events).toMatchObject([
      { type: 'vanish', cells: Array.from({ length: 10 }, (_, x) => ({ x, y: 21, color: x < 4 ? 5 : 2 })) },
    ]);
  });
});
