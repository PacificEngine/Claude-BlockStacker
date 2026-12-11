import { Bag } from './bag';
import type { ModeRules } from './modes';
import { cellsOf, spawnPiece, tryMove, tryRotate } from './pieces';
import type { ActivePiece } from './pieces';
import type { ClearOutcome, Playfield, PlayfieldView } from './playfield';
import { createRng } from './rng';
import { Tally } from './tally';
import { AutoRepeat, Gravity, LockDelay, isDue } from './timers';
import type { Direction } from './timers';
import type { Action, Block, GameEvent, InputEvent, ModeId, PieceType, Point, Rng, VanishedCell } from './types';

export interface GameTiming {
  autoRepeatDelayMs: number;
  autoRepeatIntervalMs: number;
}

export interface GameConfig {
  mode: ModeRules;
  seed: number;
  timing: GameTiming;
}

export type GameStatus = 'countdown' | 'playing' | 'paused' | 'finished';

export interface QueuedPiece {
  type: PieceType;
  blocks: Block[];
}

export interface GameState {
  status: GameStatus;
  countdownMs: number;
  playfield: PlayfieldView;
  active: ActivePiece | null;
  ghost: Point[] | null;
  hold: QueuedPiece | null;
  holdUsed: boolean;
  next: QueuedPiece[];
  score: number;
  lines: number;
  level: number;
  elapsedMs: number;
  combo: number;
  finishReason: 'topOut' | 'goal' | null;
  mode: ModeId;
  clearing: { cells: VanishedCell[]; ageMs: number } | null;
}

type FinishReason = 'topOut' | 'goal';

interface ClearStage {
  view: PlayfieldView | null;
  cells: VanishedCell[];
  during: GameEvent[];
  after: GameEvent[];
}

interface Clearing {
  stages: ClearStage[];
  msLeft: number;
  spawnAfter: boolean;
}

export const CLEAR_MS = 300;

const COUNTDOWN_MS = 3000;
const NEXT_QUEUE_LENGTH = 5;
const SOFT_DROP_POINTS_PER_ROW = 1;
const HARD_DROP_POINTS_PER_ROW = 2;
const DIRECTION_DX: Record<Direction, number> = { left: -1, right: 1 };

const STAGED_EVENTS: GameEvent['type'][] = ['vanish', 'bomb', 'colorPop'];
const isStaged = (event: GameEvent): boolean => STAGED_EVENTS.includes(event.type);

function stagesOf(events: GameEvent[]): ClearStage[] {
  const stages: ClearStage[] = [];
  for (const event of events) {
    if (event.type === 'vanish') {
      const view: PlayfieldView | null = event.board ? { kind: 'cells', grid: event.board } : null;
      stages.push({ view, cells: event.cells, during: [], after: [] });
    } else if (stages.length > 0) {
      const stage = stages[stages.length - 1];
      if (event.type === 'bomb') stage.after.push(event);
      else stage.during.push(event);
    }
  }
  return stages;
}

const isDirection = (action: Action): action is Direction => action === 'left' || action === 'right';
const carriesThroughCountdown = (action: Action): boolean => isDirection(action) || action === 'softDrop';

export class Game {
  private readonly mode: ModeRules;
  private readonly rng: Rng;
  private readonly bag: Bag;
  private readonly playfield: Playfield;
  private readonly queue: QueuedPiece[] = [];
  private events: GameEvent[] = [];
  private status: GameStatus = 'countdown';
  private countdownMs = COUNTDOWN_MS;
  private active: ActivePiece | null = null;
  private hold: QueuedPiece | null = null;
  private holdUsed = false;
  private readonly tally: Tally;
  private elapsedMs = 0;
  private finishReason: FinishReason | null = null;
  private readonly autoRepeat: AutoRepeat;
  private readonly lockDelay = new LockDelay();
  private readonly gravity = new Gravity();
  private readonly heldThroughCountdown = new Set<Action>();
  private clearing: Clearing | null = null;

  constructor(config: GameConfig) {
    this.mode = config.mode;
    this.autoRepeat = new AutoRepeat(config.timing.autoRepeatDelayMs, config.timing.autoRepeatIntervalMs);
    this.rng = createRng(config.seed);
    this.bag = new Bag(this.rng);
    this.playfield = config.mode.createPlayfield();
    this.tally = new Tally(config.mode.backToBack);
    const first = this.deal();
    while (this.queue.length < NEXT_QUEUE_LENGTH) this.queue.push(this.deal());
    this.spawn(first);
  }

  handle(event: InputEvent): void {
    if (!event.pressed) {
      this.heldThroughCountdown.delete(event.action);
      return this.release(event.action);
    }
    if (event.action === 'pause') return this.togglePause();
    if (this.status === 'countdown' && carriesThroughCountdown(event.action)) this.heldThroughCountdown.add(event.action);
    if (this.status === 'playing') this.press(event.action);
  }

  update(dtMs: number): void {
    const offeredMs = this.status === 'countdown' ? this.runCountdown(dtMs) : dtMs;
    if (this.status !== 'playing' || offeredMs <= 0) return;
    const playMs = Math.min(offeredMs, this.msUntilTimeGoal());
    this.elapsedMs += playMs;
    const freeMs = this.runClearing(playMs);
    if (freeMs > 0) this.advance(freeMs);
    if (freeMs > 0 && this.status === 'playing' && !this.clearing) {
      this.applyOutcome(this.playfield.tick(freeMs, this.rng, this.active ? cellsOf(this.active) : []));
      this.settle();
    }
    if (this.status === 'playing' && this.msUntilTimeGoal() <= 0) this.finish('goal');
  }

  get state(): GameState {
    return {
      status: this.status,
      countdownMs: this.countdownMs,
      playfield: this.clearing?.stages[0].view ?? this.playfield.view(),
      active: this.active,
      ghost: this.active ? cellsOf(this.landed(this.active)) : null,
      hold: this.hold,
      holdUsed: this.holdUsed,
      next: [...this.queue],
      score: this.tally.score,
      lines: this.tally.lines,
      level: this.tally.level,
      elapsedMs: this.elapsedMs,
      combo: this.tally.combo,
      finishReason: this.finishReason,
      mode: this.mode.id,
      clearing: this.clearing ? { cells: this.clearing.stages[0].cells, ageMs: CLEAR_MS - this.clearing.msLeft } : null,
    };
  }

  drainEvents(): GameEvent[] {
    const drained = this.events;
    this.events = [];
    return drained;
  }

  private readonly collides = (cells: Point[]): boolean => this.playfield.collides(cells);

  private deal(): QueuedPiece {
    const type = this.bag.next();
    return { type, blocks: this.mode.decorate(type, this.rng) };
  }

  private takeNext(): QueuedPiece {
    this.queue.push(this.deal());
    return this.queue.shift() as QueuedPiece;
  }

  private runCountdown(dtMs: number): number {
    this.countdownMs -= dtMs;
    if (!isDue(this.countdownMs)) return 0;
    const leftoverMs = Math.max(0, -this.countdownMs);
    this.countdownMs = 0;
    this.status = 'playing';
    this.pressHeldKeys();
    return leftoverMs;
  }

  private pressHeldKeys(): void {
    for (const action of this.heldThroughCountdown) this.press(action);
    this.heldThroughCountdown.clear();
  }

  private togglePause(): void {
    if (this.status === 'playing') this.status = 'paused';
    else if (this.status === 'paused') this.status = 'playing';
  }

  private press(action: Action): void {
    if (isDirection(action)) return this.pressDirection(action);
    if (action === 'softDrop') {
      this.gravity.pressSoftDrop(this.tally.level);
      return this.settle();
    }
    if (action === 'hardDrop') return this.hardDrop();
    if (action === 'rotateCW') return this.rotate(1);
    if (action === 'rotateCCW') return this.rotate(-1);
    if (action === 'hold') this.holdActive();
  }

  private release(action: Action): void {
    if (isDirection(action)) return this.releaseDirection(action);
    if (action === 'softDrop') this.gravity.releaseSoftDrop(this.tally.level);
  }

  private pressDirection(direction: Direction): void {
    if (this.autoRepeat.press(direction)) this.shift(direction);
  }

  private releaseDirection(direction: Direction): void {
    const fallback = this.autoRepeat.release(direction);
    if (fallback && this.status === 'playing') this.shift(fallback);
  }

  private isGrounded(): boolean {
    return this.active !== null && tryMove(this.active, 0, 1, this.collides) === null;
  }

  private landed(piece: ActivePiece): ActivePiece {
    let resting = piece;
    let lower = tryMove(resting, 0, 1, this.collides);
    while (lower) {
      resting = lower;
      lower = tryMove(resting, 0, 1, this.collides);
    }
    return resting;
  }

  private tryShift(dx: number): boolean {
    if (!this.active) return false;
    const moved = tryMove(this.active, dx, 0, this.collides);
    if (!moved) return false;
    const wasGrounded = this.isGrounded();
    this.active = moved;
    this.emit({ type: 'move' });
    if (wasGrounded) this.lockDelay.grantReset();
    return true;
  }

  private tryFall(): boolean {
    if (!this.active) return false;
    const lower = tryMove(this.active, 0, 1, this.collides);
    if (!lower) return false;
    this.active = lower;
    this.lockDelay.reachRow(lower.y);
    return true;
  }

  private fall(): boolean {
    if (!this.tryFall()) return false;
    if (this.gravity.softDropping) this.tally.addPoints(SOFT_DROP_POINTS_PER_ROW);
    return true;
  }

  private shift(direction: Direction): void {
    if (this.tryShift(DIRECTION_DX[direction])) this.settle();
  }

  private slideToWall(direction: Direction): boolean {
    let moved = false;
    while (this.tryShift(DIRECTION_DX[direction])) moved = true;
    return moved;
  }

  private dropToFloor(): boolean {
    let moved = false;
    while (this.fall()) moved = true;
    return moved;
  }

  private settle(): void {
    let moved = true;
    while (moved && this.active) {
      const direction = this.autoRepeat.direction;
      const slid = this.autoRepeat.slidingToWall && direction !== null && this.slideToWall(direction);
      const dropped = this.gravity.isInstant(this.tally.level) && this.dropToFloor();
      moved = slid || dropped;
    }
  }

  private rotate(dir: 1 | -1): void {
    if (!this.active) return;
    const rotated = tryRotate(this.active, dir, this.collides);
    if (!rotated) return;
    const wasGrounded = this.isGrounded();
    this.active = rotated;
    this.emit({ type: 'rotate' });
    const reachedNewRow = this.lockDelay.reachRow(rotated.y);
    if (wasGrounded && !reachedNewRow) this.lockDelay.grantReset();
    this.settle();
  }

  private hardDrop(): void {
    if (!this.active) return;
    const resting = this.landed(this.active);
    this.tally.addPoints((resting.y - this.active.y) * HARD_DROP_POINTS_PER_ROW);
    this.active = resting;
    this.emit({ type: 'hardDrop' });
    this.lockActive();
  }

  private holdActive(): void {
    if (!this.active || this.holdUsed) return;
    const incoming = this.hold ?? this.takeNext();
    this.hold = { type: this.active.type, blocks: this.active.blocks };
    this.holdUsed = true;
    this.emit({ type: 'hold' });
    this.spawn(incoming);
  }

  private spawn(queued: QueuedPiece): void {
    const piece = spawnPiece(queued.type, queued.blocks);
    if (this.collides(cellsOf(piece))) return this.finish('topOut');
    this.active = piece;
    this.lockDelay.restart(piece.y);
    this.gravity.restart(this.tally.level);
    this.settle();
  }

  private lockActive(): void {
    if (!this.active) return;
    const outcome = this.playfield.lock(this.active);
    this.active = null;
    this.emit({ type: 'lock' });
    this.tally.pieceLocked();
    this.holdUsed = false;
    this.applyOutcome(outcome);
    if (this.status === 'playing' && !this.clearing) this.spawn(this.takeNext());
  }

  private runClearing(ms: number): number {
    const clearing = this.clearing;
    if (!clearing) return ms;
    this.autoRepeat.charge(ms);
    clearing.msLeft -= ms;
    while (clearing.msLeft <= 0) {
      const done = clearing.stages.shift() as ClearStage;
      this.events.push(...done.after);
      if (clearing.stages.length === 0) return this.endClearing(-clearing.msLeft);
      clearing.msLeft += CLEAR_MS;
      this.startStage(clearing.stages[0]);
    }
    return 0;
  }

  private beginClearing(stages: ClearStage[]): void {
    this.clearing = { stages, msLeft: CLEAR_MS, spawnAfter: this.active === null };
    this.startStage(stages[0]);
  }

  private startStage(stage: ClearStage): void {
    this.events.push(...stage.during);
  }

  private endClearing(leftoverMs: number): number {
    const spawnAfter = this.clearing?.spawnAfter ?? false;
    this.clearing = null;
    if (spawnAfter && this.status === 'playing') this.spawn(this.takeNext());
    return leftoverMs;
  }

  private msUntilTimeGoal(): number {
    const goal = this.mode.goal;
    return goal.kind === 'time' ? Math.max(0, goal.ms - this.elapsedMs) : Infinity;
  }

  private applyOutcome(outcome: ClearOutcome | null): void {
    if (!outcome) return;
    const levelBefore = this.tally.level;
    const stages = stagesOf(outcome.events.filter(isStaged));
    this.events.push(...this.tally.credit({ ...outcome, events: outcome.events.filter((event) => !isStaged(event)) }));
    if (this.tally.level > levelBefore) this.gravity.quicken(this.tally.level);
    const goal = this.mode.goal;
    if (goal.kind === 'lines' && this.tally.lines >= goal.lines) return this.finish('goal');
    if (stages.length > 0) this.beginClearing(stages);
  }

  private finish(reason: FinishReason): void {
    this.status = 'finished';
    this.finishReason = reason;
    this.active = null;
    this.emit({ type: 'finished', reason });
  }

  private emit(event: GameEvent): void {
    this.events.push(event);
  }

  private advance(dtMs: number): void {
    let remainingMs = dtMs;
    for (;;) {
      const stepMs = Math.min(remainingMs, this.msUntilNextTimer());
      this.elapseTimers(stepMs);
      remainingMs -= stepMs;
      const fired = this.fireDueTimers();
      if (this.status !== 'playing' || (!fired && remainingMs <= 0)) return;
    }
  }

  private msUntilNextTimer(): number {
    const lockMs = this.isGrounded() ? this.lockDelay.msRemaining : Infinity;
    return Math.max(0, Math.min(this.autoRepeat.msUntilRepeat(), this.gravity.msUntilDrop(), lockMs));
  }

  private elapseTimers(stepMs: number): void {
    this.autoRepeat.elapse(stepMs);
    if (this.isGrounded()) this.lockDelay.elapse(stepMs);
    this.gravity.elapse(stepMs);
  }

  private fireDueTimers(): boolean {
    const repeated = this.fireRepeat();
    const fell = this.fireGravity();
    const locked = this.fireLock();
    return repeated || fell || locked;
  }

  private fireRepeat(): boolean {
    const direction = this.autoRepeat.direction;
    const step = this.autoRepeat.takeDue();
    if (!direction || !step) return false;
    if (step === 'shift') this.tryShift(DIRECTION_DX[direction]);
    this.settle();
    return true;
  }

  private fireGravity(): boolean {
    if (!this.active || !this.gravity.takeDue(this.tally.level)) return false;
    if (this.fall()) this.settle();
    return true;
  }

  private fireLock(): boolean {
    if (!this.isGrounded() || !this.lockDelay.due) return false;
    this.lockActive();
    return true;
  }
}
