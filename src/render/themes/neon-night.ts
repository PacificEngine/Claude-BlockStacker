import { BOARD_WIDTH, VISIBLE_ROWS } from '../../core/types';
import { coreOf } from '../effects';
import type { Rect } from '../layout';
import type { BlockStyle, Theme } from '../theme';

const FONT = '"Avenir Next Condensed", "Futura", "Arial Narrow", ui-sans-serif, sans-serif';
const BOARD_BACKGROUND = '#0b0820';
const GRID_LINE = 'rgba(255,255,255,0.03)';
const BOARD_BORDER = '#ff3cac';
const BOARD_BORDER_WIDTH = 2;
const BOARD_GLOW = 16;
const PANEL_BACKGROUND = 'rgba(11,8,32,0.85)';
const PANEL_BORDER = '#00f0ff88';
const PANEL_GLOW_COLOR = '#00f0ff';
const PANEL_GLOW = 12;
const PANEL_RADIUS = 4;
const BLOCK_RADIUS = 3;
const BLOCK_INSET = 1;
const FILL_ALPHA = 0.35;
const GHOST_ALPHA = 0.5;
const GHOST_DASH = [3, 3];
const SOLID_LINE: number[] = [];
const MIN_GLOW = 6;
const MAX_GLOW = 18;
const MAX_GLOW_LEVEL = 15;
const BOMB_CORE = '#ffffff';
const BOMB_DIAMETER_RATIO = 0.35;
const BOMB_GLOW_MIN = 4;
const BOMB_GLOW_RANGE = 14;
const BOMB_PULSE_MS = 800;
const BURST_COLOR = '#ff8a00';
const BURST_CORE = '#ffd27a';
const BURST_CORE_RATIO = 0.45;
const BURST_GLOW = 24;
const BURST_LINE_WIDTH = 2;
const BACKDROP_INNER = '#2a0f4a';
const BACKDROP_OUTER = '#0a0618';
const BACKDROP_CENTER_X = 0.3;
const BACKDROP_CENTER_Y = 0.2;
const BACKDROP_OUTER_STOP = 0.7;
const GLOW_REACH_PER_BLUR = 2;
const MAX_GLOW_SPRITES = 512;
const SUBPIXEL_STEPS = 100;

interface DeviceSpot {
  pixel: number;
  offset: number;
}

type GlowSprite = OffscreenCanvas | HTMLCanvasElement;
type SpriteSurface = { sprite: GlowSprite; ctx: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D | null };

const glowSprites = new Map<string, GlowSprite>();

let backdropCache: { ctx: CanvasRenderingContext2D; w: number; h: number; fill: CanvasGradient } | null = null;

const glowForLevel = (level: number): number =>
  MIN_GLOW + ((Math.min(Math.max(level, 1), MAX_GLOW_LEVEL) - 1) * (MAX_GLOW - MIN_GLOW)) / (MAX_GLOW_LEVEL - 1);

const bombPulse = (elapsedMs: number): number =>
  BOMB_GLOW_MIN + BOMB_GLOW_RANGE * (0.5 + 0.5 * Math.sin((elapsedMs / BOMB_PULSE_MS) * Math.PI * 2));

function radialBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  const cx = w * BACKDROP_CENTER_X;
  const cy = h * BACKDROP_CENTER_Y;
  const farthestCorner = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const fill = ctx.createRadialGradient(cx, cy, 0, cx, cy, farthestCorner);
  fill.addColorStop(0, BACKDROP_INNER);
  fill.addColorStop(BACKDROP_OUTER_STOP, BACKDROP_OUTER);
  fill.addColorStop(1, BACKDROP_OUTER);
  return fill;
}

function backdropFill(ctx: CanvasRenderingContext2D, w: number, h: number): CanvasGradient {
  if (!backdropCache || backdropCache.ctx !== ctx || backdropCache.w !== w || backdropCache.h !== h) {
    backdropCache = { ctx, w, h, fill: radialBackdrop(ctx, w, h) };
  }
  return backdropCache.fill;
}

function drawBomb(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, elapsedMs: number): void {
  ctx.beginPath();
  ctx.arc(x + size / 2, y + size / 2, (size * BOMB_DIAMETER_RATIO) / 2, 0, Math.PI * 2);
  ctx.shadowColor = BOMB_CORE;
  ctx.shadowBlur = bombPulse(elapsedMs);
  ctx.fillStyle = BOMB_CORE;
  ctx.fill();
}

function traceBlock(ctx: CanvasPath, x: number, y: number, size: number): void {
  ctx.roundRect(x + BLOCK_INSET + 0.5, y + BLOCK_INSET + 0.5, size - 2 * BLOCK_INSET - 1, size - 2 * BLOCK_INSET - 1, BLOCK_RADIUS);
}

const glowReach = (blur: number): number => Math.ceil(blur * GLOW_REACH_PER_BLUR);

function deviceSpot(position: number, scale: number, translate: number): DeviceSpot {
  const device = position * scale + translate;
  const pixel = Math.floor(device);
  return { pixel, offset: Math.round((device - pixel) * SUBPIXEL_STEPS) / SUBPIXEL_STEPS };
}

function createSpriteSurface(side: number): SpriteSurface {
  if (typeof OffscreenCanvas !== 'undefined') {
    const sprite = new OffscreenCanvas(side, side);
    const ctx = sprite.getContext('2d');
    if (ctx) return { sprite, ctx };
  }
  const sprite = document.createElement('canvas');
  sprite.width = side;
  sprite.height = side;
  return { sprite, ctx: sprite.getContext('2d') };
}

function paintGlowSprite(color: string, size: number, blur: number, scale: number, left: number, top: number): GlowSprite {
  const reach = glowReach(blur);
  const side = Math.ceil(size * scale) + 1 + 2 * reach;
  const { sprite, ctx } = createSpriteSurface(side);
  if (!ctx) return sprite;
  ctx.setTransform(scale, 0, 0, scale, reach + left, reach + top);
  ctx.beginPath();
  traceBlock(ctx, 0, 0, size);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
  ctx.fillStyle = color;
  ctx.globalAlpha = FILL_ALPHA;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.stroke();
  return sprite;
}

function glowSprite(color: string, size: number, blur: number, scale: number, left: number, top: number): GlowSprite {
  const key = `${color}|${size}|${blur}|${scale}|${left}|${top}`;
  const cached = glowSprites.get(key);
  if (cached) return cached;
  if (glowSprites.size >= MAX_GLOW_SPRITES) glowSprites.clear();
  const sprite = paintGlowSprite(color, size, blur, scale, left, top);
  glowSprites.set(key, sprite);
  return sprite;
}

function drawGhostBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  ctx.beginPath();
  traceBlock(ctx, x, y, size);
  ctx.lineWidth = 1;
  ctx.strokeStyle = color;
  ctx.setLineDash(GHOST_DASH);
  ctx.globalAlpha = GHOST_ALPHA;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.setLineDash(SOLID_LINE);
}

function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, style: BlockStyle): void {
  if (style.ghost) return drawGhostBlock(ctx, x, y, size, color);
  const transform = ctx.getTransform();
  const scale = transform.a || 1;
  const blur = glowForLevel(style.level);
  const column = deviceSpot(x, scale, transform.e);
  const row = deviceSpot(y, scale, transform.f);
  const sprite = glowSprite(color, size, blur, scale, column.offset, row.offset);
  const reach = glowReach(blur);
  const spriteX = (column.pixel - reach - transform.e) / scale;
  const spriteY = (row.pixel - reach - transform.f) / scale;
  ctx.drawImage(sprite, spriteX, spriteY, sprite.width / scale, sprite.height / scale);
  if (!style.bomb) return;
  drawBomb(ctx, x, y, size, style.elapsedMs);
  ctx.shadowBlur = 0;
}

function drawBoard(ctx: CanvasRenderingContext2D, board: Rect, cell: number): void {
  ctx.fillStyle = BOARD_BACKGROUND;
  ctx.fillRect(board.x, board.y, board.width, board.height);
  ctx.beginPath();
  for (let row = 0; row < VISIBLE_ROWS; row++) {
    for (let col = 0; col < BOARD_WIDTH; col++) {
      ctx.rect(board.x + col * cell + 0.5, board.y + row * cell + 0.5, cell - 1, cell - 1);
    }
  }
  ctx.lineWidth = 1;
  ctx.strokeStyle = GRID_LINE;
  ctx.stroke();
  const half = BOARD_BORDER_WIDTH / 2;
  ctx.shadowColor = BOARD_BORDER;
  ctx.shadowBlur = BOARD_GLOW;
  ctx.lineWidth = BOARD_BORDER_WIDTH;
  ctx.strokeStyle = BOARD_BORDER;
  ctx.strokeRect(board.x - half, board.y - half, board.width + BOARD_BORDER_WIDTH, board.height + BOARD_BORDER_WIDTH);
  ctx.shadowBlur = 0;
}

function drawBurst(ctx: CanvasRenderingContext2D, area: Rect, _cell: number, alpha: number): void {
  const core = coreOf(area, BURST_CORE_RATIO);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.shadowColor = BURST_COLOR;
  ctx.shadowBlur = BURST_GLOW;
  ctx.fillStyle = BURST_COLOR;
  ctx.globalAlpha = alpha * FILL_ALPHA;
  ctx.fillRect(area.x, area.y, area.width, area.height);
  ctx.globalAlpha = alpha;
  ctx.lineWidth = BURST_LINE_WIDTH;
  ctx.strokeStyle = BURST_COLOR;
  ctx.strokeRect(area.x, area.y, area.width, area.height);
  ctx.fillStyle = BURST_CORE;
  ctx.fillRect(core.x, core.y, core.width, core.height);
  ctx.restore();
}

function drawPanel(ctx: CanvasRenderingContext2D, panel: Rect): void {
  ctx.beginPath();
  ctx.roundRect(panel.x + 0.5, panel.y + 0.5, panel.width - 1, panel.height - 1, PANEL_RADIUS);
  ctx.fillStyle = PANEL_BACKGROUND;
  ctx.fill();
  ctx.shadowColor = PANEL_GLOW_COLOR;
  ctx.shadowBlur = PANEL_GLOW;
  ctx.lineWidth = 1;
  ctx.strokeStyle = PANEL_BORDER;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

function drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = backdropFill(ctx, w, h);
  ctx.fillRect(0, 0, w, h);
}

export const NEON_NIGHT: Theme = {
  id: 'neon-night',
  name: 'Neon Night',
  cssVars: {
    '--bg': `radial-gradient(circle at 30% 20%, ${BACKDROP_INNER}, ${BACKDROP_OUTER} 70%)`,
    '--panel': PANEL_BACKGROUND,
    '--panel-text': '#e9e6ff',
    '--muted': '#9b93c9',
    '--accent': '#00f0ff',
    '--accent-text': '#0b0820',
    '--font': FONT,
    '--radius': `${PANEL_RADIUS}px`,
  },
  boardBackground: BOARD_BACKGROUND,
  gridLine: GRID_LINE,
  pieceColors: ['#00f0ff', '#fffb00', '#b04bff', '#7cff4f', '#ff3cac', '#3d7bff', '#ff8a00'],
  matchColors: ['#ff3cac', '#00f0ff', '#fffb00', '#7cff4f'],
  drawBlock,
  drawBackdrop,
  drawBoard,
  drawPanel,
  drawBurst,
  font: FONT,
  panelText: { labelWeight: 500, numberWeight: 600, uppercase: false, numberSpacing: '0.04em' },
};
