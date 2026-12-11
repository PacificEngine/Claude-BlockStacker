import { gravityMs } from './scoring';

export type Direction = 'left' | 'right';
export type RepeatStep = 'shift' | 'slide';

const TIME_EPSILON_MS = 1e-6;
const LOCK_DELAY_MS = 500;
const MAX_LOCK_RESETS = 15;
const SOFT_DROP_FASTEST_MS = 1000 / 60;
const SOFT_DROP_SPEEDUP = 20;

export const isDue = (remainingMs: number): boolean => remainingMs <= TIME_EPSILON_MS;

export class AutoRepeat {
  private held: Direction[] = [];
  private untilRepeatMs = 0;
  private sliding = false;

  constructor(
    private readonly delayMs: number,
    private readonly intervalMs: number,
  ) {}

  get direction(): Direction | null {
    return this.held.at(-1) ?? null;
  }

  get slidingToWall(): boolean {
    return this.sliding && this.direction !== null;
  }

  press(direction: Direction): boolean {
    if (this.held.includes(direction)) return false;
    this.held.push(direction);
    this.restart();
    return true;
  }

  release(direction: Direction): Direction | null {
    const wasLeading = this.direction === direction;
    this.held = this.held.filter((held) => held !== direction);
    const fallback = this.direction;
    if (!wasLeading || !fallback) return null;
    this.restart();
    return fallback;
  }

  msUntilRepeat(): number {
    return this.counting() ? this.untilRepeatMs : Infinity;
  }

  elapse(ms: number): void {
    if (this.counting()) this.untilRepeatMs -= ms;
  }

  charge(ms: number): void {
    if (this.counting()) this.untilRepeatMs = Math.max(0, this.untilRepeatMs - ms);
  }

  takeDue(): RepeatStep | null {
    if (!this.counting() || !isDue(this.untilRepeatMs)) return null;
    if (this.intervalMs === 0) {
      this.sliding = true;
      return 'slide';
    }
    this.untilRepeatMs += this.intervalMs;
    return 'shift';
  }

  private counting(): boolean {
    return this.direction !== null && !this.sliding;
  }

  private restart(): void {
    this.untilRepeatMs = this.delayMs;
    this.sliding = false;
  }
}

export class LockDelay {
  private remainingMs = LOCK_DELAY_MS;
  private resets = 0;
  private lowestY = 0;

  get msRemaining(): number {
    return this.remainingMs;
  }

  get due(): boolean {
    return isDue(this.remainingMs);
  }

  restart(y: number): void {
    this.remainingMs = LOCK_DELAY_MS;
    this.resets = 0;
    this.lowestY = y;
  }

  elapse(ms: number): void {
    this.remainingMs -= ms;
  }

  grantReset(): void {
    if (this.resets >= MAX_LOCK_RESETS) return;
    this.resets++;
    this.remainingMs = LOCK_DELAY_MS;
  }

  reachRow(y: number): boolean {
    if (y <= this.lowestY) return false;
    this.lowestY = y;
    this.remainingMs = LOCK_DELAY_MS;
    return true;
  }
}

export class Gravity {
  private untilDropMs = Infinity;
  private soft = false;

  get softDropping(): boolean {
    return this.soft;
  }

  isInstant(level: number): boolean {
    return this.intervalMs(level) === 0;
  }

  msUntilDrop(): number {
    return this.untilDropMs;
  }

  elapse(ms: number): void {
    this.untilDropMs -= ms;
  }

  restart(level: number): void {
    const interval = this.intervalMs(level);
    this.untilDropMs = interval === 0 ? Infinity : interval;
  }

  quicken(level: number): void {
    const interval = this.intervalMs(level);
    this.untilDropMs = interval === 0 ? Infinity : Math.min(this.untilDropMs, interval);
  }

  pressSoftDrop(level: number): void {
    this.soft = true;
    this.quicken(level);
  }

  releaseSoftDrop(level: number): void {
    if (!this.soft) return;
    this.soft = false;
    this.restart(level);
  }

  takeDue(level: number): boolean {
    if (!isDue(this.untilDropMs)) return false;
    this.untilDropMs += this.intervalMs(level);
    return true;
  }

  private intervalMs(level: number): number {
    const normal = gravityMs(level);
    if (!this.soft) return normal;
    return Math.min(normal, Math.max(normal / SOFT_DROP_SPEEDUP, SOFT_DROP_FASTEST_MS));
  }
}
