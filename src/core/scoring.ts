const LINE_CLEAR_BASE_POINTS: Record<number, number> = { 1: 100, 2: 300, 3: 500, 4: 800 };
const BACK_TO_BACK_ROWS = 4;
const BACK_TO_BACK_MULTIPLIER = 1.5;
const COMBO_BASE_POINTS = 50;
const LINES_PER_LEVEL = 10;
const INSTANT_GRAVITY_LEVEL = 20;
const BASE_GRAVITY_MS = 1000;
const GRAVITY_BASE = 0.8;
const GRAVITY_STEP = 0.007;

export function lineClearPoints(rows: number, level: number, backToBack: boolean): number {
  const base = (LINE_CLEAR_BASE_POINTS[rows] ?? 0) * level;
  if (rows === BACK_TO_BACK_ROWS && backToBack) return base * BACK_TO_BACK_MULTIPLIER;
  return base;
}

export function isBackToBackEligible(rows: number): boolean {
  return rows === BACK_TO_BACK_ROWS;
}

export function comboPoints(combo: number, level: number): number {
  return COMBO_BASE_POINTS * combo * level;
}

export function levelFor(lines: number): number {
  return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

export function gravityMs(level: number): number {
  if (level >= INSTANT_GRAVITY_LEVEL) return 0;
  return BASE_GRAVITY_MS * (GRAVITY_BASE - (level - 1) * GRAVITY_STEP) ** (level - 1);
}
