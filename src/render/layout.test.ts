import { describe, expect, it } from 'vitest';
import { computeLayout } from './layout';
import type { Rect } from './layout';

const insideViewport = (rect: Rect, width: number, height: number): boolean =>
  rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= width && rect.y + rect.height <= height;

describe('computeLayout', () => {
  it('fits the board and panel inside any viewport, stacking them on a tall screen', () => {
    const wide = computeLayout(1280, 800);
    expect(Number.isInteger(wide.cell)).toBe(true);
    expect(wide.board).toMatchObject({ width: 10 * wide.cell, height: 20 * wide.cell });
    expect(wide.panel.x).toBeGreaterThanOrEqual(wide.board.x + wide.board.width);
    expect([wide.board, wide.panel].every((r) => insideViewport(r, 1280, 800))).toBe(true);

    const tall = computeLayout(390, 844);
    expect(tall.panel.y + tall.panel.height).toBeLessThanOrEqual(tall.board.y);
    expect([tall.board, tall.panel].every((r) => insideViewport(r, 390, 844))).toBe(true);
  });

  it('keeps the board clear of the touch buttons upright and sideways', () => {
    const reserve = { top: 56, bottom: 176, sides: 176 };
    const upright = computeLayout(390, 844, reserve);
    expect(upright.panel.y).toBeGreaterThanOrEqual(56);
    expect(upright.board.y + upright.board.height).toBeLessThanOrEqual(844 - 176);
    const sideways = computeLayout(844, 390, reserve);
    expect(sideways.board.x).toBeGreaterThanOrEqual(176);
    expect(sideways.panel.x + sideways.panel.width).toBeLessThanOrEqual(844 - 176);
  });
});
