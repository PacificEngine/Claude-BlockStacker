import type { ModeId } from '../core/types';

export const TUNE_IDS = ['classic', 'bomb', 'sand', 'color', 'tide', 'overdrive', 'lantern'] as const;
export type TuneId = (typeof TUNE_IDS)[number];

export interface MusicParams {
  bpm: number;
  layers: number;
  transpose: number;
}

const LEVEL_FOR_FULL_INTENSITY = 15;
const PROGRESS_MODE_START_INTENSITY = 0.4;
const SPRINT_GOAL_LINES = 40;
const ULTRA_LIMIT_MS = 180000;
const BASE_BPM = 120;
const BPM_RANGE = 60;
const LAYER_SCALE = 4.999;
const KEY_STEPS = 3;
const SEMITONES_PER_KEY_STEP = 2;

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function progressIntensity(progress: number): number {
  return PROGRESS_MODE_START_INTENSITY + (1 - PROGRESS_MODE_START_INTENSITY) * clamp01(progress);
}

export function musicIntensity(mode: ModeId, level: number, lines: number, elapsedMs: number): number {
  if (mode === 'sprint') return progressIntensity(lines / SPRINT_GOAL_LINES);
  if (mode === 'ultra') return progressIntensity(elapsedMs / ULTRA_LIMIT_MS);
  return clamp01((level - 1) / (LEVEL_FOR_FULL_INTENSITY - 1));
}

export function musicParams(intensity: number): MusicParams {
  const i = clamp01(intensity);
  return {
    bpm: Math.round(BASE_BPM + BPM_RANGE * i),
    layers: 1 + Math.floor(i * LAYER_SCALE),
    transpose: SEMITONES_PER_KEY_STEP * Math.floor(i * KEY_STEPS),
  };
}
