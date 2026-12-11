import { describe, expect, it } from 'vitest';
import type { ActivePiece } from '../pieces';
import { createRng } from '../rng';
import type { PieceType } from '../types';
import { SandPlayfield } from './sand';

const GRAIN_WIDTH = 60;
const ONE_SECOND_MS = 1000;
const ONE_FRAME_MS = 1000 / 60;

const pieceAt = (type: PieceType, x: number, y: number, color: number): ActivePiece => ({
  type,
  rotation: 0,
  x,
  y,
  blocks: Array.from({ length: 4 }, () => ({ color, bomb: false })),
});

const colorUnlikeNeighbors = (x: number, y: number): number =>
  (((x + 1) / 2) % 2) + 2 * ((y / 2) % 2);

const lockBottomBand = (playfield: SandPlayfield, colors: number[]): void => {
  playfield.lock(pieceAt('I', 0, 20, colors[0]));
  playfield.lock(pieceAt('I', 4, 20, colors[1]));
  playfield.lock(pieceAt('O', 7, 20, colors[2]));
};

const grainsOf = (playfield: SandPlayfield): Uint8Array => {
  const view = playfield.view();
  if (view.kind !== 'sand') throw new Error('expected sand');
  return view.grains;
};

const grainCount = (playfield: SandPlayfield): number =>
  grainsOf(playfield).filter((grain) => grain !== 0).length;

const occupiedColumns = (playfield: SandPlayfield): number => {
  const columns = new Set<number>();
  grainsOf(playfield).forEach((grain, i) => {
    if (grain !== 0) columns.add(i % GRAIN_WIDTH);
  });
  return columns.size;
};

describe('sand playfield', () => {
  it('crumbles a landed piece into sand that slumps into a wider pile', () => {
    const playfield = new SandPlayfield();
    playfield.lock(pieceAt('O', 3, 20, 0));
    expect(occupiedColumns(playfield)).toBe(12);
    playfield.tick(ONE_SECOND_MS, createRng(1), []);
    expect(occupiedColumns(playfield)).toBeGreaterThan(12);
    expect(grainCount(playfield)).toBe(4 * 36);
  });

  it('clears a single-color path that reaches from wall to wall', () => {
    const playfield = new SandPlayfield();
    lockBottomBand(playfield, [1, 1, 1]);
    const outcome = playfield.tick(ONE_SECOND_MS, createRng(1), []);
    expect(outcome).toMatchObject({ rows: 0, lineCredit: 1, bonus: 432 });
    expect(outcome?.events[0]).toEqual({ type: 'sandClear', grains: 432 });
    expect(outcome?.events[1]).toMatchObject({ type: 'vanish', cells: expect.arrayContaining([{ x: 0, y: 131, color: 1 }]) });
    expect(outcome?.events[1].type === 'vanish' && outcome.events[1].cells).toHaveLength(432);
    expect(grainCount(playfield)).toBe(0);
  });

  it('keeps a wall-to-wall band of mixed colors', () => {
    const playfield = new SandPlayfield();
    lockBottomBand(playfield, [0, 1, 2]);
    expect(playfield.tick(ONE_SECOND_MS, createRng(1), [])).toBeNull();
    expect(grainCount(playfield)).toBe(432);
  });

  it('stops pieces at the sand surface', () => {
    const playfield = new SandPlayfield();
    playfield.lock(pieceAt('O', 3, 20, 0));
    expect(playfield.collides([{ x: 4, y: 20 }])).toBe(true);
    expect(playfield.collides([{ x: 4, y: 19 }])).toBe(false);
  });

  it('pours sand around the falling piece instead of into it, so no grains vanish when it locks', () => {
    const playfield = new SandPlayfield();
    playfield.lock(pieceAt('O', 3, 17, 0));
    const fallingPiece = [3, 4, 5, 6].map((x) => ({ x, y: 21 }));
    playfield.tick(ONE_SECOND_MS, createRng(1), fallingPiece);
    expect(playfield.collides(fallingPiece)).toBe(false);
    expect(grainCount(playfield)).toBe(4 * 36);
  });

  it('runs a frame of falling sand on a crowded board within one frame', () => {
    const playfield = new SandPlayfield();
    const rng = createRng(7);
    for (let y = 0; y < 14; y += 2) {
      for (let x = -1; x < 9; x += 2) playfield.lock(pieceAt('O', x, y, colorUnlikeNeighbors(x, y)));
    }
    playfield.tick(ONE_FRAME_MS, rng, []);
    expect(grainCount(playfield)).toBe(5040);
    const start = performance.now();
    playfield.tick(ONE_FRAME_MS, rng, []);
    expect(performance.now() - start).toBeLessThan(16);
  });
});
