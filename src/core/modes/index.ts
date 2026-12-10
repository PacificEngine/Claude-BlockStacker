import { BombPlayfield, decorateBomb } from './bomb';
import { ColorPlayfield, decorateColor } from './color';
import { SandPlayfield, decorateSand } from './sand';
import { CellPlayfield } from '../playfield';
import type { Playfield } from '../playfield';
import { PIECE_TYPES } from '../types';
import type { Block, ModeId, PieceType, Rng } from '../types';

export interface ModeRules {
  id: ModeId;
  createPlayfield(): Playfield;
  decorate(type: PieceType, rng: Rng): Block[];
  goal: { kind: 'endless' } | { kind: 'lines'; lines: number } | { kind: 'time'; ms: number };
  backToBack: boolean;
}

const BLOCKS_PER_PIECE = 4;

const decorateByType = (type: PieceType): Block[] =>
  Array.from({ length: BLOCKS_PER_PIECE }, () => ({ color: PIECE_TYPES.indexOf(type), bomb: false }));

const MARATHON: ModeRules = {
  id: 'marathon',
  createPlayfield: () => new CellPlayfield(),
  decorate: decorateByType,
  goal: { kind: 'endless' },
  backToBack: true,
};

const SPRINT_LINES = 40;
const ULTRA_MS = 180000;

const SPRINT: ModeRules = { ...MARATHON, id: 'sprint', goal: { kind: 'lines', lines: SPRINT_LINES } };
const ULTRA: ModeRules = { ...MARATHON, id: 'ultra', goal: { kind: 'time', ms: ULTRA_MS } };

const BOMB: ModeRules = {
  ...MARATHON,
  id: 'bomb',
  createPlayfield: () => new BombPlayfield(),
  decorate: decorateBomb,
};

const COLOR: ModeRules = {
  ...MARATHON,
  id: 'color',
  createPlayfield: () => new ColorPlayfield(),
  decorate: decorateColor,
};

const SAND: ModeRules = {
  ...MARATHON,
  id: 'sand',
  createPlayfield: () => new SandPlayfield(),
  decorate: decorateSand,
  backToBack: false,
};

const MODES: Partial<Record<ModeId, ModeRules>> = {
  marathon: MARATHON,
  sprint: SPRINT,
  ultra: ULTRA,
  bomb: BOMB,
  color: COLOR,
  sand: SAND,
};

export function modeRules(id: ModeId): ModeRules {
  const rules = MODES[id];
  if (!rules) throw new Error(`Mode not available: ${id}`);
  return rules;
}
