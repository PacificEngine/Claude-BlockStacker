import type { ModeId } from '../core/types';
import type { KeyValueStore } from './settings';

export interface ScoreEntry {
  name: string;
  score: number;
  timeMs: number;
  lines: number;
  level: number;
  at: number;
}

export type HighScores = Record<ModeId, ScoreEntry[]>;

export const HIGHSCORES_KEY = 'stackfall.highscores';
export const MAX_ENTRIES = 10;
const MAX_NAME_LENGTH = 8;
const MODE_IDS: ModeId[] = ['marathon', 'sprint', 'ultra', 'bomb', 'sand', 'color'];
const NUMBER_FIELDS = ['score', 'timeMs', 'lines', 'level', 'at'] as const;

function emptyHighScores(): HighScores {
  return { marathon: [], sprint: [], ultra: [], bomb: [], sand: [], color: [] };
}

function isScoreEntry(value: unknown): value is ScoreEntry {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  const { name } = candidate;
  if (typeof name !== 'string' || name.length < 1 || name.length > MAX_NAME_LENGTH) return false;
  return NUMBER_FIELDS.every((field) => Number.isFinite(candidate[field]));
}

function compareEntries(mode: ModeId, a: ScoreEntry, b: ScoreEntry): number {
  const primary = mode === 'sprint' ? a.timeMs - b.timeMs : b.score - a.score;
  return primary !== 0 ? primary : a.at - b.at;
}

function rankedTop(mode: ModeId, entries: ScoreEntry[]): ScoreEntry[] {
  return [...entries].sort((a, b) => compareEntries(mode, a, b)).slice(0, MAX_ENTRIES);
}

export function loadHighScores(store: KeyValueStore): HighScores {
  const scores = emptyHighScores();
  try {
    const parsed: unknown = JSON.parse(store.getItem(HIGHSCORES_KEY) ?? 'null');
    if (typeof parsed !== 'object' || parsed === null) return scores;
    const raw = parsed as Record<string, unknown>;
    for (const mode of MODE_IDS) {
      const list = raw[mode];
      if (Array.isArray(list)) scores[mode] = rankedTop(mode, list.filter(isScoreEntry));
    }
  } catch {
    return emptyHighScores();
  }
  return scores;
}

export function rankOf(scores: HighScores, mode: ModeId, entry: ScoreEntry): number | null {
  const rank = scores[mode].filter((existing) => compareEntries(mode, existing, entry) <= 0).length;
  return rank < MAX_ENTRIES ? rank : null;
}

export function addScore(scores: HighScores, mode: ModeId, entry: ScoreEntry): HighScores {
  return { ...scores, [mode]: rankedTop(mode, [...scores[mode], entry]) };
}

export function saveHighScores(store: KeyValueStore, s: HighScores): void {
  try {
    store.setItem(HIGHSCORES_KEY, JSON.stringify(s));
  } catch {
    return;
  }
}
