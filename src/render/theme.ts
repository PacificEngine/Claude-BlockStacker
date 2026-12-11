import type { Rect } from './layout';
import { NEON_NIGHT } from './themes/neon-night';
import { PIXEL_ARCADE } from './themes/pixel-arcade';
import { SOFT_MODERN } from './themes/soft-modern';

export interface BlockStyle {
  ghost: boolean;
  bomb: boolean;
  level: number;
  elapsedMs: number;
}

export interface PanelText {
  labelWeight: number;
  numberWeight: number;
  uppercase: boolean;
  numberSpacing: string;
}

export interface Theme {
  id: string;
  name: string;
  cssVars: Record<string, string>;
  boardBackground: string;
  gridLine: string | null;
  pieceColors: string[];
  matchColors: string[];
  drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string, style: BlockStyle): void;
  drawBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, level: number): void;
  drawBoard(ctx: CanvasRenderingContext2D, board: Rect, cell: number): void;
  drawPanel(ctx: CanvasRenderingContext2D, panel: Rect): void;
  drawOverlay?(ctx: CanvasRenderingContext2D, w: number, h: number): void;
  drawBurst(ctx: CanvasRenderingContext2D, area: Rect, cell: number, alpha: number): void;
  font: string;
  panelText: PanelText;
}

export const THEMES: Theme[] = [SOFT_MODERN, NEON_NIGHT, PIXEL_ARCADE];

export function themeById(id: string): Theme {
  return THEMES.find((theme) => theme.id === id) ?? SOFT_MODERN;
}
