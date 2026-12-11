export const BOARD_WIDTH = 10;
export const VISIBLE_ROWS = 20;
export const HIDDEN_ROWS = 2;
export const BOARD_HEIGHT = 22;

export type PieceType = 'I' | 'O' | 'T' | 'S' | 'Z' | 'J' | 'L';
export const PIECE_TYPES: PieceType[] = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];

export type Rotation = 0 | 1 | 2 | 3;

export interface Point {
  x: number;
  y: number;
}

export interface Block {
  color: number;
  bomb: boolean;
}

export type Grid = (Block | null)[][];

export type ModeId = 'marathon' | 'sprint' | 'ultra' | 'bomb' | 'sand' | 'color';

export type Action =
  | 'left'
  | 'right'
  | 'softDrop'
  | 'hardDrop'
  | 'rotateCW'
  | 'rotateCCW'
  | 'hold'
  | 'pause';

export interface InputEvent {
  action: Action;
  pressed: boolean;
}

export type Rng = () => number;

export interface VanishedCell {
  x: number;
  y: number;
  color: number;
}

export type GameEvent =
  | { type: 'move' }
  | { type: 'rotate' }
  | { type: 'lock' }
  | { type: 'hardDrop' }
  | { type: 'hold' }
  | { type: 'clear'; rows: number }
  | { type: 'levelUp'; level: number }
  | { type: 'bomb'; size: number; center: Point }
  | { type: 'vanish'; cells: VanishedCell[]; board?: Grid }
  | { type: 'sandClear'; grains: number }
  | { type: 'colorPop'; chain: number }
  | { type: 'finished'; reason: 'topOut' | 'goal' };
