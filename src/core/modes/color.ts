import { collapseColumns, fullRows, removeRows } from '../grid';
import { cellsOf } from '../pieces';
import type { ActivePiece } from '../pieces';
import { CellPlayfield, rowCells, vanishEvent } from '../playfield';
import type { ClearOutcome } from '../playfield';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../types';
import type { Block, GameEvent, Grid, PieceType, Point, Rng } from '../types';

export const MATCH_COLORS = 4;
export const MIN_GROUP = 4;
export const POP_POINTS_PER_SQUARE = 10;

const BLOCKS_PER_PIECE = 4;
const MAX_CLEAR_ROWS = 4;
const SQUARES_PER_LINE = 10;
const NEIGHBORS: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

export function decorateColor(_type: PieceType, rng: Rng): Block[] {
  return Array.from({ length: BLOCKS_PER_PIECE }, () => ({
    color: Math.floor(rng() * MATCH_COLORS),
    bomb: false,
  }));
}

const byPosition = (a: Point, b: Point): number => a.y - b.y || a.x - b.x;

function rowBeforeRemoval(removed: number[]): (cell: Point) => Point {
  const kept = Array.from({ length: BOARD_HEIGHT }, (_, y) => y).filter((y) => !removed.includes(y));
  return ({ x, y }) => ({ x, y: kept[y - removed.length] });
}

function colorGroups(grid: Grid): Point[][] {
  const seen = grid.map((row) => row.map(() => false));
  const groups: Point[][] = [];
  for (let y = 0; y < BOARD_HEIGHT; y++) {
    for (let x = 0; x < BOARD_WIDTH; x++) {
      const start = grid[y][x];
      if (start === null || seen[y][x]) continue;
      seen[y][x] = true;
      const group: Point[] = [];
      const stack: Point[] = [{ x, y }];
      while (stack.length > 0) {
        const cell = stack.pop() as Point;
        group.push(cell);
        for (const step of NEIGHBORS) {
          const nx = cell.x + step.x;
          const ny = cell.y + step.y;
          if (nx < 0 || nx >= BOARD_WIDTH || ny < 0 || ny >= BOARD_HEIGHT) continue;
          if (seen[ny][nx] || grid[ny][nx]?.color !== start.color) continue;
          seen[ny][nx] = true;
          stack.push({ x: nx, y: ny });
        }
      }
      if (group.length >= MIN_GROUP) groups.push(group);
    }
  }
  return groups;
}

export class ColorPlayfield extends CellPlayfield {
  private carriedSquares = 0;

  lock(piece: ActivePiece): ClearOutcome | null {
    let board = this.grid.map((row) => [...row]);
    cellsOf(piece).forEach((cell, i) => {
      board[cell.y][cell.x] = piece.blocks[i];
    });

    let firstPassRows = 0;
    let rowsRemoved = 0;
    let poppedSquares = 0;
    let bonus = 0;
    const events: GameEvent[] = [];

    for (let chain = 1; ; chain++) {
      const completed = fullRows(board);
      const before = board;
      board = removeRows(board, completed);
      const groups = colorGroups(board);
      if (completed.length === 0 && groups.length === 0) break;
      const popped = groups.flat().map(rowBeforeRemoval(completed)).sort(byPosition);
      events.push(vanishEvent(before, [...rowCells(completed), ...popped]));
      if (chain === 1) firstPassRows = completed.length;
      rowsRemoved += completed.length;
      for (const group of groups) {
        for (const { x, y } of group) board[y][x] = null;
        poppedSquares += group.length;
        bonus += POP_POINTS_PER_SQUARE * group.length * chain;
        events.push({ type: 'colorPop', chain });
      }
      board = collapseColumns(board);
    }

    this.grid = board;
    if (rowsRemoved === 0 && poppedSquares === 0) return null;
    const squares = this.carriedSquares + poppedSquares;
    this.carriedSquares = squares % SQUARES_PER_LINE;
    return {
      rows: Math.min(firstPassRows, MAX_CLEAR_ROWS),
      lineCredit: rowsRemoved + Math.floor(squares / SQUARES_PER_LINE),
      bonus,
      events,
    };
  }
}
