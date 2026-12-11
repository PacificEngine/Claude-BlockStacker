import { CLEAR_MS } from '../core/game';
import type { GameEvent, Point } from '../core/types';
import type { Rect } from './layout';

export const BURST_MS = 400;

const BLINK_PHASE_MS = CLEAR_MS / 4;
const BURST_GROW_MS = 150;

export interface Burst {
  startedAt: number;
  center: Point;
  side: number;
}

export interface BlinkLook {
  flash: boolean;
  alpha: number;
}

export interface BurstLook {
  scale: number;
  alpha: number;
}

export class Effects {
  private bursts: Burst[] = [];

  add(events: GameEvent[], nowMs: number): void {
    for (const event of events) {
      if (event.type === 'bomb') this.bursts.push({ startedAt: nowMs, center: event.center, side: event.size });
    }
  }

  active(nowMs: number): Burst[] {
    if (this.bursts.some((burst) => nowMs - burst.startedAt >= BURST_MS)) {
      this.bursts = this.bursts.filter((burst) => nowMs - burst.startedAt < BURST_MS);
    }
    return this.bursts;
  }

  clear(): void {
    this.bursts = [];
  }
}

export function coreOf(area: Rect, ratio: number): Rect {
  const width = area.width * ratio;
  const height = area.height * ratio;
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
}

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

export function blinkLook(ageMs: number, reducedMotion: boolean): BlinkLook {
  if (reducedMotion) return { flash: false, alpha: 1 - ageMs / CLEAR_MS };
  return { flash: Math.floor(ageMs / BLINK_PHASE_MS) % 2 === 0, alpha: 1 };
}

export function burstLook(ageMs: number, reducedMotion: boolean): BurstLook {
  if (reducedMotion) return { scale: 1, alpha: 1 - ageMs / BURST_MS };
  if (ageMs < BURST_GROW_MS) return { scale: easeOut(ageMs / BURST_GROW_MS), alpha: 1 };
  return { scale: 1, alpha: 1 - (ageMs - BURST_GROW_MS) / (BURST_MS - BURST_GROW_MS) };
}
