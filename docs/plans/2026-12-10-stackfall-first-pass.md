# Stackfall First Pass Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A playable browser build of Stackfall with all six modes, tight controls, three themes, high scores, settings, and synthesized chiptune music and sound effects.

**Architecture:** A pure, deterministic TypeScript core (`src/core`) owns every rule. It receives time as `dtMs` and randomness from a seeded generator, and has no access to the DOM, audio, storage or the clock. Each mode supplies a `Playfield` (cell grid or sand grains) and a piece decorator, and one `Game` engine runs them all. A thin shell (`src/input`, `src/render`, `src/audio`, `src/storage`, `src/ui`, `src/app.ts`) converts devices into `InputEvent`s, draws `GameState` on a canvas with the active `Theme`, plays music and SFX from `GameEvent`s, and persists settings and scores.

**Tech Stack:** TypeScript 5, Vite, Vitest (jsdom only where DOM is needed), Canvas 2D, Web Audio API, yarn.

**Spec:** `docs/specs/stackfall/stackfall.md`, `docs/specs/stackfall/twist-modes.md`, `docs/specs/stackfall/music.md`. Design: `docs/superpowers/specs/2026-12-10-stackfall-design.md`.

## Global Constraints

- `yarn` only; never npm, pnpm or bun.
- No code comments (per the developer's personal rules). Names carry the meaning.
- No runtime network requests, and no audio or image asset files. All sound is synthesized.
- Board: 10 columns × 20 visible rows + 2 hidden rows. Coordinates are `{ x, y }` with `y` growing downward, and row 0 is the top hidden row.
- Lock delay 500 ms, max 15 resets. Auto-repeat delay default 130 ms, interval default 10 ms (0 = instant to wall).
- Next queue length 5. Ghost default on. Countdown 3000 ms. Sprint goal 40 lines. Ultra limit 180 000 ms.
- Scoring: 100/300/500/800 × level; back-to-back 4-row × 1.5; combo 50 × combo × level; soft drop 1/row; hard drop 2/row.
- Level = 1 + floor(lines / 10).
- Game logic never reads a device; all input arrives as `InputEvent { action, pressed }`.
- Names from the high-score field are rendered with `textContent`, never `innerHTML`.
- Tests stay small and few: one test per behavior, no variant repeats (per the developer's personal rules).
- Commit locally after each task on branch `feature/stackfall-first-pass`. Never push.

## Review Focus

1. **A direction key held while a piece locks and the next spawns.** Expected: the new piece keeps auto-repeating in that direction without needing a new press. Test in Task 5.
2. **Left and right held at the same time.** Expected: the most recently pressed direction wins, and releasing it hands control back to the other key if it is still held. Test in Task 5.
3. **The window loses focus while a key is held (no keyup arrives).** Expected: every held action is released on `blur`, so the piece stops sliding. Test in Task 11.
4. **Returning to a backgrounded tab (one huge frame delta).** Expected: frame deltas are clamped to 100 ms, and the game auto-pauses when the page is hidden, so it never fast-forwards into a top out. Test in Task 14.
5. **Corrupt or foreign data in `localStorage`.** Expected: defaults load and the game plays. Test in Task 10.

---

## File Structure

```
index.html                         page shell, canvas, overlay root
src/styles.css                     layout + CSS variables set per theme
src/core/types.ts                  shared types and board constants
src/core/rng.ts                    seeded RNG
src/core/grid.ts                   cell-grid helpers
src/core/pieces.ts                 shapes, spawn, rotation kicks
src/core/bag.ts                    7-bag randomizer
src/core/scoring.ts                points, level, gravity
src/core/playfield.ts              Playfield interface + CellPlayfield
src/core/game.ts                   the engine
src/core/modes/index.ts            mode registry (ModeRules per ModeId)
src/core/modes/bomb.ts             BombPlayfield + bomb decorator
src/core/modes/color.ts            ColorPlayfield + color decorator
src/core/modes/sand.ts             SandPlayfield + sand decorator
src/storage/settings.ts            Settings load/save + defaults
src/storage/highscores.ts          per-mode top 10
src/input/keyboard.ts              KeyboardEvent -> InputEvent
src/input/gamepad.ts               Gamepad polling -> InputEvent
src/render/theme.ts                Theme interface + registry
src/render/themes/soft-modern.ts   default theme
src/render/themes/neon-night.ts
src/render/themes/pixel-arcade.ts
src/render/layout.ts               viewport -> board/panel rects
src/render/renderer.ts             draws GameState
src/audio/music-params.ts          intensity -> bpm/layers/transpose (pure)
src/audio/synth.ts                 AudioContext, voices, gain buses
src/audio/tunes.ts                 four original tunes as pattern data
src/audio/music.ts                 lookahead scheduler
src/audio/sfx.ts                   GameEvent -> sound
src/ui/screens.ts                  menu, settings, high scores, pause, game over (DOM)
src/app.ts                         wiring + fixed-step loop
src/main.ts                        entry
tests mirror src/ as *.test.ts beside each file
```

---

### Task 1: Scaffold, shared types, RNG and grid helpers

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore` (node_modules, dist, .superpowers), `index.html`, `src/main.ts` (empty for now), `src/core/types.ts`, `src/core/rng.ts`, `src/core/grid.ts`
- Test: `src/core/rng.test.ts`, `src/core/grid.test.ts`

**Interfaces:**
- Produces, in `types.ts`:
  ```ts
  export const BOARD_WIDTH = 10, VISIBLE_ROWS = 20, HIDDEN_ROWS = 2, BOARD_HEIGHT = 22;
  export type PieceType = 'I'|'O'|'T'|'S'|'Z'|'J'|'L';
  export const PIECE_TYPES: PieceType[];
  export type Rotation = 0|1|2|3;
  export interface Point { x: number; y: number }
  export interface Block { color: number; bomb: boolean }
  export type Grid = (Block | null)[][];
  export type ModeId = 'marathon'|'sprint'|'ultra'|'bomb'|'sand'|'color';
  export type Action = 'left'|'right'|'softDrop'|'hardDrop'|'rotateCW'|'rotateCCW'|'hold'|'pause';
  export interface InputEvent { action: Action; pressed: boolean }
  export type Rng = () => number;
  ```
- Produces `createRng(seed: number): Rng` (mulberry32, returns values in [0, 1)).
- Produces in `grid.ts`: `createGrid(): Grid`, `fullRows(grid): number[]` (ascending), `removeRows(grid, rows: number[]): Grid` (rows above shift down, empty rows added at top), `collapseColumns(grid): Grid` (each column's blocks fall to the bottom, keeping their order).

- [ ] **Step 1:** `git init`, `git checkout -b feature/stackfall-first-pass`, `yarn init -y`, `yarn add -D typescript vite vitest jsdom`. Scripts: `dev: vite`, `build: tsc --noEmit && vite build`, `test: vitest run`, `ts: tsc --noEmit`. `tsconfig` has `strict: true`.
- [ ] **Step 2: Write failing tests**
  ```ts
  it('replays the same sequence for the same seed so games are reproducible', () => {
    const a = createRng(42), b = createRng(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it('drops the rows above a cleared row by one', () => {
    const g = createGrid(); g[21] = Array(10).fill({ color: 0, bomb: false }); g[20][3] = { color: 1, bomb: false };
    const r = removeRows(g, fullRows(g));
    expect(r[21][3]).toEqual({ color: 1, bomb: false }); expect(r[20].every(c => c === null)).toBe(true);
  });
  it('lets floating blocks fall to the floor of their column', () => {
    const g = createGrid(); g[5][2] = { color: 3, bomb: false };
    expect(collapseColumns(g)[21][2]).toEqual({ color: 3, bomb: false });
  });
  ```
- [ ] **Step 3:** `yarn test` → FAIL (modules missing).
- [ ] **Step 4:** Implement `types.ts`, `rng.ts` and `grid.ts`. Grid helpers return new arrays and never mutate the input.
- [ ] **Step 5:** `yarn test` → PASS.
- [ ] **Step 6:** Commit `chore: scaffold Stackfall with a deterministic core foundation`.

### Task 2: Pieces, spawn and rotation with kicks

**Files:** Create `src/core/pieces.ts`. Test `src/core/pieces.test.ts`.

**Interfaces:**
- Consumes `PieceType`, `Rotation`, `Point`.
- Produces:
  ```ts
  export interface ActivePiece { type: PieceType; rotation: Rotation; x: number; y: number; blocks: Block[] }
  export function shapeCells(type: PieceType, rotation: Rotation): Point[];
  export function cellsOf(piece: ActivePiece): Point[];
  export function spawnPiece(type: PieceType, blocks: Block[]): ActivePiece;
  export function tryMove(piece: ActivePiece, dx: number, dy: number, collides: (cells: Point[]) => boolean): ActivePiece | null;
  export function tryRotate(piece: ActivePiece, dir: 1 | -1, collides: (cells: Point[]) => boolean): ActivePiece | null;
  ```
- `shapeCells` returns the 4 cells in a fixed order for each rotation. `blocks[i]` belongs to the i-th cell, so bombs and colors travel with their squares.
- The piece box is 4×4 for I and O and 3×3 for the rest. `spawnPiece` places the box at x = 3, y = 0, in the hidden rows.
- Kicks: the standard guideline offset tables (JLSTZ shared, I separate, O none), with the y sign flipped because y grows downward. The first test is the unkicked position.

- [ ] **Step 1: Write failing tests**
  ```ts
  const free = () => false;
  const wall = (cells: Point[]) => cells.some(c => c.x < 0 || c.x >= 10 || c.y >= 22);
  it('turns a T piece clockwise in place when there is room', () => {
    const t = tryRotate({ ...spawnPiece('T', blocks4()), y: 10 }, 1, free)!;
    expect(t.rotation).toBe(1); expect(t.x).toBe(3);
  });
  it('nudges a vertical I piece off the right wall so the rotation still happens', () => {
    const i = { ...spawnPiece('I', blocks4()), rotation: 1 as const, x: 7, y: 10 };
    const r = tryRotate(i, 1, wall)!;
    expect(r).not.toBeNull(); expect(cellsOf(r).every(c => c.x < 10)).toBe(true);
  });
  it('refuses the rotation when every kick is blocked', () => {
    expect(tryRotate({ ...spawnPiece('L', blocks4()), y: 10 }, 1, () => true)).toBeNull();
  });
  ```
- [ ] **Step 2:** Run `yarn test src/core/pieces.test.ts` → FAIL.
- [ ] **Step 3:** Implement `pieces.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: add pieces with forgiving rotation`.

### Task 3: 7-bag randomizer

**Files:** Create `src/core/bag.ts`. Test `src/core/bag.test.ts`.

**Interfaces:** Produces `class Bag { constructor(rng: Rng); next(): PieceType }`, a Fisher–Yates shuffle of `PIECE_TYPES` that refills when empty.

- [ ] **Step 1: Failing test**
  ```ts
  it('deals every shape exactly once per bag so no shape can go missing for long', () => {
    const bag = new Bag(createRng(7));
    for (let n = 0; n < 3; n++) expect(new Set(Array.from({ length: 7 }, () => bag.next())).size).toBe(7);
  });
  ```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. **Step 5:** Commit `feat: deal pieces from a shuffled bag`.

### Task 4: Scoring, level and gravity

**Files:** Create `src/core/scoring.ts`. Test `src/core/scoring.test.ts`.

**Interfaces:**
```ts
export function lineClearPoints(rows: number, level: number, backToBack: boolean): number;
export function isBackToBackEligible(rows: number): boolean;
export function comboPoints(combo: number, level: number): number;
export function levelFor(lines: number): number;
export function gravityMs(level: number): number;
```
- `lineClearPoints(4, L, true)` = 1200 × L. The 1.5× applies only when `rows === 4` and `backToBack` is true.
- `gravityMs(level)` = `1000 * (0.8 - (level - 1) * 0.007) ** (level - 1)`. It returns `0` for `level >= 20`, which means drop to the floor instantly.

- [ ] **Step 1: Failing tests**
  ```ts
  it('pays far more for four rows at once than four singles', () => {
    expect(lineClearPoints(4, 1, false)).toBe(800); expect(lineClearPoints(1, 1, false) * 4).toBe(400);
  });
  it('pays 1.5x for a four-row clear right after another', () => expect(lineClearPoints(4, 2, true)).toBe(2400));
  it('scales combos with the combo count and level', () => expect(comboPoints(3, 2)).toBe(300));
  it('levels up every 10 lines', () => { expect(levelFor(9)).toBe(1); expect(levelFor(10)).toBe(2); });
  it('keeps getting faster until pieces drop instantly at level 20', () => {
    expect(gravityMs(2)).toBeLessThan(gravityMs(1)); expect(gravityMs(20)).toBe(0);
  });
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: score clears and speed up with level`.

### Task 5: Playfield interface, CellPlayfield and the Game engine (Marathon)

**Files:** Create `src/core/playfield.ts`, `src/core/game.ts`, `src/core/modes/index.ts` (Marathon only for now). Test `src/core/game.test.ts`.

**Interfaces:**
- `playfield.ts`:
  ```ts
  export interface ClearOutcome { rows: number; lineCredit: number; bonus: number; events: GameEvent[] }
  export interface Playfield {
    collides(cells: Point[]): boolean;
    lock(piece: ActivePiece): ClearOutcome | null;
    tick(dtMs: number, rng: Rng): ClearOutcome | null;
    view(): PlayfieldView;
  }
  export type PlayfieldView = { kind: 'cells'; grid: Grid } | { kind: 'sand'; grains: Uint8Array; width: number; height: number };
  export class CellPlayfield implements Playfield { constructor(grid?: Grid) }
  ```
  - `rows` is the row count used for line-clear scoring (0–4). `lineCredit` is the count added to `lines`. `bonus` is mode points before the level multiplier. `null` means nothing cleared. `CellPlayfield.tick` always returns `null`.
- `modes/index.ts`:
  ```ts
  export interface ModeRules {
    id: ModeId;
    createPlayfield(): Playfield;
    decorate(type: PieceType, rng: Rng): Block[];
    goal: { kind: 'endless' } | { kind: 'lines'; lines: number } | { kind: 'time'; ms: number };
    backToBack: boolean;
  }
  export function modeRules(id: ModeId): ModeRules;
  ```
  The default decorate gives all 4 blocks `color = PIECE_TYPES.indexOf(type)` and `bomb: false`.
- `game.ts`:
  ```ts
  export interface GameTiming { autoRepeatDelayMs: number; autoRepeatIntervalMs: number }
  export interface GameConfig { mode: ModeRules; seed: number; timing: GameTiming }
  export type GameStatus = 'countdown' | 'playing' | 'paused' | 'finished';
  export interface QueuedPiece { type: PieceType; blocks: Block[] }
  export type GameEvent =
    | { type: 'move' } | { type: 'rotate' } | { type: 'lock' } | { type: 'hardDrop' } | { type: 'hold' }
    | { type: 'clear'; rows: number } | { type: 'levelUp'; level: number }
    | { type: 'bomb'; size: number } | { type: 'sandClear'; grains: number } | { type: 'colorPop'; chain: number }
    | { type: 'finished'; reason: 'topOut' | 'goal' };
  export interface GameState {
    status: GameStatus; countdownMs: number; playfield: PlayfieldView;
    active: ActivePiece | null; ghost: Point[] | null; hold: QueuedPiece | null; holdUsed: boolean; next: QueuedPiece[];
    score: number; lines: number; level: number; elapsedMs: number; combo: number;
    finishReason: 'topOut' | 'goal' | null; mode: ModeId;
  }
  export class Game {
    constructor(config: GameConfig);
    handle(event: InputEvent): void;
    update(dtMs: number): void;
    get state(): GameState;
    drainEvents(): GameEvent[];
  }
  ```
- Behavior to implement, all from the spec:
  - The countdown takes 3000 ms, then `playing`. During `countdown`, `paused` and `finished`, every action except `pause` is ignored. `pause` toggles `playing` ↔ `paused`. While paused, nothing advances.
  - Auto-repeat lives in the engine. A press moves once. After `autoRepeatDelayMs` it repeats every `autoRepeatIntervalMs`, and `0` slides to the wall. The most recent of left and right wins. Releasing it falls back to the other if that one is still held. The held state survives spawning.
  - Soft drop: while held, gravity is `min(gravityMs(level), 1000 / 30)` / 20 per row, and it scores 1 per row. Hard drop scores 2 per row and locks.
  - Lock delay: a grounded piece locks after 500 ms. A successful move or rotate while grounded resets the timer, up to 15 times. After that, it locks the moment it is grounded and the timer runs out with no resets left.
  - `gravityMs === 0` → the piece drops to its resting row on spawn and every step.
  - On lock: `playfield.lock(piece)` runs, outcomes are applied (score, lines, level, combo, back-to-back), then the next piece spawns. If the spawned piece collides, the status becomes `finished` with reason `topOut`.
  - Combo bookkeeping (works for both lock-time and tick-time clears): at each lock, if the previous locked piece produced no clear, set `combo = -1`. Then mark the new piece as not cleared. On the first clear attributed to that piece, `combo += 1`, and if `combo > 0` add `comboPoints(combo, level)`. Points are `lineClearPoints(rows, level, b2b) + bonus * level`.
  - Hold: swap with the held piece, or with the next piece if none is held. The swapped-in piece respawns at rotation 0. Hold works once per lock.
  - Ghost: the active piece's cells moved down as far as they go. `null` when there is no active piece.
  - Each `update` call adds `dtMs` to `elapsedMs` only while `playing`.

- [ ] **Step 1: Failing tests.** Use a helper `play(game, ms)` that calls `update` in 1000/120 ms steps, and an `afterCountdown()` helper.
  ```ts
  it('holds pieces back during the 3-2-1 countdown', ...)          // hardDrop during countdown -> score 0, piece still at spawn
  it('locks a resting piece only after the 500 ms grace period', ...) // grounded piece still active at 450 ms, locked by 550 ms
  it('stops granting grace after 15 resets so a piece cannot stall forever', ...)
  it('slides a held direction after the auto-repeat delay', ...)   // after 130+10*3 ms with defaults, x moved 4
  it('keeps sliding the next piece while the key stays held', ...) // Review Focus 1
  it('obeys the latest of left and right, falling back on release', ...) // Review Focus 2
  it('scores a hard drop at 2 per row and locks immediately', ...)
  it('lets hold swap only once per piece', ...)
  it('clears a full row and awards points by level', ...)          // seeded CellPlayfield grid with one gap
  it('ends the game when a new piece cannot spawn', ...)           // grid filled at spawn rows -> finished/topOut
  it('freezes gravity and the clock while paused', ...)
  ```
  Write each assertion against `state` (piece position, score, status) and `drainEvents()`, never against internals.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `playfield.ts` (CellPlayfield: `lock` writes blocks into the grid, removes full rows, and returns `{ rows, lineCredit: rows, bonus: 0, events: [] }` or `null`), `modes/index.ts` (Marathon), and `game.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat: add the game engine with tight controls and marathon rules`.

### Task 16: GitHub Pages deployment (run right after Task 5)

**Files:** Create `.github/workflows/deploy.yml`. Modify `vite.config.ts`, and `index.html` if needed. No unit test: this is build configuration. The workflow's own sub-path check (below) guards it in CI.

**Interfaces:**
- Produces `vite.config.ts` that exports a config with `base: '/Claude-BlockStacker/'` when `command === 'build'` and `'/'` otherwise (use `defineConfig(({ command }) => ...)`), keeping the existing vitest settings.
- The workflow has `on: push: branches: [main]` plus `workflow_dispatch`. Its permissions are `contents: read`, `pages: write` and `id-token: write`, and its concurrency group is `pages`.
  - The `build` job uses `actions/checkout@v4` and `actions/setup-node@v4` with `node-version: 22` and `cache: yarn`. It then runs `yarn install --frozen-lockfile`, `yarn test` and `yarn build`, followed by `actions/configure-pages@v5` and `actions/upload-pages-artifact@v3` with `path: dist`.
  - The `deploy` job needs `build`, uses the `github-pages` environment, and runs `actions/deploy-pages@v4`.

- The `build` job runs a step after `yarn build` that fails the run unless `dist/index.html` contains `/Claude-BlockStacker/assets/`: `grep -q '/Claude-BlockStacker/assets/' dist/index.html`.

- [ ] **Step 1:** Run `yarn build` before the change. The check `grep -q '/Claude-BlockStacker/assets/' dist/index.html` fails (RED).
- [ ] **Step 2:** Change `vite.config.ts`, and add the workflow.
- [ ] **Step 3:** Run `yarn build && grep -q '/Claude-BlockStacker/assets/' dist/index.html` → it passes. `yarn test` still passes, and `yarn dev` still serves from `/`.
- [ ] **Step 4:** Commit `ci: deploy the game to GitHub Pages`.

### Task 6: Sprint and Ultra goals

**Files:** Modify `src/core/modes/index.ts`, `src/core/game.ts`. Test: add to `src/core/game.test.ts`.

**Interfaces:** `modeRules('sprint').goal = { kind: 'lines', lines: 40 }`, `modeRules('ultra').goal = { kind: 'time', ms: 180000 }`. When the goal is reached, the game sets `status = 'finished'`, `finishReason = 'goal'`, and emits `finished`.

- [ ] **Step 1: Failing tests**
  ```ts
  it('finishes a sprint the moment the 40th line clears', ...)  // CellPlayfield preloaded so one drop crosses 40 lines (pass grid via a test-only mode built on CellPlayfield(grid))
  it('ends ultra when three minutes of play have passed', ...)  // play(game, 180000) -> finished/goal
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: add sprint and ultra goals`.

### Task 7: Bomb mode

**Files:** Create `src/core/modes/bomb.ts`. Modify `src/core/modes/index.ts`. Test `src/core/modes/bomb.test.ts`.

**Interfaces:**
```ts
export const BOMB_CHANCE = 1 / 8, MAX_BLAST = 8, BLAST_POINTS_PER_SQUARE = 25;
export function blastSide(rowsThisPiece: number, stuckRows: number): number;
export function blastCells(center: Point, side: number): Point[];
export function decorateBomb(type: PieceType, rng: Rng): Block[];
export class BombPlayfield implements Playfield { constructor(grid?: Grid) }
```
- `blastSide` = `min(rowsThisPiece + stuckRows + 2, MAX_BLAST)`.
- `blastCells`: for an odd side, it extends `(s - 1) / 2` each way. For an even side, `s/2 - 1` left and down and `s/2` right and up, where up means smaller y. Cells off the board are dropped.
- `BombPlayfield.lock` follows the twist-modes spec order exactly: place the piece. Find completed rows. If none has a bomb, return `null`, because they become stuck. Otherwise, count stuck rows (full rows not completed by this piece), remove this piece's completed rows and collapse, detonate every bomb in the removed rows plus chained bombs (each once, same side) against the remaining board, clear the blast cells, then `collapseColumns`. Repeat for any full rows that now contain a bomb. Return `{ rows: removedRowCount capped at 4, lineCredit: removedRows + floor(blastSquares / 10), bonus: 25 * blastSquares, events: [{ type: 'bomb', size }] per detonation }`.
- Blast center after the collapse: a bomb at `(x, r)` in a removed row is centered at `(x, r + k)`, where `k` is the number of removed rows with `y > r`. A chained bomb (not in a removed row) uses its post-collapse position.
- `backToBack` is `true` for every mode except Sand.

- [ ] **Step 1: Failing tests**
  ```ts
  it('leaves a completed row without a bomb stuck on the board', ...)
  it('clears a bomb row and blasts a 3x3 around the bomb', ...)
  it('grows the blast with every stuck row already on the board', ...)  // 1 new row + 2 stuck -> side 5
  it('caps the blast at 8x8', ...)
  it('places the extra row and column of an even blast up and to the right', ...) // blastCells({x:4,y:10},4)
  it('sets off a bomb caught in a blast', ...)
  it('drops blocks straight down into blast holes', ...)
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: add bomb mode with growing, chaining blasts`.

### Task 8: Color mode

**Files:** Create `src/core/modes/color.ts`. Modify `modes/index.ts`. Test `src/core/modes/color.test.ts`.

**Interfaces:**
```ts
export const MATCH_COLORS = 4, MIN_GROUP = 4, POP_POINTS_PER_SQUARE = 10;
export function decorateColor(type: PieceType, rng: Rng): Block[];
export class ColorPlayfield implements Playfield { constructor(grid?: Grid) }
```
- `decorateColor` gives each block its own color in `0..3`.
- `lock` loop:
  1. Remove full rows (`removeRows`).
  2. Remove same-color groups of `>= 4` with 4-way connectivity.
  3. `collapseColumns`.
  4. Repeat while anything cleared.

  Chain step `k` starts at 1. Return `rows` = full rows removed on the first pass (cap 4), `lineCredit` = all full rows + floor(total popped / 10), `bonus` = Σ 10 × groupSize × k, and `colorPop` events with `chain: k`.

- [ ] **Step 1: Failing tests**
  ```ts
  it('pops four touching squares of one color', ...)
  it('drops squares into the gap and chains a second pop', ...)  // asserts bonus includes the ×2 chain step and two colorPop events
  it('still clears full rows', ...)
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: add color matching mode with chains`.

### Task 9: Sand mode

**Files:** Create `src/core/modes/sand.ts`. Modify `modes/index.ts`. Test `src/core/modes/sand.test.ts`.

**Interfaces:**
```ts
export const GRAINS_PER_CELL = 6, SAND_COLORS = 4, GRAINS_PER_LINE = 360;
export function decorateSand(type: PieceType, rng: Rng): Block[];
export class SandPlayfield implements Playfield { constructor(); }
```
- `decorateSand` gives one random color in `0..3` to all 4 blocks.
- Grains are stored as a `Uint8Array` of `60 × 132` (0 = empty, color + 1 otherwise).
- `collides(cells)`: true if any cell is out of bounds or any grain lies in its 6×6 region.
- `lock(piece)`: writes 36 grains per cell and returns `null`. Clears only happen in `tick`.
- `tick(dtMs, rng)`: run one physics pass per 1000/120 ms accumulated. Each pass goes bottom-up and alternates scan direction each pass. A grain moves down. If blocked, it moves diagonally down-left or down-right, choosing with `rng` when both are open. After each pass, remove any 8-connected same-color region touching both x = 0 and x = 59. Return `{ rows: 0, lineCredit: carried floor(removed / 360), bonus: removed, events: [{ type: 'sandClear', grains }] }` or `null`.
- `view()` returns `{ kind: 'sand', grains, width: 60, height: 132 }`.

- [ ] **Step 1: Failing tests**
  ```ts
  it('crumbles a landed piece into sand that slides off a ledge', ...)  // lock an O above an empty column edge, tick until settled, grains spread wider than 12
  it('clears a single-color path that reaches from wall to wall', ...)
  it('keeps a wall-to-wall band of mixed colors', ...)
  it('stops pieces at the sand surface', ...)  // collides true for a cell overlapping grains
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. Check that `tick` on a full board takes under 4 ms in the test (`performance.now()`) as a guard against slow sand.
- [ ] **Step 5:** Commit `feat: add sand mode with crumbling pieces`.

### Task 10: Settings and high scores storage

**Files:** Create `src/storage/settings.ts`, `src/storage/highscores.ts`. Tests beside them.

**Interfaces:**
```ts
export interface KeyValueStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
export interface Settings {
  themeId: string; ghost: boolean; autoRepeatDelayMs: number; autoRepeatIntervalMs: number;
  bindings: Record<Action, string[]>; musicVolume: number; sfxVolume: number; muted: boolean;
}
export const DEFAULT_SETTINGS: Settings;
export function loadSettings(store: KeyValueStore): Settings;
export function saveSettings(store: KeyValueStore, s: Settings): void;

export interface ScoreEntry { name: string; score: number; timeMs: number; lines: number; level: number; at: number }
export type HighScores = Record<ModeId, ScoreEntry[]>;
export function loadHighScores(store: KeyValueStore): HighScores;
export function rankOf(scores: HighScores, mode: ModeId, entry: ScoreEntry): number | null;
export function addScore(scores: HighScores, mode: ModeId, entry: ScoreEntry): HighScores;
export function saveHighScores(store: KeyValueStore, s: HighScores): void;
```
- Default bindings:
  - left `ArrowLeft`, right `ArrowRight`
  - softDrop `ArrowDown`, hardDrop `Space`
  - rotateCW `ArrowUp` + `KeyX`, rotateCCW `KeyZ` + `ControlLeft`
  - hold `KeyC` + `ShiftLeft`
  - pause `Escape` + `KeyP`
- Keys `stackfall.settings` and `stackfall.highscores`.
- Load merges valid fields over the defaults. Anything malformed falls back to the default. Store errors are caught.
- Sprint ranks by `timeMs` ascending. Every other mode ranks by `score` descending. A list keeps 10 entries. `rankOf` returns the 0-based position or `null`.

- [ ] **Step 1: Failing tests**
  ```ts
  it('falls back to defaults when stored settings are corrupt', ...)   // Review Focus 5: '{not json' and '{"ghost":"yes"}'
  it('remembers settings across a reload', ...)
  it('ranks sprint by fastest time and keeps only the top 10', ...)
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: persist settings and per-mode high scores`.

### Task 11: Keyboard and gamepad input

**Files:** Create `src/input/keyboard.ts`, `src/input/gamepad.ts`. Test `src/input/keyboard.test.ts` (jsdom).

**Interfaces:**
```ts
export function attachKeyboard(target: Window, bindings: () => Record<Action, string[]>, emit: (e: InputEvent) => void): () => void;
export function createGamepadPoller(emit: (e: InputEvent) => void): { poll(): void };
```
- Keyboard: map `event.code` through the bindings. Ignore `event.repeat`. Call `preventDefault` on bound keys. On `blur`, emit `pressed: false` for every held action. Returns a detach function.
- Gamepad (standard mapping):
  - d-pad left 14 / right 15 / down 13 / up 12 = hardDrop
  - A 0 = rotateCW, B 1 = rotateCCW
  - LB 4 / RB 5 = hold, Start 9 = pause
  - Edge-detect on each `poll()`.

- [ ] **Step 1: Failing tests**
  ```ts
  it('turns a bound key into a press and release', ...)
  it('releases held keys when the window loses focus', ...)   // Review Focus 3
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat: route keyboard and gamepad through one action layer`.

### Task 12: Themes, layout and renderer

**Files:** Create `src/render/theme.ts`, `src/render/themes/*.ts`, `src/render/layout.ts`, `src/render/renderer.ts`, `src/styles.css`. Test `src/render/layout.test.ts`.

**Interfaces:**
```ts
export interface Theme {
  id: string; name: string;
  cssVars: Record<string, string>;
  boardBackground: string; gridLine: string | null;
  pieceColors: string[];
  matchColors: string[];
  drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, style: { ghost: boolean; bomb: boolean }): void;
  drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, level: number): void;
  font: string;
}
export const THEMES: Theme[];
export function themeById(id: string): Theme;
export interface Layout { cell: number; board: Rect; panel: Rect }
export function computeLayout(width: number, height: number): Layout;
export function render(ctx: CanvasRenderingContext2D, state: GameState, theme: Theme, layout: Layout, showGhost: boolean): void;
```
- `pieceColors` has 7 entries. `matchColors` has 4 distinct colors, used by color and sand modes.
- `themeById` falls back to Soft Modern.
- The three themes follow the approved mockups:
  - Soft Modern: slate background, flat rounded blocks.
  - Neon Night: purple glow outlines that brighten with level.
  - Pixel Arcade: bevelled blocks, scanlines, retro palette.
- `computeLayout` fits a 10 × 20 board plus a side panel 6 cells wide inside the viewport with integer cell sizes. If the viewport is taller than it is wide, the panel moves above the board, so a phone layout works later.
- The panel shows score, level, lines, time, hold, and next 5. The countdown digit is drawn centered on the board.
- Sand draws grains as `cell / 6` squares.
- A bomb block draws a distinct marker in every theme.

- [ ] **Step 1: Failing test**
  ```ts
  it('fits the board and panel inside any viewport, stacking them on a tall screen', ...)  // 1280x800 side by side; 390x844 panel above; both rects inside the viewport
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. Renderer and themes are checked visually in Task 15.
- [ ] **Step 5:** Commit `feat: draw the game with switchable themes`.

### Task 13: Music and sound effects

**Files:** Create `src/audio/music-params.ts`, `src/audio/synth.ts`, `src/audio/tunes.ts`, `src/audio/music.ts`, `src/audio/sfx.ts`. Test `src/audio/music-params.test.ts`.

**Interfaces:**
```ts
export type TuneId = 'classic' | 'bomb' | 'sand' | 'color';
export function tuneFor(mode: ModeId): TuneId;
export function musicIntensity(mode: ModeId, level: number, lines: number, elapsedMs: number): number;
export function musicParams(intensity: number): { bpm: number; layers: number; transpose: number };
export class Music { constructor(synth: Synth); start(tune: TuneId): void; setIntensity(i: number): void; pause(): void; resume(): void; stop(): void }
export class Synth { constructor(); unlock(): void; setVolumes(music: number, sfx: number, muted: boolean): void; /* voices */ }
export function playSfx(synth: Synth, event: GameEvent): void;
```
- `musicIntensity`:
  - Marathon and the twist modes: `min(1, (level - 1) / 14)`.
  - Sprint: `0.4 + 0.6 * min(1, lines / 40)`.
  - Ultra: `0.4 + 0.6 * min(1, elapsedMs / 180000)`.
- `musicParams`:
  - `bpm` = round(120 + 60 × i).
  - `layers` = 1 + floor(i × 4.999), so 1–5 in the order bass+beat, drums, lead, arpeggio, harmony.
  - `transpose` = 2 × floor(i × 3), in semitones, 0/2/4/6.
- `Music` schedules on `AudioContext.currentTime` with a 100 ms lookahead every 25 ms. It applies bpm changes at the next bar and transpose changes at the next 4-bar phrase.
- Tunes are original, written as per-layer 16-step patterns over a chord progression in `tunes.ts`. Each tune has a different key, progression, and rhythm feel.
- `Synth` uses square and pulse oscillators (via `PeriodicWave`), triangle, and a noise buffer, routed through music and sfx gain buses to the destination. If `AudioContext` is missing, it is a no-op.

- [ ] **Step 1: Failing tests**
  ```ts
  it('starts sprint and ultra at mid intensity and builds with progress', ...)
  it('adds layers, tempo and key lifts as intensity rises', ...)  // params(0) -> 120 bpm, 1 layer, 0; params(1) -> 180, 5, 6
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. The sound itself is checked by ear in Task 15.
- [ ] **Step 5:** Commit `feat: add original chiptune music that builds with the game`.

### Task 14: Screens, app wiring and the loop

**Files:** Create `src/ui/screens.ts`, `src/app.ts`. Modify `src/main.ts`, `index.html`. Test `src/app.test.ts`.

**Interfaces:**
```ts
export const FIXED_STEP_MS = 1000 / 120, MAX_FRAME_MS = 100;
export function stepsFor(accumulatorMs: number, frameMs: number): { steps: number; remainder: number };
export function startApp(root: HTMLElement): void;
```
- `stepsFor` clamps `frameMs` to `MAX_FRAME_MS`, then returns whole fixed steps plus the remainder.
- Loop, each frame:
  1. Poll the gamepad.
  2. Pass queued `InputEvent`s to `game.handle`.
  3. Run `game.update(FIXED_STEP_MS)` × steps.
  4. Drain events to sfx and music.
  5. Update the music intensity.
  6. Render.
- On `visibilitychange` to hidden: pause the game if it is playing.
- Screens (DOM overlays, styled by theme CSS vars):
  - **Menu:** six modes, Settings, High Scores.
  - **Settings:** theme select, ghost toggle, auto-repeat delay and interval sliders, key rebinding ("press a key"), music and sfx volume, mute.
  - **High scores:** tabbed by mode.
  - **Pause:** Resume, Menu.
  - **Game over:** score, lines, level, time, plus Sprint time headline and a name entry (max 8 chars) if `rankOf` is not null. Buttons: Play Again, Menu. The new entry is highlighted.
- M toggles mute anywhere. A mute button is always visible.
- `Synth.unlock()` runs on the first keydown or pointerdown.
- Sprint top-outs record nothing.
- Each game seeds from `Date.now()`.

- [ ] **Step 1: Failing test**
  ```ts
  it('never fast-forwards more than 100 ms after a long stall', () => {   // Review Focus 4
    expect(stepsFor(0, 5000).steps).toBe(Math.floor(100 / FIXED_STEP_MS));
  });
  ```
- [ ] **Step 2–4:** FAIL → implement → PASS. Run `yarn ts` and `yarn test` → clean.
- [ ] **Step 5:** Commit `feat: wire menus, settings and the game loop`.

### Task 15: Play-test and polish

- [ ] **Step 1:** Run `yarn dev` and open it in the browser pane.
- [ ] **Step 2:** For each mode, start a game. Confirm the countdown, movement, auto-repeat, rotation at walls, hold, ghost toggle, pause, game over, high score entry, and Play Again.
- [ ] **Step 3:** Switch each theme and take a screenshot of each.
- [ ] **Step 4:** Listen to each tune at low and high intensity. Tweak `tunes.ts` patterns if anything clashes.
- [ ] **Step 5:** Fix defects through TDD: a failing core test first where the defect is in rules.
- [ ] **Step 6:** Run `yarn ts && yarn test && yarn build` → all clean.
- [ ] **Step 7:** Ask the developer, then squash the branch into one commit explaining why.
