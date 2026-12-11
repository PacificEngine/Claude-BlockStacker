import { describe, expect, it } from 'vitest';
import { createGrid } from '../grid';
import type { ActivePiece } from '../pieces';
import type { Block, Grid } from '../types';
import { BombPlayfield, blastCells, blastSide } from './bomb';

const block = (bomb = false): Block => ({ color: 0, bomb });

const gridWith = (fill: (grid: Grid) => void): Grid => {
  const grid = createGrid();
  fill(grid);
  return grid;
};

const fillRow = (grid: Grid, y: number, from: number): void => {
  for (let x = from; x < 10; x++) grid[y][x] = block();
};

const bottomRow = Array.from({ length: 10 }, (_, x) => ({ x, y: 21, color: 0 }));

const completingPiece = (bombOnFirst: boolean): ActivePiece => ({
  type: 'I',
  rotation: 0,
  x: 0,
  y: 20,
  blocks: [block(bombOnFirst), block(), block(), block()],
});

const gridOf = (playfield: BombPlayfield): Grid => {
  const view = playfield.view();
  if (view.kind !== 'cells') throw new Error('expected cells');
  return view.grid;
};

describe('bomb playfield', () => {
  it('leaves a completed row without a bomb stuck on the board', () => {
    const playfield = new BombPlayfield(gridWith((g) => fillRow(g, 21, 4)));
    expect(playfield.lock(completingPiece(false))).toBeNull();
    expect(gridOf(playfield)[21].every((cell) => cell !== null)).toBe(true);
  });

  it('clears a bomb row and blasts a 3x3 around the bomb', () => {
    const playfield = new BombPlayfield(
      gridWith((g) => {
        fillRow(g, 21, 4);
        for (const x of [0, 1, 2]) g[20][x] = block();
      }),
    );
    const outcome = playfield.lock(completingPiece(true));
    const grid = gridOf(playfield);
    expect(outcome).toMatchObject({
      rows: 1,
      lineCredit: 1,
      bonus: 50,
      events: [
        { type: 'vanish', cells: bottomRow },
        { type: 'bomb', size: 3, center: { x: 0, y: 21 } },
      ],
    });
    expect([grid[21][0], grid[21][1], grid[21][2]]).toEqual([null, null, block()]);
  });

  it('grows the blast with every stuck row already on the board', () => {
    const playfield = new BombPlayfield(
      gridWith((g) => {
        fillRow(g, 21, 4);
        fillRow(g, 20, 0);
        fillRow(g, 19, 0);
      }),
    );
    expect(playfield.lock(completingPiece(true))?.events).toContainEqual({ type: 'bomb', size: 5, center: { x: 0, y: 21 } });
  });

  it('caps the blast at 8x8', () => {
    expect(blastSide(1, 20)).toBe(8);
    expect(blastCells({ x: 5, y: 10 }, 8)).toHaveLength(64);
  });

  it('places the extra row and column of an even blast up and to the right', () => {
    const cells = blastCells({ x: 4, y: 10 }, 4);
    const xs = cells.map((c) => c.x);
    const ys = cells.map((c) => c.y);
    expect([Math.min(...xs), Math.max(...xs)]).toEqual([3, 6]);
    expect([Math.min(...ys), Math.max(...ys)]).toEqual([8, 11]);
  });

  it('sets off a bomb caught in a blast', () => {
    const playfield = new BombPlayfield(
      gridWith((g) => {
        fillRow(g, 21, 4);
        g[20][1] = block(true);
        g[20][2] = block();
      }),
    );
    const outcome = playfield.lock(completingPiece(true));
    expect(outcome?.events.filter((event) => event.type === 'bomb')).toHaveLength(2);
    expect(gridOf(playfield)[21][2]).toBeNull();
  });

  it('drops blocks straight down into blast holes', () => {
    const playfield = new BombPlayfield(
      gridWith((g) => {
        fillRow(g, 21, 4);
        g[20][0] = block();
        g[17][0] = block();
      }),
    );
    playfield.lock(completingPiece(true));
    const grid = gridOf(playfield);
    expect(grid[21][0]).toEqual(block());
    expect(grid[18][0]).toBeNull();
  });
});
