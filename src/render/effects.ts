import type { GameEvent, Point, VanishedCell } from '../core/types';
import type { Rect } from './layout';

export const EFFECT_MS = 400;

const FLASH_MS = 100;
const BURST_GROW_MS = 150;

export type Effect =
  | { kind: 'blink'; startedAt: number; cells: VanishedCell[] }
  | { kind: 'burst'; startedAt: number; center: Point; side: number };

export interface BlinkLook {
  flash: boolean;
  alpha: number;
}

export interface BurstLook {
  scale: number;
  alpha: number;
}

export class Effects {
  private effects: Effect[] = [];

  add(events: GameEvent[], nowMs: number): void {
    for (const event of events) {
      if (event.type === 'vanish') this.effects.push({ kind: 'blink', startedAt: nowMs, cells: event.cells });
      if (event.type === 'bomb') this.effects.push({ kind: 'burst', startedAt: nowMs, center: event.center, side: event.size });
    }
  }

  active(nowMs: number): Effect[] {
    this.effects = this.effects.filter((effect) => nowMs - effect.startedAt < EFFECT_MS);
    return this.effects;
  }

  clear(): void {
    this.effects = [];
  }
}

export function coreOf(area: Rect, ratio: number): Rect {
  const width = area.width * ratio;
  const height = area.height * ratio;
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
}

const easeOut = (t: number): number => 1 - (1 - t) * (1 - t);

export function blinkLook(ageMs: number, reducedMotion: boolean): BlinkLook {
  if (reducedMotion) return { flash: false, alpha: 1 - ageMs / EFFECT_MS };
  const phase = Math.floor(ageMs / FLASH_MS);
  const fading = phase >= 3 ? 1 - (ageMs - 3 * FLASH_MS) / FLASH_MS : 1;
  return { flash: phase % 2 === 0 && phase < 3, alpha: fading };
}

export function burstLook(ageMs: number, reducedMotion: boolean): BurstLook {
  if (reducedMotion) return { scale: 1, alpha: 1 - ageMs / EFFECT_MS };
  if (ageMs < BURST_GROW_MS) return { scale: easeOut(ageMs / BURST_GROW_MS), alpha: 1 };
  return { scale: 1, alpha: 1 - (ageMs - BURST_GROW_MS) / (EFFECT_MS - BURST_GROW_MS) };
}
