import { HIDDEN_ROWS } from './types';
import type { Block, PieceType, Point, Rotation } from './types';

export interface ActivePiece {
  type: PieceType;
  rotation: Rotation;
  x: number;
  y: number;
  blocks: Block[];
}

type Collides = (cells: Point[]) => boolean;
type KickTable = Record<string, Point[]>;

const SPAWN_X = 3;
const SPAWN_Y = HIDDEN_ROWS - 1;
const ROTATION_COUNT = 4;
const SMALL_BOX_SIZE = 3;
const LARGE_BOX_SIZE = 4;

const cell = (x: number, y: number): Point => ({ x, y });

const BASE_SHAPES: Record<PieceType, Point[]> = {
  I: [cell(0, 1), cell(1, 1), cell(2, 1), cell(3, 1)],
  O: [cell(1, 0), cell(2, 0), cell(1, 1), cell(2, 1)],
  T: [cell(1, 0), cell(0, 1), cell(1, 1), cell(2, 1)],
  S: [cell(1, 0), cell(2, 0), cell(0, 1), cell(1, 1)],
  Z: [cell(0, 0), cell(1, 0), cell(1, 1), cell(2, 1)],
  J: [cell(0, 0), cell(0, 1), cell(1, 1), cell(2, 1)],
  L: [cell(2, 0), cell(0, 1), cell(1, 1), cell(2, 1)],
};

const O_PIVOT = cell(1.5, 0.5);

const boxCenter = (size: number): Point => cell((size - 1) / 2, (size - 1) / 2);

const pivotOf = (type: PieceType): Point => {
  if (type === 'O') return O_PIVOT;
  return boxCenter(type === 'I' ? LARGE_BOX_SIZE : SMALL_BOX_SIZE);
};

const NO_KICK: Point[] = [cell(0, 0)];

const JLSTZ_KICKS_Y_UP: KickTable = {
  '0>1': [cell(0, 0), cell(-1, 0), cell(-1, 1), cell(0, -2), cell(-1, -2)],
  '1>0': [cell(0, 0), cell(1, 0), cell(1, -1), cell(0, 2), cell(1, 2)],
  '1>2': [cell(0, 0), cell(1, 0), cell(1, -1), cell(0, 2), cell(1, 2)],
  '2>1': [cell(0, 0), cell(-1, 0), cell(-1, 1), cell(0, -2), cell(-1, -2)],
  '2>3': [cell(0, 0), cell(1, 0), cell(1, 1), cell(0, -2), cell(1, -2)],
  '3>2': [cell(0, 0), cell(-1, 0), cell(-1, -1), cell(0, 2), cell(-1, 2)],
  '3>0': [cell(0, 0), cell(-1, 0), cell(-1, -1), cell(0, 2), cell(-1, 2)],
  '0>3': [cell(0, 0), cell(1, 0), cell(1, 1), cell(0, -2), cell(1, -2)],
};

const I_KICKS_Y_UP: KickTable = {
  '0>1': [cell(0, 0), cell(-2, 0), cell(1, 0), cell(-2, -1), cell(1, 2)],
  '1>0': [cell(0, 0), cell(2, 0), cell(-1, 0), cell(2, 1), cell(-1, -2)],
  '1>2': [cell(0, 0), cell(-1, 0), cell(2, 0), cell(-1, 2), cell(2, -1)],
  '2>1': [cell(0, 0), cell(1, 0), cell(-2, 0), cell(1, -2), cell(-2, 1)],
  '2>3': [cell(0, 0), cell(2, 0), cell(-1, 0), cell(2, 1), cell(-1, -2)],
  '3>2': [cell(0, 0), cell(-2, 0), cell(1, 0), cell(-2, -1), cell(1, 2)],
  '3>0': [cell(0, 0), cell(1, 0), cell(-2, 0), cell(1, -2), cell(-2, 1)],
  '0>3': [cell(0, 0), cell(-1, 0), cell(2, 0), cell(-1, 2), cell(2, -1)],
};

const flipY = (table: KickTable): KickTable =>
  Object.fromEntries(
    Object.entries(table).map(([key, offsets]) => [key, offsets.map((o) => cell(o.x, -o.y))]),
  );

const JLSTZ_KICKS = flipY(JLSTZ_KICKS_Y_UP);
const I_KICKS = flipY(I_KICKS_Y_UP);

const kickOffsets = (type: PieceType, from: Rotation, to: Rotation): Point[] => {
  if (type === 'O') return NO_KICK;
  const table = type === 'I' ? I_KICKS : JLSTZ_KICKS;
  return table[`${from}>${to}`];
};

const rotateClockwise = (point: Point, pivot: Point): Point =>
  cell(pivot.x + pivot.y - point.y, pivot.y - pivot.x + point.x);

export function shapeCells(type: PieceType, rotation: Rotation): Point[] {
  const pivot = pivotOf(type);
  let cells = BASE_SHAPES[type].map((c) => ({ ...c }));
  for (let turn = 0; turn < rotation; turn++) {
    cells = cells.map((c) => rotateClockwise(c, pivot));
  }
  return cells;
}

export function cellsOf(piece: ActivePiece): Point[] {
  return shapeCells(piece.type, piece.rotation).map((c) => cell(c.x + piece.x, c.y + piece.y));
}

export function spawnPiece(type: PieceType, blocks: Block[]): ActivePiece {
  return { type, rotation: 0, x: SPAWN_X, y: SPAWN_Y, blocks };
}

export function tryMove(
  piece: ActivePiece,
  dx: number,
  dy: number,
  collides: Collides,
): ActivePiece | null {
  const moved = { ...piece, x: piece.x + dx, y: piece.y + dy };
  return collides(cellsOf(moved)) ? null : moved;
}

export function tryRotate(piece: ActivePiece, dir: 1 | -1, collides: Collides): ActivePiece | null {
  const rotation = ((piece.rotation + dir + ROTATION_COUNT) % ROTATION_COUNT) as Rotation;
  for (const offset of kickOffsets(piece.type, piece.rotation, rotation)) {
    const candidate = { ...piece, rotation, x: piece.x + offset.x, y: piece.y + offset.y };
    if (!collides(cellsOf(candidate))) return candidate;
  }
  return null;
}
