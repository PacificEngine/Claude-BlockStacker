import { describe, expect, it } from 'vitest';
import { addScore, loadHighScores, rankOf, saveHighScores, type ScoreEntry } from './highscores';
import type { KeyValueStore } from './settings';

const entry = (timeMs: number, at: number): ScoreEntry => ({ name: 'AAA', score: 0, timeMs, lines: 40, level: 5, at });

describe('high scores', () => {
  it('ranks sprint by fastest time and keeps only the top 10', () => {
    let scores = loadHighScores({ getItem: () => null, setItem: () => undefined });
    for (let i = 0; i < 10; i++) scores = addScore(scores, 'sprint', entry(60000 + i * 1000, i));
    expect(rankOf(scores, 'sprint', entry(70000, 99))).toBeNull();
    expect(rankOf(scores, 'sprint', entry(30000, 99))).toBe(0);
    scores = addScore(scores, 'sprint', entry(30000, 99));
    expect(scores.sprint).toHaveLength(10);
    expect(scores.sprint[0].timeMs).toBe(30000);
    expect(scores.sprint.at(-1)?.timeMs).toBe(68000);
  });

  it('drops malformed entries when loading saved scores', () => {
    const data = new Map<string, string>();
    const store: KeyValueStore = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
    const good = { ...entry(1, 1), score: 500 };
    data.set('stackfall.highscores', JSON.stringify({ marathon: [good, { ...good, name: '' }, 'x'] }));
    const loaded = loadHighScores(store);
    saveHighScores(store, loaded);
    expect(loaded.marathon).toEqual([good]);
    expect(loaded.ultra).toEqual([]);
  });
});
