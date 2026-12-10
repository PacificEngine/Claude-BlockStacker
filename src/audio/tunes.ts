import type { TuneId } from './music-params';
import type { Wave } from './synth';

export const HOLD = 'hold';
export const REST = 'rest';
export type Step = number | typeof HOLD | typeof REST;

export interface Tune {
  tonic: number;
  scale: readonly number[];
  progression: readonly number[];
  swing: number;
  leadWave: Wave;
  padVoicing: readonly number[];
  bass: Step[];
  kick: boolean[];
  hat: boolean[];
  snare: boolean[];
  offHat: boolean[];
  lead: Step[][];
  arp: Step[];
  pad: Step[];
}

export const STEPS_PER_BAR = 16;

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const NATURAL_MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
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

const classic: Tune = {
  tonic: 62,
  scale: MAJOR,
  progression: [0, 3, 5, 4, 0, 3, 1, 4],
  swing: 0,
  leadWave: 'square',
  padVoicing: [0, 2, 4],
  bass: notes('0 . 0 . 7 . 0 . 0 . 0 . 7 . 4 .'),
  kick: hits('x...x...x...x...'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x...'),
  offHat: hits('.x.x.x.x.x.x.x.x'),
  lead: [
    notes('4 ~ . 4 7 ~ 6 ~ 4 ~ 2 ~ 4 ~ ~ .'),
    notes('2 ~ 0 ~ 2 ~ 4 ~ 5 ~ 4 ~ 2 ~ ~ .'),
    notes('2 ~ . 2 4 ~ 3 2 0 ~ -1 ~ 0 ~ ~ .'),
    notes('0 ~ 2 ~ 4 ~ ~ . 4 . 2 . 0 ~ -3 ~'),
  ],
  arp: notes('0 2 4 7 0 2 4 7 0 2 4 7 9 7 4 2'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ 0 ~ ~ ~ ~ ~ ~ .'),
};

const bomb: Tune = {
  tonic: 65,
  scale: NATURAL_MINOR,
  progression: [0, 5, 3, 6],
  swing: 0,
  leadWave: 'pulse25',
  padVoicing: [0, 4, 7],
  bass: notes('0 . . 0 . . 7 . . 0 . . 6 . 7 .'),
  kick: hits('x..x..x...x..x..'),
  hat: hits('x.x.x.x.x.x.x.x.'),
  snare: hits('....x..x....x...'),
  offHat: hits('..x...x...x...xx'),
  lead: [
    notes('7 . . 7 . . 6 . 4 . . 2 . 4 ~ .'),
    notes('4 . . 4 . . 2 . 0 ~ -1 ~ 0 . . .'),
    notes('4 . . 5 . . 4 . 2 . . 0 . -1 ~ .'),
    notes('2 . . 2 . 0 . . -2 . -1 . 0 ~ ~ ~'),
  ],
  arp: notes('0 . 4 7 . 4 0 . 7 . 4 0 . 4 7 .'),
  pad: notes('0 ~ . 0 ~ . 0 ~ . . 0 ~ . . . .'),
};

const sand: Tune = {
  tonic: 64,
  scale: DORIAN,
  progression: [0, 3, 0, 3, 2, 6, 3, 4],
  swing: 0.6,
  leadWave: 'pulse25',
  padVoicing: [0, 2, 4, 6],
  bass: notes('0 ~ . 4 7 ~ . 4 0 ~ . 4 6 ~ 4 ~'),
  kick: hits('x.....x...x.....'),
  hat: hits('..x...x...x...x.'),
  snare: hits('....x.......x..x'),
  offHat: hits('x.x.x.x.x.x.x.x.'),
  lead: [
    notes('0 ~ 2 ~ 4 ~ ~ ~ 5 ~ 4 ~ 2 ~ ~ ~'),
    notes('4 ~ ~ ~ 2 ~ 1 ~ 0 ~ ~ ~ . . -1 ~'),
    notes('0 ~ 2 ~ 4 ~ 7 ~ 6 ~ 4 ~ 5 ~ 4 ~'),
    notes('2 ~ ~ ~ 1 ~ 0 ~ -1 ~ 0 ~ ~ ~ . .'),
  ],
  arp: notes('0 . 4 . 7 . 9 . 7 . 4 . 2 . 4 .'),
  pad: notes('0 ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ ~ .'),
};

const color: Tune = {
  tonic: 60,
  scale: LYDIAN,
  progression: [0, 1, 5, 4],
  swing: 0.25,
  leadWave: 'square',
  padVoicing: [0, 2, 4],
  bass: notes('0 . . 7 0 . . 7 4 . . 7 0 . 4 .'),
  kick: hits('x.......x.x.....'),
  hat: hits('x.x.x.x.x.x.x.x.'),
  snare: hits('....x.......x..x'),
  offHat: hits('.x...x...x...x..'),
  lead: [
    notes('4 . 7 . 9 . 7 . 4 ~ 3 ~ 4 ~ . .'),
    notes('2 . 4 . 7 ~ 6 . 4 . 2 . 1 ~ . .'),
    notes('4 ~ 2 ~ 0 ~ 2 . 4 . 5 . 4 ~ . .'),
    notes('0 . 2 . 4 . 7 . 6 ~ 4 ~ 2 ~ 1 ~'),
  ],
  arp: notes('0 7 4 7 2 7 4 7 0 7 4 7 2 7 4 9'),
  pad: notes('0 ~ ~ ~ . . 0 ~ . . 0 ~ ~ ~ . .'),
};

export const TUNES: Record<TuneId, Tune> = { classic, bomb, sand, color };
