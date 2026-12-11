import { cellsOf } from '../pieces';
import type { ActivePiece } from '../pieces';
import type { ClearOutcome, Playfield, PlayfieldView } from '../playfield';
import { BOARD_HEIGHT, BOARD_WIDTH } from '../types';
import type { Block, GameEvent, PieceType, Point, Rng, VanishedCell } from '../types';

export const GRAINS_PER_CELL = 6;
export const SAND_COLORS = 4;
export const GRAINS_PER_LINE = 360;

const BLOCKS_PER_PIECE = 4;
const PASSES_PER_SECOND = 120;
const PASS_MS = 1000 / PASSES_PER_SECOND;
const WIDTH = BOARD_WIDTH * GRAINS_PER_CELL;
const HEIGHT = BOARD_HEIGHT * GRAINS_PER_CELL;
const LAST_X = WIDTH - 1;
const EMPTY = 0;

export function decorateSand(_type: PieceType, rng: Rng): Block[] {
  const color = Math.floor(rng() * SAND_COLORS);
  return Array.from({ length: BLOCKS_PER_PIECE }, () => ({ color, bomb: false }));
}

const outOfBounds = (cell: Point): boolean =>
  cell.x < 0 || cell.x >= BOARD_WIDTH || cell.y < 0 || cell.y >= BOARD_HEIGHT;

const grainOf = (color: number): number => color + 1;

const colorBit = (grain: number): number => 1 << grain;

export class SandPlayfield implements Playfield {
  private readonly grains = new Uint8Array(WIDTH * HEIGHT);
  private readonly seen = new Uint32Array(WIDTH * HEIGHT);
  private readonly region = new Int32Array(WIDTH * HEIGHT);
  private readonly solidMask = new Uint8Array(WIDTH * HEIGHT);
  private solidCells: Point[] = [];
  private searchStamp = 0;
  private elapsedMs = 0;
  private carriedGrains = 0;
  private settled = true;
  private scanLeftToRight = true;

  collides(cells: Point[]): boolean {
    return cells.some((cell) => outOfBounds(cell) || this.cellHasSand(cell));
  }

  lock(piece: ActivePiece): ClearOutcome | null {
    cellsOf(piece).forEach((cell, i) => this.fillCell(cell, grainOf(piece.blocks[i].color)));
    this.settled = false;
    return null;
  }

  tick(dtMs: number, rng: Rng, solid: Point[]): ClearOutcome | null {
    this.elapsedMs += dtMs;
    this.placeSolid(solid);
    const events: GameEvent[] = [];
    let removed = 0;
    while (this.elapsedMs >= PASS_MS) {
      if (this.settled) {
        this.elapsedMs %= PASS_MS;
        break;
      }
      this.elapsedMs -= PASS_MS;
      const moved = this.fall(rng);
      const vanished: VanishedCell[] = [];
      const cleared = this.clearSpanningRegions(vanished);
      for (const grains of cleared) events.push({ type: 'sandClear', grains });
      if (vanished.length > 0) events.push({ type: 'vanish', cells: vanished });
      removed += cleared.reduce((sum, grains) => sum + grains, 0);
      this.settled = !moved && cleared.length === 0;
    }
    return removed === 0 ? null : this.outcomeOf(removed, events);
  }

  view(): PlayfieldView {
    return { kind: 'sand', grains: this.grains, width: WIDTH, height: HEIGHT };
  }

  private outcomeOf(removed: number, events: GameEvent[]): ClearOutcome {
    const grains = this.carriedGrains + removed;
    this.carriedGrains = grains % GRAINS_PER_LINE;
    return { rows: 0, lineCredit: Math.floor(grains / GRAINS_PER_LINE), bonus: removed, events };
  }

  private placeSolid(cells: Point[]): void {
    const unchanged =
      cells.length === this.solidCells.length &&
      cells.every((cell, i) => cell.x === this.solidCells[i].x && cell.y === this.solidCells[i].y);
    if (unchanged) return;
    this.solidCells.forEach((cell) => this.markCell(this.solidMask, cell, 0));
    this.solidCells = cells.map((cell) => ({ ...cell }));
    this.solidCells.forEach((cell) => this.markCell(this.solidMask, cell, 1));
    this.settled = false;
  }

  private isOpen(index: number): boolean {
    return this.grains[index] === EMPTY && this.solidMask[index] === 0;
  }

  private cellHasSand(cell: Point): boolean {
    const left = cell.x * GRAINS_PER_CELL;
    const top = cell.y * GRAINS_PER_CELL;
    for (let y = top; y < top + GRAINS_PER_CELL; y++) {
      for (let x = left; x < left + GRAINS_PER_CELL; x++) {
        if (this.grains[y * WIDTH + x] !== EMPTY) return true;
      }
    }
    return false;
  }

  private fillCell(cell: Point, grain: number): void {
    this.markCell(this.grains, cell, grain);
  }

  private markCell(layer: Uint8Array, cell: Point, value: number): void {
    const left = cell.x * GRAINS_PER_CELL;
    const top = cell.y * GRAINS_PER_CELL;
    for (let y = top; y < top + GRAINS_PER_CELL; y++) {
      layer.fill(value, y * WIDTH + left, y * WIDTH + left + GRAINS_PER_CELL);
    }
  }

  private fall(rng: Rng): boolean {
    const step = this.scanLeftToRight ? 1 : -1;
    const firstX = this.scanLeftToRight ? 0 : LAST_X;
    this.scanLeftToRight = !this.scanLeftToRight;
    let moved = false;
    for (let y = HEIGHT - 2; y >= 0; y--) {
      for (let x = firstX; x >= 0 && x < WIDTH; x += step) {
        if (this.fallGrain(x, y, rng)) moved = true;
      }
    }
    return moved;
  }

  private fallGrain(x: number, y: number, rng: Rng): boolean {
    const from = y * WIDTH + x;
    const grain = this.grains[from];
    if (grain === EMPTY) return false;
    const below = from + WIDTH;
    const target = this.isOpen(below) ? below : this.diagonalTarget(x, below, rng);
    if (target === null) return false;
    this.grains[target] = grain;
    this.grains[from] = EMPTY;
    return true;
  }

  private diagonalTarget(x: number, below: number, rng: Rng): number | null {
    const leftOpen = x > 0 && this.isOpen(below - 1);
    const rightOpen = x < LAST_X && this.isOpen(below + 1);
    if (leftOpen && rightOpen) return rng() < 0.5 ? below - 1 : below + 1;
    if (leftOpen) return below - 1;
    if (rightOpen) return below + 1;
    return null;
  }

  private clearSpanningRegions(vanished: VanishedCell[]): number[] {
    const spanningColors = this.colorsInColumn(0) & this.colorsInColumn(LAST_X);
    if (spanningColors === 0) return [];
    this.searchStamp++;
    const cleared: number[] = [];
    for (let y = 0; y < HEIGHT; y++) {
      const start = y * WIDTH;
      const grain = this.grains[start];
      if ((spanningColors & colorBit(grain)) === 0) continue;
      if (this.seen[start] === this.searchStamp) continue;
      const size = this.floodRegion(start, grain);
      if (!this.regionReachesRightWall(size)) continue;
      for (let i = 0; i < size; i++) {
        const index = this.region[i];
        vanished.push({ x: index % WIDTH, y: Math.floor(index / WIDTH), color: grain - 1 });
        this.grains[index] = EMPTY;
      }
      cleared.push(size);
    }
    return cleared;
  }

  private colorsInColumn(x: number): number {
    let colors = 0;
    for (let y = 0; y < HEIGHT; y++) {
      const grain = this.grains[y * WIDTH + x];
      if (grain !== EMPTY) colors |= colorBit(grain);
    }
    return colors;
  }

  private floodRegion(start: number, grain: number): number {
    this.seen[start] = this.searchStamp;
    this.region[0] = start;
    let size = 1;
    for (let next = 0; next < size; next++) {
      const index = this.region[next];
      const x = index % WIDTH;
      const y = (index - x) / WIDTH;
      for (let ny = Math.max(0, y - 1); ny <= Math.min(HEIGHT - 1, y + 1); ny++) {
        for (let nx = Math.max(0, x - 1); nx <= Math.min(LAST_X, x + 1); nx++) {
          const neighbor = ny * WIDTH + nx;
          if (this.seen[neighbor] === this.searchStamp || this.grains[neighbor] !== grain) continue;
          this.seen[neighbor] = this.searchStamp;
          this.region[size++] = neighbor;
        }
      }
    }
    return size;
  }

  private regionReachesRightWall(size: number): boolean {
    for (let i = 0; i < size; i++) {
      if (this.region[i] % WIDTH === LAST_X) return true;
    }
    return false;
  }
}
