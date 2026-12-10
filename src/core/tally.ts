import type { ClearOutcome } from './playfield';
import { comboPoints, isBackToBackEligible, levelFor, lineClearPoints } from './scoring';
import type { GameEvent } from './types';

const NO_COMBO = -1;

export class Tally {
  score = 0;
  lines = 0;
  level = levelFor(0);
  combo = NO_COMBO;
  private lastLockedCleared = false;
  private backToBackReady = false;

  constructor(private readonly tracksBackToBack: boolean) {}

  addPoints(points: number): void {
    this.score += points;
  }

  pieceLocked(): void {
    if (!this.lastLockedCleared) this.combo = NO_COMBO;
    this.lastLockedCleared = false;
  }

  credit(outcome: ClearOutcome): GameEvent[] {
    this.creditCombo();
    const backToBack = this.tracksBackToBack && this.backToBackReady;
    this.score += lineClearPoints(outcome.rows, this.level, backToBack) + outcome.bonus * this.level;
    this.trackBackToBack(outcome.rows);
    const clearEvents: GameEvent[] = outcome.rows > 0 ? [{ type: 'clear', rows: outcome.rows }] : [];
    return [...clearEvents, ...outcome.events, ...this.creditLines(outcome.lineCredit)];
  }

  private creditCombo(): void {
    if (this.lastLockedCleared) return;
    this.lastLockedCleared = true;
    this.combo += 1;
    if (this.combo > 0) this.score += comboPoints(this.combo, this.level);
  }

  private trackBackToBack(rows: number): void {
    if (!this.tracksBackToBack || rows === 0) return;
    this.backToBackReady = isBackToBackEligible(rows);
  }

  private creditLines(lineCredit: number): GameEvent[] {
    this.lines += lineCredit;
    const level = levelFor(this.lines);
    if (level <= this.level) return [];
    this.level = level;
    return [{ type: 'levelUp', level }];
  }
}
