import { BOARD_WIDTH, VISIBLE_ROWS } from '../../core/types';
import { coreOf } from '../effects';
import type { Rect } from '../layout';
import type { BlockStyle, Theme } from '../theme';

const FONT = 'ui-rounded, "SF Pro Rounded", "Nunito", system-ui, sans-serif';
const BOARD_BACKGROUND = '#181a20';
const PANEL_BACKGROUND = '#181a20';
const EMPTY_CELL = '#22252d';
const BOARD_RADIUS = 12;
const PANEL_RADIUS = 10;
const GUTTER_RATIO = 0.08;
const CORNER_RATIO = 0.22;
const GHOST_ALPHA = 0.45;
const GHOST_LINE_WIDTH = 2;
const BOMB_BODY = '#14161b';
const BOMB_RING = '#ffffff';
const BOMB_DIAMETER_RATIO = 0.55;
const BOMB_RING_WIDTH = 2;
const FUSE_LENGTH_RATIO = 0.14;
const FUSE_ANGLE = -Math.PI / 4;
const BURST_OUTER = '#ff8c42';
const BURST_CORE = '#ffd166';
const BURST_CORE_RATIO = 0.5;
const GRADIENT_DEGREES = 160;
const GRADIENT_FROM = '#20232b';
const GRADIENT_TO = '#2b2f3a';

let backdropCache: { ctx: CanvasRenderingContext2D; w: number; h: number; fill: CanvasGradient } | null = null;

function cssLinearGradient(ctx: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  const angle = (GRADIENT_DEGREES * Math.PI) / 180;
  const dx = Math.sin(angle);
  const dy = -Math.cos(angle);
  const halfLength = (Math.abs(w * dx) + Math.abs(h * dy)) / 2;
  const cx = w / 2;
  const cy = h / 2;
  const fill = ctx.createLinearGradient(cx - dx * halfLength, cy - dy * halfLength, cx + dx * halfLength, cy + dy * halfLength);
  fill.addColorStop(0, GRADIENT_FROM);
  fill.addColorStop(1, GRADIENT_TO);
  return fill;
}

function backdropFill(ctx: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  if (!backdropCache || backdropCache.ctx !== ctx || backdropCache.w !== w || backdropCache.h !== h) {
    backdropCache = { ctx, w, h, fill: cssLinearGradient(ctx, w, h) };
  }
  return backdropCache.fill;
}

function traceRoundedCell(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, extraInset: number): void {
  const inset = (size * GUTTER_RATIO) / 2 + extraInset;
  const side = size - 2 * inset;
  ctx.roundRect(x + inset, y + inset, side, side, size * CORNER_RATIO);
}

function drawBomb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const cx = x + size / 2;
  const cy = y + size / 2;
  const radius = (size * BOMB_DIAMETER_RATIO) / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = BOMB_BODY;
  ctx.fill();
  ctx.lineWidth = BOMB_RING_WIDTH;
  ctx.strokeStyle = BOMB_RING;
  ctx.stroke();
  const fuseX = cx + Math.cos(FUSE_ANGLE) * radius;
  const fuseY = cy + Math.sin(FUSE_ANGLE) * radius;
  const fuseLength = size * FUSE_LENGTH_RATIO;
  ctx.beginPath();
  ctx.moveTo(fuseX, fuseY);
  ctx.lineTo(fuseX + Math.cos(FUSE_ANGLE) * fuseLength, fuseY + Math.sin(FUSE_ANGLE) * fuseLength);
  ctx.stroke();
}

function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, style: BlockStyle): void {
  ctx.beginPath();
  if (style.ghost) {
    traceRoundedCell(ctx, x, y, size, GHOST_LINE_WIDTH / 2);
    ctx.globalAlpha = GHOST_ALPHA;
    ctx.lineWidth = GHOST_LINE_WIDTH;
    ctx.strokeStyle = color;
    ctx.stroke();
    ctx.globalAlpha = 1;
    return;
  }
  traceRoundedCell(ctx, x, y, size, 0);
  ctx.fillStyle = color;
  ctx.fill();
  if (style.bomb) drawBomb(ctx, x, y, size);
}

function drawBoard(ctx: CanvasRenderingContext2D, board: Rect, cell: number): void {
  ctx.beginPath();
  ctx.roundRect(board.x, board.y, board.width, board.height, BOARD_RADIUS);
  ctx.fillStyle = BOARD_BACKGROUND;
  ctx.fill();
  ctx.beginPath();
  for (let row = 0; row < VISIBLE_ROWS; row++) {
    for (let col = 0; col < BOARD_WIDTH; col++) {
      traceRoundedCell(ctx, board.x + col * cell, board.y + row * cell, cell, 0);
    }
  }
  ctx.fillStyle = EMPTY_CELL;
  ctx.fill();
}

function drawPanel(ctx: CanvasRenderingContext2D, panel: Rect): void {
  ctx.beginPath();
  ctx.roundRect(panel.x, panel.y, panel.width, panel.height, PANEL_RADIUS);
  ctx.fillStyle = PANEL_BACKGROUND;
  ctx.fill();
}

function drawBurst(ctx: CanvasRenderingContext2D, area: Rect, cell: number, alpha: number): void {
  const radius = cell * CORNER_RATIO;
  const core = coreOf(area, BURST_CORE_RATIO);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.roundRect(area.x, area.y, area.width, area.height, radius);
  ctx.fillStyle = BURST_OUTER;
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(core.x, core.y, core.width, core.height, radius);
  ctx.fillStyle = BURST_CORE;
  ctx.fill();
  ctx.restore();
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = backdropFill(ctx, w, h);
  ctx.fillRect(0, 0, w, h);
}

export const SOFT_MODERN: Theme = {
  id: 'soft-modern',
  name: 'Soft Modern',
  cssVars: {
    '--bg': `linear-gradient(${GRADIENT_DEGREES}deg, ${GRADIENT_FROM}, ${GRADIENT_TO})`,
    '--panel': PANEL_BACKGROUND,
    '--panel-text': '#cfd3dc',
    '--muted': '#8a909c',
    '--accent': '#7fc8f8',
    '--accent-text': '#14161b',
    '--font': FONT,
    '--radius': `${PANEL_RADIUS}px`,
  },
  boardBackground: BOARD_BACKGROUND,
  gridLine: null,
  pieceColors: ['#7fc8f8', '#f6d186', '#c3a6f7', '#8fd694', '#f28b82', '#7d9cf0', '#f7a072'],
  matchColors: ['#f28b82', '#7fc8f8', '#f6d186', '#8fd694'],
  drawBlock,
  drawBackdrop,
  drawBoard,
  drawPanel,
  drawBurst,
  font: FONT,
  panelText: { labelWeight: 500, numberWeight: 600, uppercase: false, numberSpacing: '0px' },
};
