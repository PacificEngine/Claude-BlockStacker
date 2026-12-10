import { BOARD_HEIGHT, BOARD_WIDTH } from './types';
import type { Block, Grid } from './types';

const emptyRow = (): (Block | null)[] => Array<Block | null>(BOARD_WIDTH).fill(null);

export function createGrid(): Grid {
  return Array.from({ length: BOARD_HEIGHT }, emptyRow);
}

export function fullRows(grid: Grid): number[] {
  const rows: number[] = [];
  grid.forEach((row, y) => {
    if (row.every((cell) => cell !== null)) rows.push(y);
  });
  return rows;
}

export function removeRows(grid: Grid, rows: number[]): Grid {
  const kept = grid.filter((_, y) => !rows.includes(y)).map((row) => [...row]);
  const added = Array.from({ length: grid.length - kept.length }, emptyRow);
  return [...added, ...kept];
}

export function collapseColumns(grid: Grid): Grid {
  const result = createGrid();
  for (let x = 0; x < BOARD_WIDTH; x++) {
    let writeY = BOARD_HEIGHT - 1;
    for (let y = BOARD_HEIGHT - 1; y >= 0; y--) {
      const cell = grid[y][x];
      if (cell === null) continue;
      result[writeY][x] = cell;
      writeY--;
    }
  }
  return result;
}
