import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, loadSettings, saveSettings, type KeyValueStore } from './settings';

function memoryStore(initial: Record<string, string> = {}): KeyValueStore {
  const data = new Map(Object.entries(initial));
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

describe('settings storage', () => {
  it.each(['{not json', '{"ghost":"yes"}', '{"musicTracks":[]}', '{"musicTracks":["kazoo"]}'])('falls back to defaults when stored settings are corrupt (%s)', (raw) => {
    expect(loadSettings(memoryStore({ 'stackfall.settings': raw }))).toEqual(DEFAULT_SETTINGS);
  });

  it('remembers settings across a reload', () => {
    const store = memoryStore();
    const changed = { ...DEFAULT_SETTINGS, ghost: false, autoRepeatDelayMs: 200, musicTracks: ['sand' as const] };
    saveSettings(store, changed);
    expect(loadSettings(store)).toEqual(changed);
  });
});
