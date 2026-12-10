import { BOARD_WIDTH, VISIBLE_ROWS } from '../core/types';

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Layout {
  cell: number;
  board: Rect;
  panel: Rect;
}

const SIDE_PANEL_COLUMNS = 6;
const STACKED_PANEL_ROWS = 4;
const GAP_CELLS = 1;
const MARGIN_CELLS = 1;

const largestCell = (width: number, height: number, columns: number, rows: number): number =>
  Math.max(0, Math.floor(Math.min(width / (columns + 2 * MARGIN_CELLS), height / (rows + 2 * MARGIN_CELLS))));

const centeredOrigin = (available: number, used: number): number => Math.floor((available - used) / 2);

function sideBySide(width: number, height: number): Layout {
  const columns = BOARD_WIDTH + GAP_CELLS + SIDE_PANEL_COLUMNS;
  const cell = largestCell(width, height, columns, VISIBLE_ROWS);
  const x = centeredOrigin(width, columns * cell);
  const y = centeredOrigin(height, VISIBLE_ROWS * cell);
  return {
    cell,
    board: { x, y, width: BOARD_WIDTH * cell, height: VISIBLE_ROWS * cell },
    panel: {
      x: x + (BOARD_WIDTH + GAP_CELLS) * cell,
      y,
      width: SIDE_PANEL_COLUMNS * cell,
      height: VISIBLE_ROWS * cell,
    },
  };
}

function stacked(width: number, height: number): Layout {
  const rows = STACKED_PANEL_ROWS + GAP_CELLS + VISIBLE_ROWS;
  const cell = largestCell(width, height, BOARD_WIDTH, rows);
  const x = centeredOrigin(width, BOARD_WIDTH * cell);
  const y = centeredOrigin(height, rows * cell);
  return {
    cell,
    panel: { x, y, width: BOARD_WIDTH * cell, height: STACKED_PANEL_ROWS * cell },
    board: {
      x,
      y: y + (STACKED_PANEL_ROWS + GAP_CELLS) * cell,
      width: BOARD_WIDTH * cell,
      height: VISIBLE_ROWS * cell,
    },
  };
}

export function computeLayout(width: number, height: number): Layout {
  return height > width ? stacked(width, height) : sideBySide(width, height);
}
