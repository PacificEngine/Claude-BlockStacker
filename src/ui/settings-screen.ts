import { TUNE_IDS } from '../audio/music-params';
import { TUNES } from '../audio/tunes';
import type { Action } from '../core/types';
import { THEMES } from '../render/theme';
import { DEFAULT_SETTINGS } from '../storage/settings';
import type { Settings } from '../storage/settings';
import { button, buttonRow, el, heading } from './dom';
import type { Screen } from './screens';

type Bindings = Settings['bindings'];
type BindMode = 'replace' | 'add';

export interface SettingsActions {
  change(next: Settings): void;
  back(): void;
}

export interface SettingsScreen extends Screen {
  sync(settings: Settings): void;
}

const ACTION_LABELS: [Action, string][] = [
  ['left', 'Move left'],
  ['right', 'Move right'],
  ['softDrop', 'Soft drop'],
  ['hardDrop', 'Hard drop'],
  ['rotateCW', 'Rotate clockwise'],
  ['rotateCCW', 'Rotate counter-clockwise'],
  ['hold', 'Hold'],
  ['pause', 'Pause'],
];

const MAX_AUTO_REPEAT_DELAY_MS = 300;
const MAX_AUTO_REPEAT_INTERVAL_MS = 50;
const PERCENT = 100;
const CANCEL_CODE = 'Escape';
const CAPTURE_PROMPT = 'Press a key…';

function keyLabel(code: string): string {
  const single = /^(?:Key|Digit)(.)$/.exec(code);
  if (single) return single[1];
  const arrow = /^Arrow(.+)$/.exec(code);
  if (arrow) return `${arrow[1]} arrow`;
  return code.replace(/([a-z])([A-Z])/g, (_, before: string, after: string) => `${before} ${after.toLowerCase()}`);
}

function withKey(bindings: Bindings, action: Action, code: string, mode: BindMode): Bindings {
  const next = { ...bindings };
  for (const [other] of ACTION_LABELS) next[other] = bindings[other].filter((bound) => bound !== code);
  next[action] = mode === 'replace' ? [code] : [...next[action], code];
  return next;
}

function setting(label: string, control: HTMLElement, readout?: HTMLElement): HTMLLabelElement {
  const row = el('label', 'setting');
  row.append(el('span', 'setting-label', label), control);
  if (readout) row.append(readout);
  return row;
}

function range(max: number): HTMLInputElement {
  const input = el('input');
  input.type = 'range';
  input.min = '0';
  input.max = `${max}`;
  input.step = '1';
  return input;
}

function checkbox(): HTMLInputElement {
  const input = el('input');
  input.type = 'checkbox';
  return input;
}

export function settingsScreen(initial: Settings, actions: SettingsActions): SettingsScreen {
  let current = initial;
  let stopCapture: (() => void) | null = null;
  const refreshers: (() => void)[] = [];

  const refresh = (): void => refreshers.forEach((refreshControl) => refreshControl());
  const update = (patch: Partial<Settings>): void => {
    current = { ...current, ...patch };
    actions.change(current);
    refresh();
  };

  const theme = el('select');
  for (const option of THEMES) theme.append(new Option(option.name, option.id));
  theme.addEventListener('change', () => update({ themeId: theme.value }));
  refreshers.push(() => (theme.value = current.themeId));

  const ghost = checkbox();
  ghost.addEventListener('change', () => update({ ghost: ghost.checked }));
  refreshers.push(() => (ghost.checked = current.ghost));

  const timingSlider = (key: 'autoRepeatDelayMs' | 'autoRepeatIntervalMs', max: number, label: string): HTMLLabelElement => {
    const input = range(max);
    const readout = el('output', 'readout');
    input.addEventListener('input', () => update({ [key]: Number(input.value) }));
    refreshers.push(() => {
      input.value = `${current[key]}`;
      readout.textContent = `${current[key]} ms`;
    });
    return setting(label, input, readout);
  };

  const volumeSlider = (key: 'musicVolume' | 'sfxVolume', label: string): HTMLLabelElement => {
    const input = range(PERCENT);
    const readout = el('output', 'readout');
    input.addEventListener('input', () => update({ [key]: Number(input.value) / PERCENT }));
    refreshers.push(() => {
      const percent = Math.round(current[key] * PERCENT);
      input.value = `${percent}`;
      readout.textContent = `${percent}%`;
    });
    return setting(label, input, readout);
  };

  const mute = checkbox();
  mute.addEventListener('change', () => update({ muted: mute.checked }));
  refreshers.push(() => (mute.checked = current.muted));

  const trackRows = TUNE_IDS.map((id) => {
    const enabled = checkbox();
    enabled.addEventListener('change', () => {
      const musicTracks = TUNE_IDS.filter((track) => (track === id ? enabled.checked : current.musicTracks.includes(track)));
      update({ musicTracks });
    });
    refreshers.push(() => {
      enabled.checked = current.musicTracks.includes(id);
      enabled.disabled = enabled.checked && current.musicTracks.length === 1;
    });
    return setting(TUNES[id].name, enabled);
  });

  const capture = (action: Action, mode: BindMode, trigger: HTMLButtonElement): void => {
    stopCapture?.();
    const idleLabel = trigger.textContent ?? '';
    trigger.textContent = CAPTURE_PROMPT;
    const onKey = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat) return;
      finish();
      if (event.code !== CANCEL_CODE) update({ bindings: withKey(current.bindings, action, event.code, mode) });
    };
    const finish = (): void => {
      window.removeEventListener('keydown', onKey, true);
      trigger.textContent = idleLabel;
      stopCapture = null;
    };
    window.addEventListener('keydown', onKey, true);
    stopCapture = finish;
  };

  const keyRows = el('div', 'bindings');
  for (const [action, label] of ACTION_LABELS) {
    const keys = el('span', 'binding-keys');
    refreshers.push(() => (keys.textContent = current.bindings[action].map(keyLabel).join(', ') || 'None'));
    const change: HTMLButtonElement = button('Change', () => capture(action, 'replace', change), 'button button-small');
    const add: HTMLButtonElement = button('Add key', () => capture(action, 'add', add), 'button button-small');
    const row = el('div', 'binding');
    row.append(el('span', 'setting-label', label), keys, change, add);
    keyRows.append(row);
  }
  const resetKeys = button('Reset keys to defaults', () => update({ bindings: DEFAULT_SETTINGS.bindings }));

  const back = button('Back', () => {
    stopCapture?.();
    actions.back();
  });

  const panel = el('div', 'panel settings');
  panel.append(
    heading('Settings'),
    el('h3', 'section-title', 'Look'),
    setting('Theme', theme),
    setting('Ghost piece', ghost),
    el('h3', 'section-title', 'Controls'),
    timingSlider('autoRepeatDelayMs', MAX_AUTO_REPEAT_DELAY_MS, 'Auto-repeat delay'),
    timingSlider('autoRepeatIntervalMs', MAX_AUTO_REPEAT_INTERVAL_MS, 'Repeat interval'),
    keyRows,
    buttonRow(resetKeys),
    el('h3', 'section-title', 'Sound'),
    volumeSlider('musicVolume', 'Music volume'),
    volumeSlider('sfxVolume', 'Sound effects volume'),
    setting('Mute', mute),
    el('h3', 'section-title', 'Music tracks'),
    ...trackRows,
    buttonRow(back),
  );
  refresh();

  return {
    panel,
    focus: theme,
    sync(settings: Settings): void {
      current = settings;
      refresh();
    },
  };
}
