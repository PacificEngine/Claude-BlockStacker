import { coreOf } from '../effects';
import type { Rect } from '../layout';
import type { BlockStyle, Theme } from '../theme';

const FONT = '"Press Start 2P", ui-monospace, "SF Mono", Menlo, "Courier New", monospace';
const PAGE_BACKGROUND = '#1d2b53';
const BOARD_BACKGROUND = '#000000';
const FRAME_INNER = '#c2c3c7';
const FRAME_OUTER = '#5f574f';
const FRAME_BAND = 4;
const PANEL_BACKGROUND = '#000000';
const PANEL_BORDER = '#c2c3c7';
const PANEL_BORDER_WIDTH = 3;
const BEVEL_RATIO = 0.18;
const BEVEL_LIGHT = 'rgba(255,255,255,0.4)';
const BEVEL_DARK = 'rgba(0,0,0,0.4)';
const GHOST_DOT = 2;
const GHOST_DOT_SPACING = 4;
const BOMB_BODY = '#000000';
const BOMB_SPARK = '#ffec27';
const BOMB_BODY_RATIO = 0.5;
const ART_PIXELS_PER_CELL = 8;
const BOMB_SPARK_ART_PIXELS = 2;
const BURST_RINGS = ['#ffa300', '#ffec27', '#fff1e8'];
const BURST_RING_RATIO = 0.55;
const BURST_ALPHA_STEPS = 4;
const SCANLINE_SPACING = 4;
const SCANLINE_HEIGHT = 2;
const SCANLINE_COLOR = 'rgba(0,0,0,0.18)';

function drawBevel(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const band = Math.max(1, Math.round(size * BEVEL_RATIO));
  const right = x + size;
  const bottom = y + size;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(right, y);
  ctx.lineTo(right - band, y + band);
  ctx.lineTo(x + band, y + band);
  ctx.lineTo(x + band, bottom - band);
  ctx.lineTo(x, bottom);
  ctx.closePath();
  ctx.fillStyle = BEVEL_LIGHT;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(right, bottom);
  ctx.lineTo(x, bottom);
  ctx.lineTo(x + band, bottom - band);
  ctx.lineTo(right - band, bottom - band);
  ctx.lineTo(right - band, y + band);
  ctx.lineTo(right, y);
  ctx.closePath();
  ctx.fillStyle = BEVEL_DARK;
  ctx.fill();
}

function drawDottedOutline(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.beginPath();
  for (let offset = 0; offset < size; offset += GHOST_DOT_SPACING) {
    ctx.rect(x + offset, y, GHOST_DOT, GHOST_DOT);
    ctx.rect(x + offset, y + size - GHOST_DOT, GHOST_DOT, GHOST_DOT);
    ctx.rect(x, y + offset, GHOST_DOT, GHOST_DOT);
    ctx.rect(x + size - GHOST_DOT, y + offset, GHOST_DOT, GHOST_DOT);
  }
  ctx.fillStyle = color;
  ctx.fill();
}

function drawBomb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  const body = Math.round(size * BOMB_BODY_RATIO);
  const spark = Math.max(1, Math.round(size / ART_PIXELS_PER_CELL)) * BOMB_SPARK_ART_PIXELS;
  const cx = x + Math.round(size / 2);
  const cy = y + Math.round(size / 2);
  ctx.fillStyle = BOMB_BODY;
  ctx.fillRect(cx - Math.round(body / 2), cy - Math.round(body / 2), body, body);
  ctx.fillStyle = BOMB_SPARK;
  ctx.fillRect(cx - spark / 2, cy - spark / 2, spark, spark);
}

function drawBlock(ctx: CanvasRenderingContext2D, rawX: number, rawY: number, rawSize: number, color: string, style: BlockStyle): void {
  const x = Math.round(rawX);
  const y = Math.round(rawY);
  const size = Math.round(rawSize);
  if (style.ghost) return drawDottedOutline(ctx, x, y, size, color);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, size, size);
  drawBevel(ctx, x, y, size);
  if (style.bomb) drawBomb(ctx, x, y, size);
}

function drawBurst(ctx: CanvasRenderingContext2D, area: Rect, _cell: number, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = Math.ceil(alpha * BURST_ALPHA_STEPS) / BURST_ALPHA_STEPS;
  let ring = area;
  for (const color of BURST_RINGS) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(ring.x), Math.round(ring.y), Math.round(ring.width), Math.round(ring.height));
    ring = coreOf(ring, BURST_RING_RATIO);
  }
  ctx.restore();
}

function drawBoard(ctx: CanvasRenderingContext2D, board: Rect): void {
  ctx.imageSmoothingEnabled = false;
  const outer = FRAME_BAND * 2;
  ctx.fillStyle = FRAME_OUTER;
  ctx.fillRect(board.x - outer, board.y - outer, board.width + outer * 2, board.height + outer * 2);
  ctx.fillStyle = FRAME_INNER;
  ctx.fillRect(board.x - FRAME_BAND, board.y - FRAME_BAND, board.width + FRAME_BAND * 2, board.height + FRAME_BAND * 2);
  ctx.fillStyle = BOARD_BACKGROUND;
  ctx.fillRect(board.x, board.y, board.width, board.height);
}

function drawPanel(ctx: CanvasRenderingContext2D, panel: Rect): void {
  ctx.fillStyle = PANEL_BORDER;
  ctx.fillRect(panel.x, panel.y, panel.width, panel.height);
  ctx.fillStyle = PANEL_BACKGROUND;
  ctx.fillRect(
    panel.x + PANEL_BORDER_WIDTH,
    panel.y + PANEL_BORDER_WIDTH,
    panel.width - PANEL_BORDER_WIDTH * 2,
    panel.height - PANEL_BORDER_WIDTH * 2,
  );
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = PAGE_BACKGROUND;
  ctx.fillRect(0, 0, w, h);
}

function drawOverlay(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.beginPath();
  for (let y = 0; y < h; y += SCANLINE_SPACING) ctx.rect(0, y, w, SCANLINE_HEIGHT);
  ctx.fillStyle = SCANLINE_COLOR;
  ctx.fill();
}

export const PIXEL_ARCADE: Theme = {
  id: 'pixel-arcade',
  name: 'Pixel Arcade',
  cssVars: {
    '--bg': PAGE_BACKGROUND,
    '--panel': PANEL_BACKGROUND,
    '--panel-text': '#fff1e8',
    '--muted': '#c2c3c7',
    '--accent': '#ffec27',
    '--accent-text': '#000000',
    '--font': FONT,
    '--radius': '0px',
  },
  boardBackground: BOARD_BACKGROUND,
  gridLine: null,
  pieceColors: ['#29adff', '#ffec27', '#ff77a8', '#00e436', '#ff004d', '#83769c', '#ffa300'],
  matchColors: ['#ff004d', '#29adff', '#ffec27', '#00e436'],
  drawBlock,
  drawBackdrop,
  drawBoard,
  drawPanel,
  drawBurst,
  drawOverlay,
  font: FONT,
  panelText: { labelWeight: 700, numberWeight: 700, uppercase: true, numberSpacing: '0px' },
};
