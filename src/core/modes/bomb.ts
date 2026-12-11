import { collapseColumns, fullRows, removeRows } from '../grid';
import { cellsOf } from '../pieces';
import type { ActivePiece } from '../pieces';
import { CellPlayfield, rowCells, vanishedAt } from '../playfield';
import type { ClearOutcome } from '../playfield';
import { BOARD_HEIGHT, BOARD_WIDTH, PIECE_TYPES } from '../types';
import type { Block, GameEvent, Grid, PieceType, Point, Rng } from '../types';

export const BOMB_CHANCE = 1 / 8;
export const MAX_BLAST = 8;
export const BLAST_POINTS_PER_SQUARE = 25;

const BLOCKS_PER_PIECE = 4;
const BASE_BLAST_PADDING = 2;
const MAX_CLEAR_ROWS = 4;
const SQUARES_PER_LINE = 10;

export function blastSide(rowsThisPiece: number, stuckRows: number): number {
  return Math.min(rowsThisPiece + stuckRows + BASE_BLAST_PADDING, MAX_BLAST);
}

export function blastCells(center: Point, side: number): Point[] {
  const before = side % 2 === 1 ? (side - 1) / 2 : side / 2 - 1;
  const after = side - 1 - before;
  const cells: Point[] = [];
  for (let y = center.y - after; y <= center.y + before; y++) {
    for (let x = center.x - before; x <= center.x + after; x++) {
      if (x >= 0 && x < BOARD_WIDTH && y >= 0 && y < BOARD_HEIGHT) cells.push({ x, y });
    }
  }
  return cells;
}

export function decorateBomb(type: PieceType, rng: Rng): Block[] {
  const color = PIECE_TYPES.indexOf(type);
  const blocks = Array.from({ length: BLOCKS_PER_PIECE }, () => ({ color, bomb: false }));
  if (rng() < BOMB_CHANCE) blocks[Math.floor(rng() * BLOCKS_PER_PIECE)].bomb = true;
  return blocks;
}

const rowHasBomb = (row: (Block | null)[]): boolean => row.some((block) => block?.bomb);

interface Resolution {
  rowsRemoved: number;
  squares: number;
  events: GameEvent[];
}

function bombCentersAfterCollapse(grid: Grid, completed: number[]): Point[] {
  const centers: Point[] = [];
  for (const y of completed) {
    const shift = completed.filter((row) => row > y).length;
    grid[y].forEach((block, x) => {
      if (block?.bomb) centers.push({ x, y: y + shift });
    });
  }
  return centers;
}

function resolvePass(grid: Grid, completed: number[], resolution: Resolution): Grid {
  const stuckRows = fullRows(grid).length - completed.length;
  const side = blastSide(completed.length, stuckRows);
  const queue = bombCentersAfterCollapse(grid, completed);
  resolution.events.push({ type: 'vanish', cells: vanishedAt(grid, rowCells(completed)) });
  const board = removeRows(grid, completed);
  resolution.rowsRemoved += completed.length;
  while (queue.length > 0) {
    const center = queue.shift() as Point;
    resolution.events.push({ type: 'bomb', size: side, center });
    for (const { x, y } of blastCells(center, side)) {
      const block = board[y][x];
      if (block === null) continue;
      board[y][x] = null;
      resolution.squares++;
      if (block.bomb) queue.push({ x, y });
    }
  }
  return collapseColumns(board);
}

function bombRows(grid: Grid): number[] {
  return fullRows(grid).filter((y) => rowHasBomb(grid[y]));
}

export class BombPlayfield extends CellPlayfield {
  lock(piece: ActivePiece): ClearOutcome | null {
    const placed = this.grid.map((row) => [...row]);
    cellsOf(piece).forEach((cell, i) => {
      placed[cell.y][cell.x] = piece.blocks[i];
    });
    const alreadyFull = fullRows(this.grid);
    const completed = fullRows(placed).filter((y) => !alreadyFull.includes(y));
    this.grid = placed;
    if (!completed.some((y) => rowHasBomb(placed[y]))) return null;

    const resolution: Resolution = { rowsRemoved: 0, squares: 0, events: [] };
    let rows = completed;
    while (rows.length > 0) {
      this.grid = resolvePass(this.grid, rows, resolution);
      rows = bombRows(this.grid);
    }
    return outcomeOf(resolution);
  }
}

function outcomeOf({ rowsRemoved, squares, events }: Resolution): ClearOutcome {
  return {
    rows: Math.min(rowsRemoved, MAX_CLEAR_ROWS),
    lineCredit: rowsRemoved + Math.floor(squares / SQUARES_PER_LINE),
    bonus: BLAST_POINTS_PER_SQUARE * squares,
    events,
  };
}
