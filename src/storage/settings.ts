import { TUNE_IDS, type TuneId } from '../audio/music-params';
import type { Action } from '../core/types';

export interface KeyValueStore {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export interface Settings {
  themeId: string;
  ghost: boolean;
  autoRepeatDelayMs: number;
  autoRepeatIntervalMs: number;
  bindings: Record<Action, string[]>;
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  musicTracks: TuneId[];
}

export const SETTINGS_KEY = 'stackfall.settings';

const ACTIONS: Action[] = ['left', 'right', 'softDrop', 'hardDrop', 'rotateCW', 'rotateCCW', 'hold', 'pause'];

export const DEFAULT_SETTINGS: Settings = {
  themeId: 'soft-modern',
  ghost: true,
  autoRepeatDelayMs: 130,
  autoRepeatIntervalMs: 10,
  bindings: {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    softDrop: ['ArrowDown'],
    hardDrop: ['Space'],
    rotateCW: ['ArrowUp', 'KeyX'],
    rotateCCW: ['KeyZ', 'ControlLeft'],
    hold: ['KeyC', 'ShiftLeft'],
    pause: ['Escape', 'KeyP'],
  },
  musicVolume: 0.7,
  sfxVolume: 0.8,
  muted: false,
  musicTracks: [...TUNE_IDS],
};

const MAX_AUTO_REPEAT_DELAY_MS = 500;
const MAX_AUTO_REPEAT_INTERVAL_MS = 100;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function numberInRange(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return value >= min && value <= max ? value : fallback;
}

function booleanOr(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function stringList(value: unknown, fallback: string[]): string[] {
  if (!Array.isArray(value)) return fallback;
  return value.every((item) => typeof item === 'string') ? (value as string[]) : fallback;
}

function trackList(value: unknown): TuneId[] {
  if (!Array.isArray(value)) return DEFAULT_SETTINGS.musicTracks;
  const known = TUNE_IDS.filter((id) => value.includes(id));
  return known.length > 0 ? known : DEFAULT_SETTINGS.musicTracks;
}

function mergeBindings(value: unknown): Record<Action, string[]> {
  const source = isRecord(value) ? value : {};
  const bindings = { ...DEFAULT_SETTINGS.bindings };
  for (const action of ACTIONS) bindings[action] = stringList(source[action], DEFAULT_SETTINGS.bindings[action]);
  return bindings;
}

function mergeSettings(raw: Record<string, unknown>): Settings {
  const d = DEFAULT_SETTINGS;
  return {
    themeId: typeof raw.themeId === 'string' && raw.themeId !== '' ? raw.themeId : d.themeId,
    ghost: booleanOr(raw.ghost, d.ghost),
    autoRepeatDelayMs: numberInRange(raw.autoRepeatDelayMs, 0, MAX_AUTO_REPEAT_DELAY_MS, d.autoRepeatDelayMs),
    autoRepeatIntervalMs: numberInRange(raw.autoRepeatIntervalMs, 0, MAX_AUTO_REPEAT_INTERVAL_MS, d.autoRepeatIntervalMs),
    bindings: mergeBindings(raw.bindings),
    musicVolume: numberInRange(raw.musicVolume, 0, 1, d.musicVolume),
    sfxVolume: numberInRange(raw.sfxVolume, 0, 1, d.sfxVolume),
    muted: booleanOr(raw.muted, d.muted),
    musicTracks: trackList(raw.musicTracks),
  };
}

export function loadSettings(store: KeyValueStore): Settings {
  try {
    const parsed: unknown = JSON.parse(store.getItem(SETTINGS_KEY) ?? 'null');
    return isRecord(parsed) ? mergeSettings(parsed) : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(store: KeyValueStore, s: Settings): void {
  try {
    store.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    return;
  }
}
