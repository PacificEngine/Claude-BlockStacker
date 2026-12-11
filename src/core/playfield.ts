import { createGrid, fullRows, removeRows } from './grid';
import { cellsOf } from './pieces';
import type { ActivePiece } from './pieces';
import { BOARD_HEIGHT, BOARD_WIDTH } from './types';
import type { GameEvent, Grid, Point, Rng, VanishedCell } from './types';

export interface ClearOutcome {
  rows: number;
  lineCredit: number;
  bonus: number;
  events: GameEvent[];
}

export type PlayfieldView =
  | { kind: 'cells'; grid: Grid }
  | { kind: 'sand'; grains: Uint8Array; width: number; height: number };

export interface Playfield {
  collides(cells: Point[]): boolean;
  lock(piece: ActivePiece): ClearOutcome | null;
  tick(dtMs: number, rng: Rng, solid: Point[]): ClearOutcome | null;
  view(): PlayfieldView;
}

export function vanishedAt(grid: Grid, cells: Point[]): VanishedCell[] {
  const vanished: VanishedCell[] = [];
  for (const { x, y } of cells) {
    const block = grid[y][x];
    if (block) vanished.push({ x, y, color: block.color });
  }
  return vanished;
}

export function vanishEvent(grid: Grid, cells: Point[]): GameEvent {
  const board = grid.map((row) => [...row]);
  for (const { x, y } of cells) board[y][x] = null;
  return { type: 'vanish', cells: vanishedAt(grid, cells), board };
}

export function rowCells(rows: number[]): Point[] {
  return [...rows].sort((a, b) => a - b).flatMap((y) => Array.from({ length: BOARD_WIDTH }, (_, x) => ({ x, y })));
}

const outOfBounds = (cell: Point): boolean =>
  cell.x < 0 || cell.x >= BOARD_WIDTH || cell.y < 0 || cell.y >= BOARD_HEIGHT;

export class CellPlayfield implements Playfield {
  constructor(protected grid: Grid = createGrid()) {}

  collides(cells: Point[]): boolean {
    return cells.some((cell) => outOfBounds(cell) || this.grid[cell.y][cell.x] !== null);
  }

  lock(piece: ActivePiece): ClearOutcome | null {
    const placed = this.grid.map((row) => [...row]);
    cellsOf(piece).forEach((cell, i) => {
      placed[cell.y][cell.x] = piece.blocks[i];
    });
    const completed = fullRows(placed);
    this.grid = removeRows(placed, completed);
    if (completed.length === 0) return null;
    const events: GameEvent[] = [vanishEvent(placed, rowCells(completed))];
    return { rows: completed.length, lineCredit: completed.length, bonus: 0, events };
  }

  tick(): ClearOutcome | null {
    return null;
  }

  view(): PlayfieldView {
    return { kind: 'cells', grid: this.grid };
  }
}
