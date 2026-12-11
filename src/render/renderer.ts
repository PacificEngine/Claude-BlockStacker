import type { GameState, QueuedPiece } from '../core/game';
import { modeRules } from '../core/modes';
import { blastCells } from '../core/modes/bomb';
import { shapeCells } from '../core/pieces';
import type { ActivePiece } from '../core/pieces';
import type { PlayfieldView } from '../core/playfield';
import { BOARD_HEIGHT, BOARD_WIDTH, HIDDEN_ROWS, PIECE_TYPES } from '../core/types';
import type { Grid, ModeId, PieceType, Point, Rotation, VanishedCell } from '../core/types';
import { blinkLook, burstLook } from './effects';
import type { Burst } from './effects';
import type { Layout, Rect } from './layout';
import type { BlockStyle, Theme } from './theme';

interface PreviewShape {
  cells: Point[];
  minX: number;
  minY: number;
  columns: number;
  rows: number;
}

type LabelKey = 'hold' | 'score' | 'level' | 'lines' | 'linesLeft' | 'time' | 'next';

const ROTATIONS: Rotation[] = [0, 1, 2, 3];
const SHAPES = Object.fromEntries(
  PIECE_TYPES.map((type) => [type, ROTATIONS.map((rotation) => shapeCells(type, rotation))]),
) as Record<PieceType, Point[][]>;

const previewOf = (type: PieceType): PreviewShape => {
  const cells = shapeCells(type, 0);
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  return { cells, minX, minY, columns: Math.max(...xs) - minX + 1, rows: Math.max(...ys) - minY + 1 };
};

const PREVIEWS = Object.fromEntries(PIECE_TYPES.map((type) => [type, previewOf(type)])) as Record<
  PieceType,
  PreviewShape
>;

const LABELS: Record<LabelKey, string> = {
  hold: 'Hold',
  score: 'Score',
  level: 'Level',
  lines: 'Lines',
  linesLeft: 'Lines left',
  time: 'Time',
  next: 'Next',
};

const UPPER_LABELS = Object.fromEntries(
  Object.entries(LABELS).map(([key, label]) => [key, label.toUpperCase()]),
) as Record<LabelKey, string>;

const MATCH_COLOR_MODES: ModeId[] = ['color', 'sand'];
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MS_PER_CENTISECOND = 10;
const CENTISECONDS_PER_SECOND = 100;

const SIDE_PADDING = 0.5;
const SIDE_LABEL_SIZE = 0.45;
const SIDE_LABEL_GAP = 0.6;
const SIDE_VALUE_SIZE = 0.75;
const SIDE_VALUE_OFFSET = 0.5;
const SIDE_STAT_HEIGHT = 1.55;
const SIDE_LARGE_PREVIEW_HEIGHT = 2.2;
const SIDE_LARGE_PREVIEW_BLOCK = 0.9;
const SIDE_LARGE_PREVIEW_ADVANCE = 2.6;
const SIDE_SMALL_PREVIEW_HEIGHT = 1.5;
const SIDE_SMALL_PREVIEW_BLOCK = 0.6;
const SIDE_SMALL_PREVIEW_ADVANCE = 1.6;

const TOP_PADDING = 0.3;
const TOP_LABEL_SIZE = 0.38;
const TOP_LABEL_GAP = 0.5;
const TOP_VALUE_SIZE = 0.5;
const TOP_STAT_HEIGHT = 0.85;
const TOP_HOLD_WIDTH = 2.4;
const TOP_STATS_X = 2.8;
const TOP_STATS_WIDTH = 3.4;
const TOP_NEXT_X = 6.5;
const TOP_LARGE_PREVIEW_HEIGHT = 1.4;
const TOP_LARGE_PREVIEW_BLOCK = 0.55;
const TOP_SMALL_PREVIEW_BLOCK = 0.2;
const TOP_SMALL_PREVIEW_HEIGHT = 0.9;

const FLASH_COLOR = '#ffffff';

export interface EffectsFrame {
  bursts: Burst[];
  nowMs: number;
  reducedMotion: boolean;
  startPrompt: string;
}

const START_PROMPT_MAX_SIZE = 1;
const START_PROMPT_FILL = 0.85;
const LETTER_SPACING_NONE = '0px';

const blockStyle: BlockStyle = { ghost: false, bomb: false, level: 1, elapsedMs: 0 };

const paletteFor = (theme: Theme, mode: ModeId): string[] =>
  MATCH_COLOR_MODES.includes(mode) ? theme.matchColors : theme.pieceColors;

const pad2 = (value: number): string => (value < 10 ? `0${value}` : `${value}`);

export function formatTime(ms: number): string {
  const clamped = Math.max(0, ms);
  const totalSeconds = Math.floor(clamped / MS_PER_SECOND);
  const minutes = Math.floor(totalSeconds / SECONDS_PER_MINUTE);
  const seconds = totalSeconds % SECONDS_PER_MINUTE;
  const centiseconds = Math.floor(clamped / MS_PER_CENTISECOND) % CENTISECONDS_PER_SECOND;
  return `${minutes}:${pad2(seconds)}.${pad2(centiseconds)}`;
}

function viewportSize(ctx: CanvasRenderingContext2D): { width: number; height: number } {
  const transform = ctx.getTransform();
  return { width: ctx.canvas.width / (transform.a || 1), height: ctx.canvas.height / (transform.d || 1) };
}

function drawGrid(ctx: CanvasRenderingContext2D, grid: Grid, theme: Theme, board: Rect, cell: number, palette: string[]): void {
  blockStyle.ghost = false;
  for (let row = HIDDEN_ROWS; row < BOARD_HEIGHT; row++) {
    const line = grid[row];
    const y = board.y + (row - HIDDEN_ROWS) * cell;
    for (let col = 0; col < BOARD_WIDTH; col++) {
      const block = line[col];
      if (!block) continue;
      blockStyle.bomb = block.bomb;
      theme.drawBlock(ctx, board.x + col * cell, y, cell, palette[block.color], blockStyle);
    }
  }
}

function drawSand(
  ctx: CanvasRenderingContext2D,
  view: Extract<PlayfieldView, { kind: 'sand' }>,
  board: Rect,
  cell: number,
  palette: string[],
): void {
  const grainsPerCell = view.width / BOARD_WIDTH;
  const grainSize = cell / grainsPerCell;
  const firstRow = HIDDEN_ROWS * grainsPerCell;
  const grains = view.grains;
  for (let grain = 1; grain <= palette.length; grain++) {
    ctx.beginPath();
    for (let gy = firstRow; gy < view.height; gy++) {
      const rowStart = gy * view.width;
      const y = board.y + (gy - firstRow) * grainSize;
      let gx = 0;
      while (gx < view.width) {
        if (grains[rowStart + gx] !== grain) {
          gx++;
          continue;
        }
        const runStart = gx;
        while (gx < view.width && grains[rowStart + gx] === grain) gx++;
        ctx.rect(board.x + runStart * grainSize, y, (gx - runStart) * grainSize, grainSize);
      }
    }
    ctx.fillStyle = palette[grain - 1];
    ctx.fill();
  }
}

function drawPlayfield(ctx: CanvasRenderingContext2D, view: PlayfieldView, theme: Theme, layout: Layout, palette: string[]): void {
  if (view.kind === 'sand') return drawSand(ctx, view, layout.board, layout.cell, palette);
  drawGrid(ctx, view.grid, theme, layout.board, layout.cell, palette);
}

function drawBlinkCells(ctx: CanvasRenderingContext2D, cells: VanishedCell[], theme: Theme, layout: Layout, palette: string[], flash: boolean): void {
  const { board, cell } = layout;
  blockStyle.ghost = false;
  blockStyle.bomb = false;
  for (const vanished of cells) {
    if (vanished.y < HIDDEN_ROWS) continue;
    const color = flash ? FLASH_COLOR : palette[vanished.color];
    theme.drawBlock(ctx, board.x + vanished.x * cell, board.y + (vanished.y - HIDDEN_ROWS) * cell, cell, color, blockStyle);
  }
}

function drawBlinkGrains(ctx: CanvasRenderingContext2D, cells: VanishedCell[], view: Extract<PlayfieldView, { kind: 'sand' }>, layout: Layout, palette: string[], flash: boolean): void {
  const grainsPerCell = view.width / BOARD_WIDTH;
  const grainSize = layout.cell / grainsPerCell;
  const firstRow = HIDDEN_ROWS * grainsPerCell;
  palette.forEach((color, index) => {
    ctx.beginPath();
    for (const grain of cells) {
      if (grain.color !== index || grain.y < firstRow) continue;
      ctx.rect(layout.board.x + grain.x * grainSize, layout.board.y + (grain.y - firstRow) * grainSize, grainSize, grainSize);
    }
    ctx.fillStyle = flash ? FLASH_COLOR : color;
    ctx.fill();
  });
}

function burstArea(center: Point, side: number, scale: number, layout: Layout): Rect | null {
  const cells = blastCells(center, side).filter((cell) => cell.y >= HIDDEN_ROWS);
  if (cells.length === 0) return null;
  const { board, cell } = layout;
  const xs = cells.map((c) => c.x);
  const ys = cells.map((c) => c.y - HIDDEN_ROWS);
  const left = board.x + Math.min(...xs) * cell;
  const top = board.y + Math.min(...ys) * cell;
  const width = (Math.max(...xs) + 1) * cell + board.x - left;
  const height = (Math.max(...ys) + 1) * cell + board.y - top;
  const originX = board.x + center.x * cell;
  const originY = board.y + (center.y - HIDDEN_ROWS) * cell;
  return {
    x: originX + (left - originX) * scale,
    y: originY + (top - originY) * scale,
    width: cell + (width - cell) * scale,
    height: cell + (height - cell) * scale,
  };
}

function drawBlink(ctx: CanvasRenderingContext2D, state: GameState, reducedMotion: boolean, theme: Theme, layout: Layout, palette: string[]): void {
  const clearing = state.clearing;
  if (!clearing || clearing.cells.length === 0) return;
  const look = blinkLook(clearing.ageMs, reducedMotion);
  const view = state.playfield;
  ctx.save();
  ctx.globalAlpha = Math.max(0, look.alpha);
  if (view.kind === 'sand') drawBlinkGrains(ctx, clearing.cells, view, layout, palette, look.flash);
  else drawBlinkCells(ctx, clearing.cells, theme, layout, palette, look.flash);
  ctx.restore();
}

function drawBursts(ctx: CanvasRenderingContext2D, frame: EffectsFrame, theme: Theme, layout: Layout): void {
  for (const effect of frame.bursts) {
    const look = burstLook(frame.nowMs - effect.startedAt, frame.reducedMotion);
    const area = burstArea(effect.center, effect.side, look.scale, layout);
    if (area) theme.drawBurst(ctx, area, layout.cell, Math.max(0, look.alpha));
  }
}

function drawActive(ctx: CanvasRenderingContext2D, piece: ActivePiece, theme: Theme, layout: Layout, palette: string[]): void {
  const shape = SHAPES[piece.type][piece.rotation];
  const { board, cell } = layout;
  blockStyle.ghost = false;
  for (let i = 0; i < shape.length; i++) {
    const row = piece.y + shape[i].y;
    if (row < HIDDEN_ROWS) continue;
    blockStyle.bomb = piece.blocks[i].bomb;
    const x = board.x + (piece.x + shape[i].x) * cell;
    theme.drawBlock(ctx, x, board.y + (row - HIDDEN_ROWS) * cell, cell, palette[piece.blocks[i].color], blockStyle);
  }
}

function drawGhost(ctx: CanvasRenderingContext2D, ghost: Point[], piece: ActivePiece, theme: Theme, layout: Layout, palette: string[]): void {
  const shape = SHAPES[piece.type][piece.rotation];
  if (ghost[0].y === piece.y + shape[0].y) return;
  const { board, cell } = layout;
  blockStyle.ghost = true;
  blockStyle.bomb = false;
  for (let i = 0; i < ghost.length; i++) {
    if (ghost[i].y < HIDDEN_ROWS) continue;
    const x = board.x + ghost[i].x * cell;
    theme.drawBlock(ctx, x, board.y + (ghost[i].y - HIDDEN_ROWS) * cell, cell, palette[piece.blocks[i].color], blockStyle);
  }
  blockStyle.ghost = false;
}

function drawPreview(
  ctx: CanvasRenderingContext2D,
  piece: QueuedPiece,
  theme: Theme,
  palette: string[],
  boxX: number,
  boxY: number,
  boxWidth: number,
  boxHeight: number,
  blockSize: number,
): void {
  const preview = PREVIEWS[piece.type];
  const originX = boxX + (boxWidth - preview.columns * blockSize) / 2;
  const originY = boxY + (boxHeight - preview.rows * blockSize) / 2;
  blockStyle.ghost = false;
  for (let i = 0; i < preview.cells.length; i++) {
    const c = preview.cells[i];
    blockStyle.bomb = piece.blocks[i].bomb;
    const x = originX + (c.x - preview.minX) * blockSize;
    theme.drawBlock(ctx, x, originY + (c.y - preview.minY) * blockSize, blockSize, palette[piece.blocks[i].color], blockStyle);
  }
}

const labelText = (theme: Theme, key: LabelKey): string =>
  theme.panelText.uppercase ? UPPER_LABELS[key] : LABELS[key];

function setFont(ctx: CanvasRenderingContext2D, theme: Theme, weight: number, size: number): void {
  ctx.font = `${weight} ${Math.round(size)}px ${theme.font}`;
}

function drawLabel(ctx: CanvasRenderingContext2D, theme: Theme, key: LabelKey, x: number, y: number, size: number): void {
  setFont(ctx, theme, theme.panelText.labelWeight, size);
  ctx.fillStyle = theme.cssVars['--muted'];
  ctx.fillText(labelText(theme, key), x, y);
}

function drawValue(ctx: CanvasRenderingContext2D, theme: Theme, value: string, x: number, y: number, size: number): void {
  setFont(ctx, theme, theme.panelText.numberWeight, size);
  ctx.fillStyle = theme.cssVars['--panel-text'];
  ctx.letterSpacing = theme.panelText.numberSpacing;
  ctx.fillText(value, x, y);
  ctx.letterSpacing = LETTER_SPACING_NONE;
}

interface StatLine {
  key: LabelKey;
  value: string;
}

const statLines: StatLine[] = [
  { key: 'score', value: '' },
  { key: 'level', value: '' },
  { key: 'lines', value: '' },
  { key: 'time', value: '' },
];

function fillStatLines(state: GameState): StatLine[] {
  const goal = modeRules(state.mode).goal;
  statLines[0].value = `${state.score}`;
  statLines[1].value = `${state.level}`;
  statLines[2].key = goal.kind === 'lines' ? 'linesLeft' : 'lines';
  statLines[2].value = `${goal.kind === 'lines' ? Math.max(0, goal.lines - state.lines) : state.lines}`;
  statLines[3].value = formatTime(goal.kind === 'time' ? goal.ms - state.elapsedMs : state.elapsedMs);
  return statLines;
}

function drawSidePanel(ctx: CanvasRenderingContext2D, state: GameState, theme: Theme, layout: Layout, palette: string[]): void {
  const { panel, cell } = layout;
  const x = panel.x + SIDE_PADDING * cell;
  const width = panel.width - 2 * SIDE_PADDING * cell;
  let y = panel.y + SIDE_PADDING * cell;
  drawLabel(ctx, theme, 'hold', x, y, SIDE_LABEL_SIZE * cell);
  y += SIDE_LABEL_GAP * cell;
  if (state.hold) {
    drawPreview(ctx, state.hold, theme, palette, x, y, width, SIDE_LARGE_PREVIEW_HEIGHT * cell, SIDE_LARGE_PREVIEW_BLOCK * cell);
  }
  y += SIDE_LARGE_PREVIEW_ADVANCE * cell;
  for (const line of fillStatLines(state)) {
    drawLabel(ctx, theme, line.key, x, y, SIDE_LABEL_SIZE * cell);
    drawValue(ctx, theme, line.value, x, y + SIDE_VALUE_OFFSET * cell, SIDE_VALUE_SIZE * cell);
    y += SIDE_STAT_HEIGHT * cell;
  }
  drawLabel(ctx, theme, 'next', x, y, SIDE_LABEL_SIZE * cell);
  y += SIDE_LABEL_GAP * cell;
  for (let i = 0; i < state.next.length; i++) {
    const large = i === 0;
    const height = (large ? SIDE_LARGE_PREVIEW_HEIGHT : SIDE_SMALL_PREVIEW_HEIGHT) * cell;
    const block = (large ? SIDE_LARGE_PREVIEW_BLOCK : SIDE_SMALL_PREVIEW_BLOCK) * cell;
    drawPreview(ctx, state.next[i], theme, palette, x, y, width, height, block);
    y += (large ? SIDE_LARGE_PREVIEW_HEIGHT : SIDE_SMALL_PREVIEW_ADVANCE) * cell;
  }
}

function drawTopPanel(ctx: CanvasRenderingContext2D, state: GameState, theme: Theme, layout: Layout, palette: string[]): void {
  const { panel, cell } = layout;
  const top = panel.y + TOP_PADDING * cell;
  const contentTop = top + TOP_LABEL_GAP * cell;
  const contentHeight = panel.y + panel.height - TOP_PADDING * cell - contentTop;
  const holdX = panel.x + TOP_PADDING * cell;
  drawLabel(ctx, theme, 'hold', holdX, top, TOP_LABEL_SIZE * cell);
  if (state.hold) {
    drawPreview(ctx, state.hold, theme, palette, holdX, contentTop, TOP_HOLD_WIDTH * cell, contentHeight, TOP_LARGE_PREVIEW_BLOCK * cell);
  }
  const statsX = panel.x + TOP_STATS_X * cell;
  const statsRight = statsX + TOP_STATS_WIDTH * cell;
  let y = top;
  for (const line of fillStatLines(state)) {
    drawLabel(ctx, theme, line.key, statsX, y, TOP_LABEL_SIZE * cell);
    ctx.textAlign = 'right';
    drawValue(ctx, theme, line.value, statsRight, y, TOP_VALUE_SIZE * cell);
    ctx.textAlign = 'left';
    y += TOP_STAT_HEIGHT * cell;
  }
  const nextX = panel.x + TOP_NEXT_X * cell;
  const nextWidth = panel.x + panel.width - TOP_PADDING * cell - nextX;
  drawLabel(ctx, theme, 'next', nextX, top, TOP_LABEL_SIZE * cell);
  if (state.next.length === 0) return;
  drawPreview(ctx, state.next[0], theme, palette, nextX, contentTop, nextWidth, TOP_LARGE_PREVIEW_HEIGHT * cell, TOP_LARGE_PREVIEW_BLOCK * cell);
  const smallCount = state.next.length - 1;
  const smallWidth = nextWidth / Math.max(1, smallCount);
  const smallTop = contentTop + TOP_LARGE_PREVIEW_HEIGHT * cell;
  for (let i = 0; i < smallCount; i++) {
    const smallX = nextX + i * smallWidth;
    drawPreview(ctx, state.next[i + 1], theme, palette, smallX, smallTop, smallWidth, TOP_SMALL_PREVIEW_HEIGHT * cell, TOP_SMALL_PREVIEW_BLOCK * cell);
  }
}

function drawPanelContent(ctx: CanvasRenderingContext2D, state: GameState, theme: Theme, layout: Layout, palette: string[]): void {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  if (layout.panel.width > layout.panel.height) drawTopPanel(ctx, state, theme, layout, palette);
  else drawSidePanel(ctx, state, theme, layout, palette);
}

function drawStartPrompt(ctx: CanvasRenderingContext2D, text: string, theme: Theme, layout: Layout): void {
  const prompt = theme.panelText.uppercase ? text.toUpperCase() : text;
  const { board, cell } = layout;
  const maxSize = START_PROMPT_MAX_SIZE * cell;
  setFont(ctx, theme, theme.panelText.numberWeight, maxSize);
  const fitted = Math.min(maxSize, (maxSize * board.width * START_PROMPT_FILL) / ctx.measureText(prompt).width);
  setFont(ctx, theme, theme.panelText.numberWeight, fitted);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.cssVars['--accent'];
  ctx.fillText(prompt, board.x + board.width / 2, board.y + board.height / 2);
}

export function render(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  theme: Theme,
  layout: Layout,
  showGhost: boolean,
  frame: EffectsFrame,
): void {
  const { width, height } = viewportSize(ctx);
  const palette = paletteFor(theme, state.mode);
  blockStyle.level = state.level;
  blockStyle.elapsedMs = state.elapsedMs;
  theme.drawBackdrop(ctx, width, height, state.level);
  theme.drawBoard(ctx, layout.board, layout.cell);
  drawPlayfield(ctx, state.playfield, theme, layout, palette);
  drawBlink(ctx, state, frame.reducedMotion, theme, layout, palette);
  if (showGhost && state.ghost && state.active) drawGhost(ctx, state.ghost, state.active, theme, layout, palette);
  if (state.active) drawActive(ctx, state.active, theme, layout, palette);
  drawBursts(ctx, frame, theme, layout);
  theme.drawPanel(ctx, layout.panel);
  drawPanelContent(ctx, state, theme, layout, palette);
  if (state.status === 'ready') drawStartPrompt(ctx, frame.startPrompt, theme, layout);
  theme.drawOverlay?.(ctx, width, height);
}
