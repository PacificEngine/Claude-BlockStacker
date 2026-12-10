import { describe, expect, it } from 'vitest';
import { collapseColumns, createGrid, fullRows, removeRows } from './grid';

const block = (color: number) => ({ color, bomb: false });

describe('grid helpers', () => {
  it('drops the rows above a cleared row by one', () => {
    const g = createGrid();
    g[21] = Array(10).fill(block(0));
    g[20][3] = block(1);
    const r = removeRows(g, fullRows(g));
    expect(r[21][3]).toEqual(block(1));
    expect(r[20].every((c) => c === null)).toBe(true);
  });

  it('lets floating blocks fall to the floor of their column', () => {
    const g = createGrid();
    g[5][2] = block(3);
    expect(collapseColumns(g)[21][2]).toEqual(block(3));
  });
});
