import { describe, expect, it } from 'vitest';
import { CLEAR_MS, Game } from './game';
import { createGrid } from './grid';
import { modeRules } from './modes';
import type { ModeRules } from './modes';
import { cellsOf } from './pieces';
import { CellPlayfield } from './playfield';
import type { Action, Grid } from './types';

const STEP_MS = 1000 / 120;
const TIMING = { autoRepeatDelayMs: 130, autoRepeatIntervalMs: 10 };
const SEED = 1;

const play = (game: Game, ms: number) => {
  for (let i = 0; i < Math.round(ms / STEP_MS); i++) game.update(STEP_MS);
};
const press = (game: Game, action: Action) => game.handle({ action, pressed: true });
const release = (game: Game, action: Action) => game.handle({ action, pressed: false });
const tap = (game: Game, action: Action) => {
  press(game, action);
  release(game, action);
};

const withGrid = (grid: Grid): ModeRules => ({
  ...modeRules('marathon'),
  createPlayfield: () => new CellPlayfield(grid),
});

const afterCountdown = (mode: ModeRules = modeRules('marathon')) => {
  const game = new Game({ mode, seed: SEED, timing: TIMING });
  play(game, 3000);
  return game;
};

const fill = (grid: Grid, y: number, gaps: number[]) => {
  grid[y] = grid[y].map((_, x) => (gaps.includes(x) ? null : { color: 0, bomb: false }));
};

const stackBelowSpawn = () => {
  const grid = createGrid();
  for (let y = 3; y < grid.length; y++) fill(grid, y, [0]);
  return grid;
};

const active = (game: Game) => game.state.active!;
const cellAt = (game: Game, x: number, y: number) => {
  const view = game.state.playfield;
  return view.kind === 'cells' ? view.grid[y][x] : null;
};
const eventTypes = (game: Game) => game.drainEvents().map((e) => e.type);

describe('game', () => {
  it('holds pieces back during the 3-2-1 countdown', () => {
    const game = new Game({ mode: modeRules('marathon'), seed: SEED, timing: TIMING });
    play(game, 1000);
    tap(game, 'hardDrop');
    expect(game.state.status).toBe('countdown');
    expect(game.state.score).toBe(0);
    expect(active(game).y).toBe(1);
  });

  it('acts on a key held through the countdown as soon as play begins', () => {
    const game = new Game({ mode: modeRules('marathon'), seed: SEED, timing: TIMING });
    play(game, 1000);
    press(game, 'right');
    play(game, 2000 + 155);
    expect(active(game).x).toBe(3 + 4);
  });

  it('ignores a hard drop held through the countdown', () => {
    const game = new Game({ mode: modeRules('marathon'), seed: SEED, timing: TIMING });
    press(game, 'hardDrop');
    play(game, 3000 + 10);
    expect(eventTypes(game)).not.toContain('lock');
  });

  it('locks a resting piece only after the 500 ms grace period', () => {
    const game = afterCountdown(withGrid(stackBelowSpawn()));
    play(game, 450);
    expect(eventTypes(game)).not.toContain('lock');
    play(game, 100);
    expect(eventTypes(game)).toContain('lock');
  });

  it('stops granting grace after 15 resets so a piece cannot stall forever', () => {
    const game = afterCountdown(withGrid(stackBelowSpawn()));
    for (let reset = 1; reset <= 15; reset++) {
      play(game, 400);
      tap(game, reset % 2 === 1 ? 'left' : 'right');
    }
    play(game, 400);
    tap(game, 'right');
    expect(eventTypes(game)).not.toContain('lock');
    play(game, 150);
    expect(eventTypes(game)).toContain('lock');
  });

  it('restarts the lock timer when a rotation kicks the piece down to a new lowest row, even with no resets left', () => {
    const grid = createGrid();
    grid[18][3] = { color: 0, bomb: false };
    fill(grid, 19, [5]);
    const game = afterCountdown(withGrid(grid));
    press(game, 'softDrop');
    play(game, 850);
    release(game, 'softDrop');
    for (let reset = 1; reset <= 15; reset++) {
      play(game, 100);
      tap(game, reset % 2 === 1 ? 'right' : 'left');
    }
    play(game, 100);
    tap(game, 'left');
    play(game, 300);
    tap(game, 'rotateCW');
    expect(active(game)).toMatchObject({ rotation: 1, x: 3, y: 19 });
    play(game, 200);
    expect(eventTypes(game)).not.toContain('lock');
  });

  it('slides a held direction after the auto-repeat delay', () => {
    const game = afterCountdown();
    press(game, 'right');
    play(game, 155);
    expect(active(game).x).toBe(3 + 4);
  });

  it('tucks an instantly sliding piece into an opening it falls past', () => {
    const grid = createGrid();
    for (let y = 0; y < grid.length; y++) {
      if (y !== 12 && y !== 13) fill(grid, y, [0, 1, 2, 3, 4, 5]);
    }
    const game = new Game({
      mode: withGrid(grid),
      seed: SEED,
      timing: { autoRepeatDelayMs: 130, autoRepeatIntervalMs: 0 },
    });
    play(game, 3000);
    press(game, 'right');
    play(game, 150);
    press(game, 'softDrop');
    play(game, 600);
    expect(active(game)).toMatchObject({ x: 7, y: 12 });
  });

  it('keeps sliding the next piece while the key stays held', () => {
    const game = afterCountdown();
    press(game, 'right');
    play(game, 300);
    tap(game, 'hardDrop');
    expect(active(game).x).toBe(3);
    play(game, 50);
    expect(Math.max(...cellsOf(active(game)).map((c) => c.x))).toBe(9);
  });

  it('obeys the latest of left and right, falling back on release', () => {
    const game = afterCountdown();
    press(game, 'left');
    press(game, 'right');
    play(game, 160);
    expect(active(game).x).toBe(6);
    release(game, 'right');
    play(game, 160);
    expect(active(game).x).toBe(2);
  });

  it('soft drops at 20 times gravity so the fall stays controllable', () => {
    const game = afterCountdown();
    press(game, 'softDrop');
    play(game, 525);
    expect(active(game).y).toBe(1 + 10);
    expect(game.state.score).toBe(10);
  });

  it('scores a hard drop at 2 per row and locks immediately', () => {
    const game = afterCountdown();
    tap(game, 'hardDrop');
    expect(game.state.score).toBe(2 * 19);
    expect(eventTypes(game)).toEqual(['hardDrop', 'lock']);
    expect(active(game).y).toBe(1);
  });

  it('lets hold swap only once per piece', () => {
    const game = afterCountdown();
    const first = active(game).type;
    const second = game.state.next[0].type;
    tap(game, 'hold');
    tap(game, 'hold');
    expect(active(game).type).toBe(second);
    expect(game.state.hold?.type).toBe(first);
  });

  it('clears a full row and awards points by level', () => {
    const grid = createGrid();
    fill(grid, 21, [4, 5]);
    const game = afterCountdown(withGrid(grid));
    tap(game, 'hardDrop');
    expect(game.state.lines).toBe(1);
    expect(game.state.score).toBe(100 * 1 + 2 * 19);
    expect(game.drainEvents()).toContainEqual({ type: 'clear', rows: 1 });
  });

  it('holds the board and the next piece until the cleared row stops blinking', () => {
    const grid = createGrid();
    fill(grid, 21, [4, 5]);
    grid[20][9] = { color: 0, bomb: false };
    const game = afterCountdown(withGrid(grid));
    tap(game, 'hardDrop');
    play(game, CLEAR_MS - 20);
    expect(game.state.active).toBeNull();
    expect(cellAt(game, 9, 20)).not.toBeNull();
    play(game, 40);
    expect(game.state.active).not.toBeNull();
    expect(cellAt(game, 9, 21)).not.toBeNull();
  });

  it('moves the next piece at once when a direction was held through the blink', () => {
    const grid = createGrid();
    fill(grid, 21, [4, 5]);
    const game = afterCountdown(withGrid(grid));
    tap(game, 'hardDrop');
    press(game, 'left');
    play(game, CLEAR_MS + 5);
    expect(active(game).x).toBeLessThan(3);
  });

  it('adds a combo bonus when the next piece clears a row too', () => {
    const grid = createGrid();
    fill(grid, 19, [3, 4, 5, 6]);
    fill(grid, 20, [3, 4, 5, 6]);
    fill(grid, 21, [4, 5]);
    const game = afterCountdown(withGrid(grid));
    tap(game, 'hardDrop');
    play(game, CLEAR_MS);
    tap(game, 'hardDrop');
    expect(game.state.lines).toBe(2);
    expect(game.state.score).toBe(2 * 19 + 100 + 2 * 18 + 100 + 50);
  });

  it('pays 1.5x for a 4-row clear that follows another, even with a quiet piece between', () => {
    const outcomes = [4, 0, 4];
    class ScriptedPlayfield extends CellPlayfield {
      override lock() {
        const rows = outcomes.shift() ?? 0;
        return rows === 0 ? null : { rows, lineCredit: rows, bonus: 0, events: [] };
      }
    }
    const game = afterCountdown({ ...modeRules('marathon'), createPlayfield: () => new ScriptedPlayfield() });
    tap(game, 'hardDrop');
    tap(game, 'hardDrop');
    tap(game, 'hardDrop');
    expect(game.state.score).toBe(3 * 2 * 19 + 800 + 800 * 1.5);
  });

  it('ends the game when a new piece cannot spawn', () => {
    const game = afterCountdown(withGrid(stackBelowSpawn()));
    tap(game, 'hardDrop');
    expect(game.state.status).toBe('finished');
    expect(game.state.finishReason).toBe('topOut');
    expect(game.drainEvents()).toContainEqual({ type: 'finished', reason: 'topOut' });
  });

  it('freezes gravity and the clock while paused', () => {
    const game = afterCountdown();
    const elapsedAtPause = game.state.elapsedMs;
    tap(game, 'pause');
    play(game, 5000);
    expect(game.state.status).toBe('paused');
    expect(active(game).y).toBe(1);
    expect(game.state.elapsedMs).toBe(elapsedAtPause);
    tap(game, 'pause');
    play(game, 1100);
    expect(active(game).y).toBe(2);
  });

  it('finishes a sprint the moment the goal line clears', () => {
    const grid = createGrid();
    fill(grid, 21, [4, 5]);
    const game = afterCountdown({
      ...modeRules('sprint'),
      goal: { kind: 'lines', lines: 1 },
      createPlayfield: () => new CellPlayfield(grid),
    });
    tap(game, 'hardDrop');
    expect(game.state.status).toBe('finished');
    expect(game.state.finishReason).toBe('goal');
    expect(game.state.active).toBeNull();
    expect(game.drainEvents()).toContainEqual({ type: 'finished', reason: 'goal' });
  });

  it('ends ultra when three minutes of play have passed', () => {
    class BottomlessPlayfield extends CellPlayfield {
      override lock() {
        return null;
      }
    }
    const game = afterCountdown({ ...modeRules('ultra'), createPlayfield: () => new BottomlessPlayfield() });
    play(game, 179000);
    expect(game.state.status).toBe('playing');
    play(game, 2000);
    expect(game.state.status).toBe('finished');
    expect(game.state.finishReason).toBe('goal');
    expect(game.state.elapsedMs).toBe(180000);
  });
});
