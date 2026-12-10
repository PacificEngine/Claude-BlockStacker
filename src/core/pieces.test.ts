import { describe, expect, it } from 'vitest';
import { cellsOf, spawnPiece, tryMove, tryRotate } from './pieces';
import { HIDDEN_ROWS, PIECE_TYPES } from './types';
import type { Point } from './types';

const blocks4 = () => Array.from({ length: 4 }, () => ({ color: 0, bomb: false }));
const free = () => false;
const wall = (cells: Point[]) => cells.some((c) => c.x < 0 || c.x >= 10 || c.y >= 22);

describe('pieces', () => {
  it('turns a T piece clockwise in place when there is room', () => {
    const t = tryRotate({ ...spawnPiece('T', blocks4()), y: 10 }, 1, free)!;
    expect(t.rotation).toBe(1);
    expect(t.x).toBe(3);
  });

  it('nudges a vertical I piece off the right wall so the rotation still happens', () => {
    const i = { ...spawnPiece('I', blocks4()), rotation: 1 as const, x: 7, y: 10 };
    const r = tryRotate(i, 1, wall)!;
    expect(r).not.toBeNull();
    expect(cellsOf(r).every((c) => c.x < 10)).toBe(true);
  });

  it('turns an O piece in place so it never drifts, carrying each square around the corners', () => {
    const key = (c: Point) => `${c.x},${c.y}`;
    let o = { ...spawnPiece('O', blocks4()), y: 10 };
    const footprint = cellsOf(o).map(key).sort();
    const firstSquares = [key(cellsOf(o)[0])];
    for (let turn = 0; turn < 4; turn++) {
      o = tryRotate(o, 1, wall)!;
      expect(cellsOf(o).map(key).sort()).toEqual(footprint);
      firstSquares.push(key(cellsOf(o)[0]));
    }
    expect(new Set(firstSquares).size).toBe(4);
  });

  it('refuses the rotation when every kick is blocked', () => {
    expect(tryRotate({ ...spawnPiece('L', blocks4()), y: 10 }, 1, () => true)).toBeNull();
  });

  it('refuses a move into a wall without changing the piece', () => {
    const piece = { ...spawnPiece('O', blocks4()), x: -1 };
    expect(tryMove(piece, -1, 0, wall)).toBeNull();
    expect(piece.x).toBe(-1);
  });

  it("shows every new piece's lowest row in the first visible row", () => {
    for (const type of PIECE_TYPES) {
      expect(Math.max(...cellsOf(spawnPiece(type, blocks4())).map((c) => c.y))).toBe(HIDDEN_ROWS);
    }
  });
});
