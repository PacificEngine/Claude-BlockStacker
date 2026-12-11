import { describe, expect, it } from 'vitest';
import { createGrid } from '../grid';
import type { ActivePiece } from '../pieces';
import type { Block, Grid } from '../types';
import { ColorPlayfield } from './color';

const block = (color: number): Block => ({ color, bomb: false });

const gridWith = (fill: (grid: Grid) => void): Grid => {
  const grid = createGrid();
  fill(grid);
  return grid;
};

const pieceOf = (colors: number[]): ActivePiece => ({
  type: 'I',
  rotation: 0,
  x: 0,
  y: 20,
  blocks: colors.map(block),
});

const gridOf = (playfield: ColorPlayfield): Grid => {
  const view = playfield.view();
  if (view.kind !== 'cells') throw new Error('expected cells');
  return view.grid;
};

describe('color playfield', () => {
  it('pops four touching squares of one color', () => {
    const playfield = new ColorPlayfield();
    const outcome = playfield.lock(pieceOf([1, 1, 1, 1]));
    expect(outcome).toMatchObject({
      rows: 0,
      lineCredit: 0,
      bonus: 40,
      events: [
        { type: 'vanish', cells: [0, 1, 2, 3].map((x) => ({ x, y: 21, color: 1 })) },
        { type: 'colorPop', chain: 1 },
      ],
    });
    expect(gridOf(playfield)[21].every((cell) => cell === null)).toBe(true);
  });

  it('drops squares into the gap and chains a second pop', () => {
    const playfield = new ColorPlayfield(
      gridWith((g) => {
        g[20][0] = block(2);
        g[20][1] = block(2);
        g[19][2] = block(2);
        g[18][3] = block(2);
      }),
    );
    const outcome = playfield.lock(pieceOf([1, 1, 1, 1]));
    expect(outcome?.bonus).toBe(40 + 80);
    expect(outcome?.events.filter((event) => event.type === 'colorPop')).toEqual([
      { type: 'colorPop', chain: 1 },
      { type: 'colorPop', chain: 2 },
    ]);
    expect(gridOf(playfield).flat().every((cell) => cell === null)).toBe(true);
  });

  it('still clears full rows', () => {
    const playfield = new ColorPlayfield(
      gridWith((g) => {
        for (let x = 4; x < 10; x++) g[21][x] = block(x % 2 === 0 ? 2 : 3);
      }),
    );
    expect(playfield.lock(pieceOf([0, 1, 0, 1]))).toMatchObject({ rows: 1, lineCredit: 1, bonus: 0 });
  });
});
