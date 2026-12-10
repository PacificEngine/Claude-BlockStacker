import type { GameEvent } from '../core/types';
import { midiToFrequency, type NoiseOptions, type Synth, type ToneOptions, type Wave } from './synth';

type ToneShape = Omit<ToneOptions, 'start' | 'bus'>;
type NoiseShape = Omit<NoiseOptions, 'start' | 'bus'>;
type Recipe = { delay: number } & ({ tone: ToneShape } | { noise: NoiseShape });

interface Phrase {
  wave: Wave;
  notes: readonly number[];
  spacing: number;
  noteSeconds: number;
  lastNoteSeconds: number;
  volume: number;
}

const MOVE: Recipe[] = [{ delay: 0, tone: { wave: 'pulse12', frequency: 880, duration: 0.012, volume: 0.025 } }];

const ROTATE: Recipe[] = [
  { delay: 0, tone: { wave: 'pulse25', frequency: 620, endFrequency: 930, duration: 0.035, volume: 0.05 } },
];

const LOCK: Recipe[] = [
  { delay: 0, tone: { wave: 'triangle', frequency: 220, endFrequency: 110, duration: 0.06, volume: 0.16 } },
  { delay: 0, noise: { duration: 0.03, volume: 0.05, filter: 'lowpass', frequency: 900 } },
];

const HARD_DROP: Recipe[] = [
  { delay: 0, tone: { wave: 'triangle', frequency: 320, endFrequency: 55, duration: 0.12, volume: 0.24 } },
  { delay: 0, noise: { duration: 0.08, volume: 0.1, filter: 'lowpass', frequency: 1400 } },
];

const HOLD: Recipe[] = [
  { delay: 0, tone: { wave: 'pulse25', frequency: 523, duration: 0.04, volume: 0.06 } },
  { delay: 0.045, tone: { wave: 'pulse25', frequency: 784, duration: 0.05, volume: 0.06 } },
];

const CLEAR_SHIMMER: Recipe[] = [
  { delay: 0, noise: { duration: 0.35, volume: 0.06, filter: 'highpass', frequency: 5000, endFrequency: 9000 } },
];

const LEVEL_UP: Phrase = {
  wave: 'pulse25',
  notes: [72, 76, 79, 84, 88],
  spacing: 0.045,
  noteSeconds: 0.05,
  lastNoteSeconds: 0.14,
  volume: 0.08,
};

const TOP_OUT: Phrase = {
  wave: 'square',
  notes: [71, 67, 64, 63, 59],
  spacing: 0.13,
  noteSeconds: 0.11,
  lastNoteSeconds: 0.45,
  volume: 0.07,
};

const GOAL: Phrase = {
  wave: 'square',
  notes: [67, 72, 76, 79, 84],
  spacing: 0.09,
  noteSeconds: 0.08,
  lastNoteSeconds: 0.5,
  volume: 0.07,
};

const CLEAR_ARPEGGIO = [0, 4, 7, 12, 16, 19];
const CLEAR_BASE_MIDI = 72;
const CLEAR_EXTRA_NOTES = 2;
const CLEAR_SPACING = 0.04;
const CLEAR_NOTE_SECONDS = 0.05;
const CLEAR_LAST_NOTE_SECONDS = 0.12;
const CLEAR_VOLUME_BASE = 0.07;
const CLEAR_VOLUME_PER_ROW = 0.015;
const CLEAR_SHIMMER_ROWS = 4;

const BOMB_BASE_SECONDS = 0.35;
const BOMB_SECONDS_PER_SIZE = 0.03;
const BOMB_MAX_SECONDS = 0.6;
const BOMB_VOLUME = 0.3;
const BOMB_NOISE_START_HZ = 2400;
const BOMB_NOISE_END_HZ = 180;
const BOMB_THUD_START_HZ = 180;
const BOMB_THUD_END_HZ = 38;

const SAND_FULL_GRAINS = 40;
const SAND_MIN_SHARE = 0.4;
const SAND_VOLUME = 0.12;
const SAND_SECONDS = 0.25;
const SAND_START_HZ = 3200;
const SAND_END_HZ = 1200;
const SAND_Q = 0.7;

const COLOR_POP_BASE_MIDI = 76;
const COLOR_POP_SEMITONES_PER_CHAIN = 2;
const COLOR_POP_MAX_STEPS = 10;
const COLOR_POP_ECHO_INTERVAL = 7;
const COLOR_POP_ECHO_DELAY = 0.04;
const COLOR_POP_SECONDS = 0.05;
const COLOR_POP_VOLUME = 0.08;

function playRecipes(synth: Synth, now: number, recipes: Recipe[]): void {
  for (const recipe of recipes) {
    const start = now + recipe.delay;
    if ('tone' in recipe) synth.tone({ ...recipe.tone, start, bus: 'sfx' });
    else synth.noise({ ...recipe.noise, start, bus: 'sfx' });
  }
}

function playPhrase(synth: Synth, now: number, phrase: Phrase): void {
  phrase.notes.forEach((midi, index) => {
    const last = index === phrase.notes.length - 1;
    synth.tone({
      wave: phrase.wave,
      frequency: midiToFrequency(midi),
      start: now + index * phrase.spacing,
      duration: last ? phrase.lastNoteSeconds : phrase.noteSeconds,
      volume: phrase.volume,
      bus: 'sfx',
    });
  });
}

function playClear(synth: Synth, now: number, rows: number): void {
  const count = Math.min(CLEAR_ARPEGGIO.length, rows + CLEAR_EXTRA_NOTES);
  playPhrase(synth, now, {
    wave: 'square',
    notes: CLEAR_ARPEGGIO.slice(0, count).map((interval) => CLEAR_BASE_MIDI + interval),
    spacing: CLEAR_SPACING,
    noteSeconds: CLEAR_NOTE_SECONDS,
    lastNoteSeconds: CLEAR_LAST_NOTE_SECONDS,
    volume: CLEAR_VOLUME_BASE + CLEAR_VOLUME_PER_ROW * rows,
  });
  if (rows >= CLEAR_SHIMMER_ROWS) playRecipes(synth, now, CLEAR_SHIMMER);
}

function playBomb(synth: Synth, now: number, size: number): void {
  const duration = Math.min(BOMB_MAX_SECONDS, BOMB_BASE_SECONDS + BOMB_SECONDS_PER_SIZE * size);
  playRecipes(synth, now, [
    {
      delay: 0,
      noise: {
        duration,
        volume: BOMB_VOLUME,
        filter: 'lowpass',
        frequency: BOMB_NOISE_START_HZ,
        endFrequency: BOMB_NOISE_END_HZ,
      },
    },
    {
      delay: 0,
      tone: {
        wave: 'triangle',
        frequency: BOMB_THUD_START_HZ,
        endFrequency: BOMB_THUD_END_HZ,
        duration,
        volume: BOMB_VOLUME,
      },
    },
  ]);
}

function playSandClear(synth: Synth, now: number, grains: number): void {
  const share = SAND_MIN_SHARE + (1 - SAND_MIN_SHARE) * Math.min(1, grains / SAND_FULL_GRAINS);
  playRecipes(synth, now, [
    {
      delay: 0,
      noise: {
        duration: SAND_SECONDS,
        volume: SAND_VOLUME * share,
        filter: 'bandpass',
        frequency: SAND_START_HZ,
        endFrequency: SAND_END_HZ,
        q: SAND_Q,
      },
    },
  ]);
}

function playColorPop(synth: Synth, now: number, chain: number): void {
  const steps = Math.min(COLOR_POP_MAX_STEPS, Math.max(0, chain - 1));
  const midi = COLOR_POP_BASE_MIDI + COLOR_POP_SEMITONES_PER_CHAIN * steps;
  const pop = { wave: 'pulse25', duration: COLOR_POP_SECONDS, volume: COLOR_POP_VOLUME } as const;
  playRecipes(synth, now, [
    { delay: 0, tone: { ...pop, frequency: midiToFrequency(midi) } },
    { delay: COLOR_POP_ECHO_DELAY, tone: { ...pop, frequency: midiToFrequency(midi + COLOR_POP_ECHO_INTERVAL) } },
  ]);
}

export function oneMoveSoundPerFrame(events: GameEvent[]): GameEvent[] {
  const firstMove = events.findIndex((event) => event.type === 'move');
  return events.filter((event, i) => event.type !== 'move' || i === firstMove);
}

export function playSfx(synth: Synth, event: GameEvent): void {
  const now = synth.currentTime();
  if (now === null) return;
  switch (event.type) {
    case 'move':
      return playRecipes(synth, now, MOVE);
    case 'rotate':
      return playRecipes(synth, now, ROTATE);
    case 'lock':
      return playRecipes(synth, now, LOCK);
    case 'hardDrop':
      return playRecipes(synth, now, HARD_DROP);
    case 'hold':
      return playRecipes(synth, now, HOLD);
    case 'clear':
      return playClear(synth, now, event.rows);
    case 'levelUp':
      return playPhrase(synth, now, LEVEL_UP);
    case 'bomb':
      return playBomb(synth, now, event.size);
    case 'sandClear':
      return playSandClear(synth, now, event.grains);
    case 'colorPop':
      return playColorPop(synth, now, event.chain);
    case 'finished':
      return playPhrase(synth, now, event.reason === 'goal' ? GOAL : TOP_OUT);
  }
}
