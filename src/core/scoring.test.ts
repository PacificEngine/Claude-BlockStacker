import { describe, expect, it } from 'vitest';
import { comboPoints, gravityMs, levelFor, lineClearPoints } from './scoring';

describe('scoring', () => {
  it('pays far more for four rows at once than four singles', () => {
    expect(lineClearPoints(4, 1, false)).toBe(800);
    expect(lineClearPoints(1, 1, false) * 4).toBe(400);
  });

  it('pays 1.5x for a four-row clear right after another', () => {
    expect(lineClearPoints(4, 2, true)).toBe(2400);
  });

  it('scales combos with the combo count and level', () => {
    expect(comboPoints(3, 2)).toBe(300);
  });

  it('levels up every 10 lines', () => {
    expect(levelFor(9)).toBe(1);
    expect(levelFor(10)).toBe(2);
  });

  it('keeps getting faster until pieces drop instantly at level 20', () => {
    expect(gravityMs(2)).toBeLessThan(gravityMs(1));
    expect(gravityMs(20)).toBe(0);
  });
});
