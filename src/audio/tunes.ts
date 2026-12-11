import type { TuneId } from './music-params';
import type { Wave } from './synth';

export const HOLD = 'hold';
export const REST = 'rest';
export type Step = number | typeof HOLD | typeof REST;

export interface Section {
  chords: readonly number[];
  lead: Step[][];
  bass?: Step[];
  arp?: Step[];
}

export interface Tune {
  name: string;
  tonic: number;
  scale: readonly number[];
  swing: number;
  leadWave: Wave;
  padVoicing: readonly number[];
  bass: Step[];
  kick: boolean[];
  hat: boolean[];
  snare: boolean[];
  offHat: boolean[];
  fill: boolean[];
  arp: Step[];
  pad: Step[];
  form: Section[];
}

export interface BarPlan {
  chord: number;
  lead: Step[];
  bass: Step[];
  arp: Step[];
  fill: boolean;
}

export const STEPS_PER_BAR = 16;

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10];
const HARMONIC_MINOR = [0, 2, 3, 5, 7, 8, 11];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXOLYDIAN = [0, 2, 4, 5, 7, 9, 10];
const LYDIAN = [0, 2, 4, 6, 7, 9, 11];

const HOLD_TOKEN = '~';
const REST_TOKEN = '.';
const HIT_TOKEN = 'x';

function checkedLength<T>(steps: T[], source: string): T[] {
  if (steps.length !== STEPS_PER_BAR) throw new Error(`Pattern needs ${STEPS_PER_BAR} steps: ${source}`);
  return steps;
}

function parseToken(token: string): Step {
  if (token === HOLD_TOKEN) return HOLD;
  if (token === REST_TOKEN) return REST;
  const degree = Number(token);
  if (!Number.isInteger(degree)) throw new Error(`Unknown note token: ${token}`);
  return degree;
}

function notes(source: string): Step[] {
  return checkedLength(source.trim().split(/\s+/).map(parseToken), source);
}

function hits(source: string): boolean[] {
  return checkedLength([...source].map((token) => token === HIT_TOKEN), source);
}

const song = (verse: Section, chorus: Section, bridge: Section): Section[] => [verse, chorus, verse, bridge, chorus];

export function songBars(tune: Tune): number {
  return tune.form.reduce((bars, section) => bars + section.chords.length, 0);
}

export function barOf(tune: Tune, barInSong: number): BarPlan {
  let bar = barInSong % songBars(tune);
  for (const section of tune.form) {
    if (bar < section.chords.length) {
      return {
        chord: section.chords[bar],
        lead: section.lead[bar % section.lead.length],
        bass: section.bass ?? tune.bass,
        arp: section.arp ?? tune.arp,
        fill: bar === section.chords.length - 1,
      };
    }
    bar -= section.chords.length;
  }
  throw new Error(`Bar ${barInSong} is outside the song`);
}

const classic: Tune = {
  name: 'Skyline',
  tonic: 62,
  scale: MAJOR,
  swing: 0,
  leadWave: 'square',
  padVoicing: [0, 2, 4],
  bass: notes('0 . 0 . 7 . 0 . 0 . 0 . 7 . 4 .'),
  kick: hits('x...x...x...x...'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x...'),
  offHat: hits('.x.x.x.x.x.x.x.x'),
  fill: hits('..........x.x.xx'),
  arp: notes('0 2 4 7 0 2 4 7 0 2 4 7 9 7 4 2'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ 0 ~ ~ ~ ~ ~ ~ .'),
  form: song(
    {
      chords: [0, 3, 5, 4, 0, 3, 1, 4],
      lead: [
        notes('4 ~ . 4 7 ~ 6 ~ 4 ~ 2 ~ 4 ~ ~ .'),
        notes('2 ~ 0 ~ 2 ~ 4 ~ 5 ~ 4 ~ 2 ~ ~ .'),
        notes('2 ~ . 2 4 ~ 3 2 0 ~ -1 ~ 0 ~ ~ .'),
        notes('0 ~ 2 ~ 4 ~ ~ . 4 . 2 . 0 ~ -3 ~'),
      ],
    },
    {
      chords: [3, 4, 2, 5, 3, 4, 0, 0],
      lead: [
        notes('4 ~ ~ 2 4 ~ 7 ~ 6 ~ 4 ~ 2 ~ 4 ~'),
        notes('4 ~ ~ 2 0 ~ 2 ~ 4 ~ ~ ~ . . 2 ~'),
        notes('4 ~ 5 ~ 4 ~ 2 ~ 0 ~ 2 ~ 4 ~ ~ .'),
        notes('2 ~ 4 ~ 7 ~ ~ ~ 6 ~ 4 ~ 2 ~ ~ ~'),
      ],
    },
    {
      chords: [5, 3, 5, 4, 5, 3, 1, 4],
      lead: [
        notes('0 ~ ~ ~ 2 ~ ~ ~ 4 ~ ~ ~ 2 ~ ~ ~'),
        notes('4 ~ ~ ~ 5 ~ 4 ~ 2 ~ ~ ~ . . . .'),
        notes('0 ~ ~ ~ 2 ~ ~ ~ 4 ~ 5 ~ 7 ~ ~ ~'),
        notes('6 ~ ~ ~ 4 ~ ~ ~ 2 ~ 1 ~ 0 ~ -1 ~'),
      ],
      bass: notes('0 ~ ~ ~ . . 0 . 0 ~ ~ ~ . . 4 .'),
    },
  ),
};

const bomb: Tune = {
  name: 'Fuse',
  tonic: 65,
  scale: NATURAL_MINOR,
  swing: 0,
  leadWave: 'pulse25',
  padVoicing: [0, 4, 7],
  bass: notes('0 . . 0 . . 7 . . 0 . . 6 . 7 .'),
  kick: hits('x..x..x...x..x..'),
  hat: hits('x.x.x.x.x.x.x.x.'),
  snare: hits('....x..x....x...'),
  offHat: hits('..x...x...x...xx'),
  fill: hits('........x.xxx.xx'),
  arp: notes('0 . 4 7 . 4 0 . 7 . 4 0 . 4 7 .'),
  pad: notes('0 ~ . 0 ~ . 0 ~ . . 0 ~ . . . .'),
  form: song(
    {
      chords: [0, 5, 3, 6, 0, 5, 3, 6],
      lead: [
        notes('7 . . 7 . . 6 . 4 . . 2 . 4 ~ .'),
        notes('4 . . 4 . . 2 . 0 ~ -1 ~ 0 . . .'),
        notes('4 . . 5 . . 4 . 2 . . 0 . -1 ~ .'),
        notes('2 . . 2 . 0 . . -2 . -1 . 0 ~ ~ ~'),
      ],
    },
    {
      chords: [5, 6, 0, 0, 5, 6, 3, 4],
      lead: [
        notes('4 . 4 . 7 . 4 . 6 ~ 4 ~ 2 . 4 .'),
        notes('2 . 2 . 4 . 2 . 0 ~ ~ ~ -1 . 0 .'),
        notes('7 . 7 . 9 . 7 . 6 . 4 . 2 ~ 4 ~'),
        notes('0 ~ ~ ~ 2 . 0 . -1 ~ ~ ~ -3 ~ ~ ~'),
      ],
    },
    {
      chords: [0, 0, 5, 5, 3, 3, 4, 4],
      lead: [
        notes('7 ~ ~ ~ ~ ~ 6 ~ 4 ~ ~ ~ ~ ~ . .'),
        notes('4 ~ ~ ~ 2 ~ ~ ~ 0 ~ ~ ~ ~ ~ . .'),
        notes('2 ~ ~ ~ 4 ~ ~ ~ 6 ~ ~ ~ 7 ~ ~ ~'),
        notes('9 ~ ~ ~ 7 ~ ~ ~ 6 ~ 4 ~ 2 ~ ~ ~'),
      ],
      bass: notes('0 ~ ~ . . . 0 . 0 ~ ~ . . . 7 .'),
      arp: notes('0 . . . 4 . . . 7 . . . 4 . . .'),
    },
  ),
};

const sand: Tune = {
  name: 'Dunes',
  tonic: 64,
  scale: DORIAN,
  swing: 0.6,
  leadWave: 'pulse25',
  padVoicing: [0, 2, 4, 6],
  bass: notes('0 ~ . 4 7 ~ . 4 0 ~ . 4 6 ~ 4 ~'),
  kick: hits('x.....x...x.....'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x..x'),
  offHat: hits('x.x.x.x.x.x.x.x.'),
  fill: hits('..........x..xxx'),
  arp: notes('0 . 4 . 7 . 9 . 7 . 4 . 2 . 4 .'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ .'),
  form: song(
    {
      chords: [0, 3, 0, 3, 2, 6, 3, 4],
      lead: [
        notes('0 ~ 2 ~ 4 ~ ~ ~ 5 ~ 4 ~ 2 ~ ~ ~'),
        notes('4 ~ ~ ~ 2 ~ 1 ~ 0 ~ ~ ~ . . -1 ~'),
        notes('0 ~ 2 ~ 4 ~ 7 ~ 6 ~ 4 ~ 5 ~ 4 ~'),
        notes('2 ~ ~ ~ 1 ~ 0 ~ -1 ~ 0 ~ ~ ~ . .'),
      ],
    },
    {
      chords: [3, 4, 0, 5, 3, 4, 6, 6],
      lead: [
        notes('4 ~ ~ ~ 5 ~ 4 ~ 2 ~ 4 ~ 7 ~ ~ ~'),
        notes('6 ~ 4 ~ 2 ~ ~ ~ 1 ~ 2 ~ ~ ~ . .'),
        notes('4 ~ ~ ~ 5 ~ 7 ~ 9 ~ 7 ~ 5 ~ 4 ~'),
        notes('2 ~ ~ ~ ~ ~ 0 ~ 1 ~ ~ ~ ~ ~ . .'),
      ],
    },
    {
      chords: [0, 6, 5, 6, 0, 6, 3, 4],
      lead: [
        notes('. . 0 ~ 2 ~ 4 ~ . . 4 ~ 2 ~ 0 ~'),
        notes('. . 2 ~ 4 ~ 6 ~ . . 6 ~ 4 ~ 2 ~'),
        notes('. . 4 ~ 6 ~ 7 ~ 9 ~ 7 ~ 6 ~ 4 ~'),
        notes('2 ~ ~ ~ ~ ~ ~ ~ 1 ~ ~ ~ ~ ~ ~ .'),
      ],
    },
  ),
};

const color: Tune = {
  name: 'Prism',
  tonic: 60,
  scale: LYDIAN,
  swing: 0.25,
  leadWave: 'square',
  padVoicing: [0, 2, 4],
  bass: notes('0 . . 7 0 . . 7 4 . . 7 0 . 4 .'),
  kick: hits('x.......x.x.....'),
  hat: hits('x.x.x.x.x.x.x.x.'),
  snare: hits('....x.......x..x'),
  offHat: hits('.x...x...x...x..'),
  fill: hits('........x...xxxx'),
  arp: notes('0 7 4 7 2 7 4 7 0 7 4 7 2 7 4 9'),
  pad: notes('0 ~ ~ ~ . . 0 ~ . . 0 ~ ~ ~ . .'),
  form: song(
    {
      chords: [0, 1, 5, 4, 0, 1, 5, 4],
      lead: [
        notes('4 . 7 . 9 . 7 . 4 ~ 3 ~ 4 ~ . .'),
        notes('2 . 4 . 7 ~ 6 . 4 . 2 . 1 ~ . .'),
        notes('4 ~ 2 ~ 0 ~ 2 . 4 . 5 . 4 ~ . .'),
        notes('0 . 2 . 4 . 7 . 6 ~ 4 ~ 2 ~ 1 ~'),
      ],
    },
    {
      chords: [5, 4, 1, 0, 5, 4, 1, 1],
      lead: [
        notes('7 . 6 . 4 . 2 . 4 ~ ~ ~ 7 ~ ~ ~'),
        notes('6 . 4 . 2 . 4 . 6 ~ ~ ~ 4 ~ ~ ~'),
        notes('4 . 2 . 4 . 6 . 7 ~ 9 ~ 7 ~ ~ ~'),
        notes('4 ~ ~ ~ 2 ~ ~ ~ 1 ~ ~ ~ ~ ~ . .'),
      ],
    },
    {
      chords: [2, 5, 2, 5, 6, 1, 6, 4],
      lead: [
        notes('0 . 2 . 4 . . . 4 . 2 . 0 . . .'),
        notes('4 . 5 . 7 . . . 7 . 5 . 4 . . .'),
        notes('2 . 4 . 6 . . . 7 . 6 . 4 . 2 .'),
        notes('1 ~ ~ ~ 2 ~ ~ ~ 4 ~ ~ ~ 6 ~ ~ ~'),
      ],
      arp: notes('0 . 4 . 7 . 4 . 0 . 4 . 7 . 9 .'),
    },
  ),
};

const tide: Tune = {
  name: 'Tidepool',
  tonic: 67,
  scale: MIXOLYDIAN,
  swing: 0.5,
  leadWave: 'triangle',
  padVoicing: [0, 2, 4, 6],
  bass: notes('0 ~ . 0 4 ~ . . 0 ~ . 0 6 ~ 4 .'),
  kick: hits('x.....x.x.......'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x...'),
  offHat: hits('x.x.x.x.x.x.x.x.'),
  fill: hits('..........x..x.x'),
  arp: notes('0 . 2 . 4 . 7 . 4 . 2 . 4 . 6 .'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ 0 ~ ~ ~ ~ ~ ~ .'),
  form: song(
    {
      chords: [0, 6, 3, 0, 0, 6, 3, 4],
      lead: [
        notes('4 ~ ~ ~ 2 ~ 4 ~ 5 ~ 4 ~ 2 ~ ~ ~'),
        notes('0 ~ 2 ~ 4 ~ ~ ~ 2 ~ 0 ~ ~ ~ . .'),
        notes('4 ~ ~ ~ 2 ~ 4 ~ 7 ~ 6 ~ 4 ~ ~ ~'),
        notes('2 ~ 4 ~ 2 ~ 0 ~ ~ ~ ~ ~ . . . .'),
      ],
    },
    {
      chords: [3, 3, 0, 0, 3, 3, 6, 6],
      lead: [
        notes('7 ~ ~ ~ 6 ~ 4 ~ 2 ~ 4 ~ ~ ~ . .'),
        notes('4 ~ 2 ~ 0 ~ 2 ~ 4 ~ ~ ~ ~ ~ . .'),
        notes('7 ~ ~ ~ 9 ~ 7 ~ 6 ~ 4 ~ 6 ~ ~ ~'),
        notes('4 ~ ~ ~ 2 ~ ~ ~ 0 ~ ~ ~ ~ ~ . .'),
      ],
    },
    {
      chords: [5, 4, 3, 6, 5, 4, 3, 4],
      lead: [
        notes('2 ~ ~ ~ ~ ~ 0 ~ 2 ~ ~ ~ ~ ~ . .'),
        notes('4 ~ ~ ~ ~ ~ 2 ~ 4 ~ ~ ~ ~ ~ . .'),
        notes('4 ~ 5 ~ 4 ~ 2 ~ 0 ~ 2 ~ 4 ~ 5 ~'),
        notes('7 ~ ~ ~ ~ ~ ~ ~ 6 ~ ~ ~ 4 ~ ~ ~'),
      ],
      bass: notes('0 ~ ~ ~ ~ ~ . . 4 ~ ~ ~ ~ ~ . .'),
    },
  ),
};

const overdrive: Tune = {
  name: 'Overdrive',
  tonic: 64,
  scale: HARMONIC_MINOR,
  swing: 0,
  leadWave: 'square',
  padVoicing: [0, 2, 4],
  bass: notes('0 0 . 0 0 . 0 0 0 0 . 0 7 . 0 .'),
  kick: hits('x...x...x...x...'),
  hat: hits('x.x.x.x.x.x.x.x.'),
  snare: hits('....x.......x...'),
  offHat: hits('..x...x...x...x.'),
  fill: hits('............xxxx'),
  arp: notes('0 4 7 4 0 4 7 4 0 4 7 4 9 7 4 2'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ 0 ~ ~ ~ ~ ~ ~ .'),
  form: song(
    {
      chords: [0, 0, 5, 4, 0, 0, 5, 4],
      lead: [
        notes('0 . 2 . 4 . 2 . 0 . 4 . 7 ~ 4 .'),
        notes('0 . 2 . 4 . 2 . 0 ~ ~ ~ . . . .'),
        notes('0 . 2 . 4 . 5 . 4 . 2 . 4 ~ 7 .'),
        notes('6 . 4 . 2 . 0 . 2 ~ ~ ~ 0 ~ ~ ~'),
      ],
    },
    {
      chords: [5, 3, 0, 4, 5, 3, 0, 4],
      lead: [
        notes('7 ~ ~ ~ 4 ~ ~ ~ 7 ~ 9 ~ 7 ~ 4 ~'),
        notes('7 ~ ~ ~ 6 ~ 4 ~ 2 ~ ~ ~ 4 ~ ~ ~'),
        notes('7 ~ ~ ~ 9 ~ 7 ~ 4 ~ 2 ~ 4 ~ ~ ~'),
        notes('2 ~ ~ ~ 4 ~ ~ ~ 2 ~ ~ ~ 0 ~ ~ ~'),
      ],
    },
    {
      chords: [3, 3, 0, 0, 5, 5, 4, 4],
      lead: [
        notes('4 ~ ~ ~ ~ ~ ~ ~ 2 ~ ~ ~ 0 ~ ~ ~'),
        notes('2 ~ ~ ~ ~ ~ ~ ~ 4 ~ ~ ~ ~ ~ . .'),
        notes('4 ~ ~ ~ 5 ~ ~ ~ 7 ~ ~ ~ 9 ~ ~ ~'),
        notes('7 ~ 6 ~ 4 ~ 2 ~ 0 ~ ~ ~ ~ ~ ~ ~'),
      ],
      bass: notes('0 ~ ~ ~ ~ ~ ~ ~ 0 ~ ~ ~ ~ ~ 4 ~'),
    },
  ),
};

const lantern: Tune = {
  name: 'Lanterns',
  tonic: 69,
  scale: MAJOR,
  swing: 0,
  leadWave: 'pulse12',
  padVoicing: [0, 2, 4],
  bass: notes('0 . 4 . 0 . 4 . 0 . 4 . 7 . 4 .'),
  kick: hits('x.......x.......'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x...'),
  offHat: hits('.x.x.x.x.x.x.x.x'),
  fill: hits('........x.x.x.xx'),
  arp: notes('0 4 7 9 7 4 0 4 7 9 7 4 0 4 7 4'),
  pad: notes('0 ~ ~ ~ ~ ~ . . 0 ~ ~ ~ ~ ~ . .'),
  form: song(
    {
      chords: [0, 4, 5, 3, 0, 4, 3, 4],
      lead: [
        notes('4 . 5 . 7 . 4 . 2 . 0 . 2 ~ . .'),
        notes('4 . 2 . 0 . 2 . 4 ~ ~ ~ . . . .'),
        notes('4 . 5 . 7 . 9 . 7 . 4 . 2 ~ . .'),
        notes('2 . 4 . 2 . 0 . 2 ~ ~ ~ . . . .'),
      ],
    },
    {
      chords: [3, 4, 0, 5, 3, 4, 0, 0],
      lead: [
        notes('7 ~ . 7 9 ~ 7 ~ 4 ~ ~ ~ 2 ~ 4 ~'),
        notes('7 ~ . 7 9 ~ 7 ~ 11 ~ ~ ~ 9 ~ ~ ~'),
        notes('7 ~ . 7 9 ~ 7 ~ 4 ~ ~ ~ 5 ~ 4 ~'),
        notes('2 ~ ~ ~ 4 ~ 2 ~ 0 ~ ~ ~ ~ ~ . .'),
      ],
    },
    {
      chords: [5, 5, 3, 3, 1, 1, 4, 4],
      lead: [
        notes('0 . . 2 . . 4 . . 7 . . 4 . . .'),
        notes('2 . . 4 . . 6 . . 4 . . 2 . . .'),
        notes('0 . . 2 . . 4 . . 7 . . 9 . . .'),
        notes('7 ~ ~ ~ 6 ~ ~ ~ 4 ~ ~ ~ 2 ~ ~ ~'),
      ],
      arp: notes('0 . . 4 . . 7 . . 4 . . 0 . . .'),
    },
  ),
};

export const TUNES: Record<TuneId, Tune> = { classic, bomb, sand, color, tide, overdrive, lantern };
