import {
  BOARD_COLS,
  BOARD_ROWS,
  BoardCoord,
  findKingPosition,
  PIECE_DISPLAY_INFO,
  XiangqiBoard,
  XiangqiMove,
  XiangqiPiece,
  XiangqiSide,
} from './xiangqiEngine.ts';
import type { PixelFxCanvasEngine } from './pixelFxCanvasEngine.ts';

export type XiangqiBoardThemeId = 'wood' | 'ink' | 'jade';

export interface XiangqiBoardThemePalette {
  id: XiangqiBoardThemeId;
  label: string;
  outerFrame: string;
  outerFrameLight: string;
  frameInlay: string;
  boardSurface: string;
  boardEdge: string;
  gridLine: string;
  gridEmboss: string;
  riverBg: string;
  riverText: string;
  redDiscTop: string;
  redDiscEdge: string;
  redDiscSkirt: string;
  redDiscRing: string;
  redText: string;
  blackDiscTop: string;
  blackDiscEdge: string;
  blackDiscSkirt: string;
  blackDiscRing: string;
  blackText: string;
  highlightSelected: string;
  highlightLastMove: string;
  highlightHint: string;
  legalDot: string;
  captureRing: string;
}

export const XIANGQI_BOARD_THEMES: Record<XiangqiBoardThemeId, XiangqiBoardThemePalette> = {
  wood: {
    id: 'wood',
    label: 'Gỗ Hương',
    outerFrame: '#3A1F0E',
    outerFrameLight: '#5C341B',
    frameInlay: '#D4A857',
    boardSurface: '#E8C58E',
    boardEdge: '#C79B5E',
    gridLine: '#4E2D16',
    gridEmboss: 'rgba(255, 240, 212, 0.32)',
    riverBg: 'rgba(110, 65, 28, 0.08)',
    riverText: '#532F16',
    redDiscTop: '#FFF9EF',
    redDiscEdge: '#EAD6B5',
    redDiscSkirt: '#8C4B38',
    redDiscRing: '#B91C1C',
    redText: '#B91C1C',
    blackDiscTop: '#F8F5EE',
    blackDiscEdge: '#DFD7C8',
    blackDiscSkirt: '#374151',
    blackDiscRing: '#1E293B',
    blackText: '#0F172A',
    highlightSelected: '#D97706',
    highlightLastMove: 'rgba(217, 119, 6, 0.24)',
    highlightHint: '#0284C7',
    legalDot: '#16A34A',
    captureRing: '#DC2626',
  },
  ink: {
    id: 'ink',
    label: 'Thủy Mặc',
    outerFrame: '#161412',
    outerFrameLight: '#2E2A27',
    frameInlay: '#B89B6A',
    boardSurface: '#F3ECE0',
    boardEdge: '#DDD0BC',
    gridLine: '#38332E',
    gridEmboss: 'rgba(255, 255, 255, 0.5)',
    riverBg: 'rgba(41, 37, 36, 0.045)',
    riverText: '#44403C',
    redDiscTop: '#FCF8F0',
    redDiscEdge: '#E8DEC8',
    redDiscSkirt: '#7B3434',
    redDiscRing: '#9E2A2B',
    redText: '#9E2A2B',
    blackDiscTop: '#F5F3EE',
    blackDiscEdge: '#DBD6CC',
    blackDiscSkirt: '#292524',
    blackDiscRing: '#1C1917',
    blackText: '#1C1917',
    highlightSelected: '#B48332',
    highlightLastMove: 'rgba(180, 131, 50, 0.22)',
    highlightHint: '#0369A1',
    legalDot: '#15803D',
    captureRing: '#9E2A2B',
  },
  jade: {
    id: 'jade',
    label: 'Ngọc Bích',
    outerFrame: '#09221A',
    outerFrameLight: '#154334',
    frameInlay: '#E0C06C',
    boardSurface: '#18543F',
    boardEdge: '#0E392A',
    gridLine: '#DFC173',
    gridEmboss: 'rgba(8, 32, 23, 0.55)',
    riverBg: 'rgba(7, 30, 22, 0.42)',
    riverText: '#EED284',
    redDiscTop: '#FFF9EC',
    redDiscEdge: '#EADAB9',
    redDiscSkirt: '#8C3B32',
    redDiscRing: '#C81E1E',
    redText: '#B91C1C',
    blackDiscTop: '#EFF5F2',
    blackDiscEdge: '#D2DFD8',
    blackDiscSkirt: '#13241F',
    blackDiscRing: '#0F172A',
    blackText: '#0B1320',
    highlightSelected: '#FBBF24',
    highlightLastMove: 'rgba(251, 191, 36, 0.24)',
    highlightHint: '#38BDF8',
    legalDot: '#34D399',
    captureRing: '#F87171',
  },
};

export interface XiangqiParticle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface XiangqiShockwave {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  color: string;
}

export interface XiangqiSlideAnim {
  piece: XiangqiPiece;
  from: BoardCoord;
  to: BoardCoord;
  progress: number;
}

export interface XiangqiDragRenderState {
  active: boolean;
  hasMoved: boolean;
  isTouch?: boolean;
  from: BoardCoord | null;
  piece: XiangqiPiece | null;
  hoverTarget?: BoardCoord | null;
  canvasX: number;
  canvasY: number;
}

export interface XiangqiBoardMetrics {
  width: number;
  height: number;
  padX: number;
  padY: number;
  cellSize: number;
}

function drawWoodOrStoneTexture(
  ctx: CanvasRenderingContext2D,
  themeId: XiangqiBoardThemeId,
  inset: number,
  boardW: number,
  boardH: number,
  palette: XiangqiBoardThemePalette
): void {
  const grad = ctx.createRadialGradient(
    inset + boardW * 0.5,
    inset + boardH * 0.45,
    Math.min(boardW, boardH) * 0.1,
    inset + boardW * 0.5,
    inset + boardH * 0.5,
    Math.max(boardW, boardH) * 0.72
  );
  grad.addColorStop(0, palette.boardSurface);
  grad.addColorStop(1, palette.boardEdge);
  ctx.fillStyle = grad;
  ctx.fillRect(inset, inset, boardW, boardH);

  ctx.save();
  ctx.beginPath();
  ctx.rect(inset, inset, boardW, boardH);
  ctx.clip();

  if (themeId === 'wood') {
    // Fine rosewood woodgrain lines across board surface
    ctx.strokeStyle = 'rgba(92, 46, 18, 0.055)';
    ctx.lineWidth = 1;
    const step = 11;
    for (let i = -2; i < boardH / step + 2; i++) {
      const baseY = inset + i * step;
      ctx.beginPath();
      ctx.moveTo(inset, baseY);
      const amp = 4 + (i % 3) * 2.5;
      ctx.bezierCurveTo(
        inset + boardW * 0.33,
        baseY + ((i % 2 === 0 ? 1 : -1) * amp),
        inset + boardW * 0.67,
        baseY + ((i % 2 === 0 ? -1 : 1) * amp * 0.8),
        inset + boardW,
        baseY + ((i % 3) - 1) * 2
      );
      ctx.stroke();
    }
  } else if (themeId === 'ink') {
    // Aged Xuan paper washes and subtle ink mist curves
    ctx.fillStyle = 'rgba(120, 106, 86, 0.04)';
    ctx.beginPath();
    ctx.ellipse(inset + boardW * 0.18, inset + boardH * 0.22, boardW * 0.24, boardH * 0.12, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(inset + boardW * 0.82, inset + boardH * 0.78, boardW * 0.26, boardH * 0.14, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Polished nephrite jade mineral veins
    ctx.strokeStyle = 'rgba(218, 245, 228, 0.06)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 6; i++) {
      const y0 = inset + (boardH * (i + 0.5)) / 6;
      ctx.beginPath();
      ctx.moveTo(inset, y0 + (i % 2 === 0 ? -18 : 16));
      ctx.bezierCurveTo(
        inset + boardW * 0.35,
        y0 + (i % 2 === 0 ? 22 : -24),
        inset + boardW * 0.65,
        y0 - 14,
        inset + boardW,
        y0 + 10
      );
      ctx.stroke();
    }
  }
  ctx.restore();
}

const MAX_XIANGQI_BOARD_CACHE = 4;
const xiangqiBoardCache = new Map<string, HTMLCanvasElement>();

interface XiangqiPieceSpriteEntry {
  canvas: HTMLCanvasElement;
  logicalSpan: number;
}
const MAX_XIANGQI_PIECE_CACHE = 48;
const xiangqiPieceSpriteCache = new Map<string, XiangqiPieceSpriteEntry>();

function bakeXiangqiDiscStamp(
  piece: XiangqiPiece,
  radius: number,
  palette: XiangqiBoardThemePalette,
  dpr: number
): XiangqiPieceSpriteEntry | null {
  if (typeof document === 'undefined') return null;
  const roundedRadius = Math.max(10, Math.round(radius));
  const key = `${palette.id}:${piece.side}:${piece.type}:${roundedRadius}:${dpr.toFixed(2)}`;
  const existing = xiangqiPieceSpriteCache.get(key);
  if (existing) return existing;

  if (xiangqiPieceSpriteCache.size >= MAX_XIANGQI_PIECE_CACHE) {
    const oldest = xiangqiPieceSpriteCache.keys().next().value;
    if (oldest) xiangqiPieceSpriteCache.delete(oldest);
  }

  const logicalSpan = Math.ceil(roundedRadius * 2.55);
  const off = document.createElement('canvas');
  off.width = Math.max(16, Math.round(logicalSpan * dpr));
  off.height = Math.max(16, Math.round(logicalSpan * dpr));
  const sctx = off.getContext('2d');
  if (!sctx) return null;

  sctx.scale(dpr, dpr);
  const cx = logicalSpan * 0.5;
  const cy = logicalSpan * 0.48;
  const r = roundedRadius;

  const isRed = piece.side === 'red';
  const topCol = isRed ? palette.redDiscTop : palette.blackDiscTop;
  const edgeCol = isRed ? palette.redDiscEdge : palette.blackDiscEdge;
  const skirtCol = isRed ? palette.redDiscSkirt : palette.blackDiscSkirt;
  const discRing = isRed ? palette.redDiscRing : palette.blackDiscRing;
  const textCol = isRed ? palette.redText : palette.blackText;
  const info = PIECE_DISPLAY_INFO[piece.side][piece.type];
  const skirtOffset = Math.max(2, r * 0.11);

  // Baked soft ground shadow (zero runtime shadowBlur)
  sctx.fillStyle = 'rgba(15, 10, 5, 0.16)';
  sctx.beginPath();
  sctx.ellipse(cx, cy + skirtOffset + 2.4, r * 1.07, r * 1.02, 0, 0, Math.PI * 2);
  sctx.fill();
  sctx.fillStyle = 'rgba(15, 10, 5, 0.24)';
  sctx.beginPath();
  sctx.ellipse(cx, cy + skirtOffset + 1.5, r * 1.01, r * 0.98, 0, 0, Math.PI * 2);
  sctx.fill();

  // 3D beveled wooden skirt beneath disc
  sctx.beginPath();
  sctx.arc(cx, cy + skirtOffset, r, 0, Math.PI * 2);
  sctx.fillStyle = skirtCol;
  sctx.fill();

  // Domed top face with radial ivory/boxwood specular highlight
  const faceGrad = sctx.createRadialGradient(
    cx - r * 0.28,
    cy - r * 0.3,
    r * 0.08,
    cx,
    cy,
    r
  );
  faceGrad.addColorStop(0, topCol);
  faceGrad.addColorStop(0.75, topCol);
  faceGrad.addColorStop(1, edgeCol);

  sctx.beginPath();
  sctx.arc(cx, cy, r, 0, Math.PI * 2);
  sctx.fillStyle = faceGrad;
  sctx.fill();

  sctx.lineWidth = Math.max(1.5, r * 0.082);
  sctx.strokeStyle = discRing;
  sctx.stroke();

  sctx.beginPath();
  sctx.arc(cx, cy, r * 0.92, -Math.PI * 0.85, -Math.PI * 0.15);
  sctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  sctx.lineWidth = Math.max(1, r * 0.04);
  sctx.stroke();

  sctx.beginPath();
  sctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  sctx.lineWidth = Math.max(1.1, r * 0.048);
  sctx.strokeStyle = discRing;
  sctx.globalAlpha = 0.78;
  sctx.stroke();

  sctx.beginPath();
  sctx.arc(cx, cy, r * 0.73, 0, Math.PI * 2);
  sctx.lineWidth = Math.max(0.7, r * 0.025);
  sctx.globalAlpha = 0.32;
  sctx.stroke();
  sctx.globalAlpha = 1;

  // Carved calligraphic glyph
  sctx.textAlign = 'center';
  sctx.textBaseline = 'middle';
  const hanziSize = Math.round(r * 0.94);
  sctx.font = `700 ${hanziSize}px "Noto Serif Display", "Noto Serif", "Plus Jakarta Sans", serif`;
  sctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  sctx.fillText(info.hanzi, cx, cy - r * 0.08 + 1);
  sctx.fillStyle = textCol;
  sctx.fillText(info.hanzi, cx, cy - r * 0.08);

  sctx.font = `700 ${Math.max(7.5, Math.round(r * 0.27))}px "Plus Jakarta Sans", sans-serif`;
  sctx.globalAlpha = 0.8;
  sctx.fillText(info.shortVi.toUpperCase(), cx, cy + r * 0.56);
  sctx.globalAlpha = 1;

  const entry: XiangqiPieceSpriteEntry = { canvas: off, logicalSpan };
  xiangqiPieceSpriteCache.set(key, entry);
  return entry;
}

function drawTactileXiangqiPieceCached(
  ctx: CanvasRenderingContext2D,
  piece: XiangqiPiece,
  x: number,
  y: number,
  radius: number,
  palette: XiangqiBoardThemePalette,
  dpr: number,
  options?: { isSelected?: boolean; isCheckTarget?: boolean; isLifted?: boolean; pulsePhase?: number }
): void {
  const pulse = 0.5 + 0.5 * Math.sin(options?.pulsePhase ?? 0);
  if (options?.isCheckTarget) {
    ctx.save();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.18 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = `rgba(220, 38, 38, ${0.26 + pulse * 0.16})`;
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.18, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (options?.isSelected) {
    ctx.save();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.24)';
    ctx.beginPath();
    ctx.arc(x, y, radius * 1.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (options?.isLifted) {
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
    ctx.beginPath();
    ctx.ellipse(x, y + 9, radius * 1.12, radius * 0.96, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.ellipse(x, y + 7, radius * 0.98, radius * 0.84, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const stamp = bakeXiangqiDiscStamp(piece, radius, palette, dpr);
  if (!stamp) return;
  const roundedRadius = Math.max(10, Math.round(radius));
  const scaleFactor = radius / roundedRadius;
  const drawSpan = stamp.logicalSpan * scaleFactor;
  ctx.drawImage(stamp.canvas, x - drawSpan * 0.5, y - drawSpan * 0.48, drawSpan, drawSpan);

  if (options?.isSelected) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius + 3.5, 0, Math.PI * 2);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = palette.highlightSelected;
    ctx.stroke();
    ctx.restore();
  } else if (options?.isCheckTarget) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, radius + 4, 0, Math.PI * 2);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#EF4444';
    ctx.stroke();
    ctx.restore();
  }
}

function drawGlowHintArrow(
  ctx: CanvasRenderingContext2D,
  fromPt: { x: number; y: number },
  toPt: { x: number; y: number },
  color: string,
  cellSize: number
): void {
  const dx = toPt.x - fromPt.x;
  const dy = toPt.y - fromPt.y;
  const len = Math.hypot(dx, dy);
  if (len < 6) return;

  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(18, Math.max(11, cellSize * 0.34));
  const shaftEndX = toPt.x - Math.cos(angle) * (headLen * 0.65);
  const shaftEndY = toPt.y - Math.sin(angle) * (headLen * 0.65);

  ctx.save();
  ctx.lineCap = 'round';
  const shaftW = Math.max(3.5, cellSize * 0.085);

  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.24;
  ctx.lineWidth = shaftW * 2.1;
  ctx.beginPath();
  ctx.moveTo(fromPt.x, fromPt.y);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  ctx.globalAlpha = 1;
  ctx.lineWidth = shaftW;
  ctx.beginPath();
  ctx.moveTo(fromPt.x, fromPt.y);
  ctx.lineTo(shaftEndX, shaftEndY);
  ctx.stroke();

  // Geometric arrowhead
  ctx.beginPath();
  ctx.moveTo(toPt.x, toPt.y);
  ctx.lineTo(
    toPt.x - Math.cos(angle - Math.PI / 6.5) * headLen,
    toPt.y - Math.sin(angle - Math.PI / 6.5) * headLen
  );
  ctx.lineTo(
    toPt.x - Math.cos(angle + Math.PI / 6.5) * headLen,
    toPt.y - Math.sin(angle + Math.PI / 6.5) * headLen
  );
  ctx.closePath();
  ctx.fill();

  // Target halo
  ctx.globalAlpha = 0.24;
  ctx.beginPath();
  ctx.arc(toPt.x, toPt.y, cellSize * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function getCachedXiangqiStaticBoard(
  width: number,
  height: number,
  padX: number,
  padY: number,
  cellSize: number,
  dpr: number,
  palette: XiangqiBoardThemePalette,
  isFlipped: boolean
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const key = `v1:${width}x${height}:${dpr.toFixed(2)}:${palette.id}:${isFlipped ? 1 : 0}`;
  const existing = xiangqiBoardCache.get(key);
  if (existing) return existing;

  if (xiangqiBoardCache.size >= MAX_XIANGQI_BOARD_CACHE) {
    const oldest = xiangqiBoardCache.keys().next().value;
    if (oldest) xiangqiBoardCache.delete(oldest);
  }

  const off = document.createElement('canvas');
  off.width = Math.round(width * dpr);
  off.height = Math.round(height * dpr);
  const octx = off.getContext('2d');
  if (!octx) return null;

  octx.scale(dpr, dpr);

  // 1. Beveled Lacquered Outer Frame + Metallic Inlay
  const frameGrad = octx.createLinearGradient(0, 0, width, height);
  frameGrad.addColorStop(0, palette.outerFrameLight);
  frameGrad.addColorStop(0.5, palette.outerFrame);
  frameGrad.addColorStop(1, palette.outerFrame);
  octx.fillStyle = frameGrad;
  octx.fillRect(0, 0, width, height);

  const inset = Math.max(7, Math.round(cellSize * 0.16));
  const boardW = width - inset * 2;
  const boardH = height - inset * 2;

  octx.strokeStyle = palette.frameInlay;
  octx.globalAlpha = 0.52;
  octx.lineWidth = 1.25;
  octx.strokeRect(inset - 2.5, inset - 2.5, boardW + 5, boardH + 5);
  octx.globalAlpha = 1;

  // 2. Crafted Board Surface Texture
  drawWoodOrStoneTexture(octx, palette.id, inset, boardW, boardH, palette);

  octx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
  octx.lineWidth = 2;
  octx.strokeRect(inset, inset, boardW, boardH);

  const gridLeft = padX;
  const gridTop = padY;
  const gridRight = padX + (BOARD_COLS - 1) * cellSize;
  const gridBottom = padY + (BOARD_ROWS - 1) * cellSize;

  // 3. River band & engraved banks
  const riverY1 = gridTop + 4 * cellSize;
  octx.fillStyle = palette.riverBg;
  octx.fillRect(gridLeft, riverY1, gridRight - gridLeft, cellSize);

  octx.strokeStyle = palette.gridEmboss;
  octx.lineWidth = 2.4;
  octx.strokeRect(gridLeft - 4, gridTop - 3, gridRight - gridLeft + 8, gridBottom - gridTop + 8);

  octx.strokeStyle = palette.gridLine;
  octx.lineWidth = 2.2;
  octx.strokeRect(gridLeft - 4, gridTop - 4, gridRight - gridLeft + 8, gridBottom - gridTop + 8);

  const cornerSize = Math.max(7, cellSize * 0.16);
  const frameCorners: [number, number, number, number][] = [
    [gridLeft - 7, gridTop - 7, 1, 1],
    [gridRight + 7, gridTop - 7, -1, 1],
    [gridLeft - 7, gridBottom + 7, 1, -1],
    [gridRight + 7, gridBottom + 7, -1, -1],
  ];
  octx.lineWidth = 1.6;
  for (const [cx, cy, sx, sy] of frameCorners) {
    octx.beginPath();
    octx.moveTo(cx, cy + sy * cornerSize);
    octx.lineTo(cx, cy);
    octx.lineTo(cx + sx * cornerSize, cy);
    octx.stroke();
  }

  octx.lineWidth = 1.25;
  for (let r = 0; r < BOARD_ROWS; r++) {
    const y = gridTop + r * cellSize;
    octx.strokeStyle = palette.gridEmboss;
    octx.beginPath();
    octx.moveTo(gridLeft, y + 0.8);
    octx.lineTo(gridRight, y + 0.8);
    octx.stroke();

    octx.strokeStyle = palette.gridLine;
    octx.beginPath();
    octx.moveTo(gridLeft, y);
    octx.lineTo(gridRight, y);
    octx.stroke();
  }

  for (let c = 0; c < BOARD_COLS; c++) {
    const x = gridLeft + c * cellSize;
    octx.strokeStyle = palette.gridLine;
    if (c === 0 || c === BOARD_COLS - 1) {
      octx.beginPath();
      octx.moveTo(x, gridTop);
      octx.lineTo(x, gridBottom);
      octx.stroke();
    } else {
      octx.beginPath();
      octx.moveTo(x, gridTop);
      octx.lineTo(x, gridTop + 4 * cellSize);
      octx.stroke();

      octx.beginPath();
      octx.moveTo(x, gridTop + 5 * cellSize);
      octx.lineTo(x, gridBottom);
      octx.stroke();
    }
  }

  const drawPalaceCross = (topRow: number) => {
    const x1 = gridLeft + 3 * cellSize;
    const x2 = gridLeft + 5 * cellSize;
    const y1 = gridTop + topRow * cellSize;
    const y2 = gridTop + (topRow + 2) * cellSize;
    octx.strokeStyle = palette.gridLine;
    octx.beginPath();
    octx.moveTo(x1, y1);
    octx.lineTo(x2, y2);
    octx.moveTo(x2, y1);
    octx.lineTo(x1, y2);
    octx.stroke();
  };
  drawPalaceCross(0);
  drawPalaceCross(7);

  const drawMarker = (r: number, c: number, drawLeft: boolean, drawRight: boolean) => {
    const cx = gridLeft + c * cellSize;
    const cy = gridTop + r * cellSize;
    const gap = Math.max(3, cellSize * 0.085);
    const len = Math.max(5, cellSize * 0.145);
    octx.lineWidth = 1.2;
    octx.strokeStyle = palette.gridLine;
    const corners = [
      drawLeft ? [-1, -1] : null,
      drawRight ? [1, -1] : null,
      drawLeft ? [-1, 1] : null,
      drawRight ? [1, 1] : null,
    ];
    for (const pair of corners) {
      if (!pair) continue;
      const [sx, sy] = pair;
      octx.beginPath();
      octx.moveTo(cx + sx * gap, cy + sy * (gap + len));
      octx.lineTo(cx + sx * gap, cy + sy * gap);
      octx.lineTo(cx + sx * (gap + len), cy + sy * gap);
      octx.stroke();
    }
  };

  const markerCoords: [number, number][] = [
    [2, 1],
    [2, 7],
    [7, 1],
    [7, 7],
    [3, 0],
    [3, 2],
    [3, 4],
    [3, 6],
    [3, 8],
    [6, 0],
    [6, 2],
    [6, 4],
    [6, 6],
    [6, 8],
  ];
  for (const [r, c] of markerCoords) {
    drawMarker(r, c, c > 0, c < 8);
  }

  const riverCenterY = riverY1 + cellSize * 0.5;
  const riverCenterX = gridLeft + cellSize * 4;
  octx.fillStyle = palette.riverText;
  octx.globalAlpha = 0.88;
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  const riverFontSize = Math.max(8, Math.round(cellSize * 0.32));
  octx.font = `700 ${riverFontSize}px "Noto Serif Display", "Noto Serif", "Plus Jakarta Sans", serif`;
  const useCompactRiver = cellSize < 26;
  const leftRiverText = useCompactRiver ? (isFlipped ? '漢 界' : '楚 河') : isFlipped ? '漢 界 · HÁN GIỚI' : '楚 河 · SỞ HÀ';
  const rightRiverText = useCompactRiver ? (isFlipped ? '楚 河' : '漢 界') : isFlipped ? '楚 河 · SỞ HÀ' : '漢 界 · HÁN GIỚI';
  octx.fillText(leftRiverText, gridLeft + cellSize * 2, riverCenterY);
  octx.fillText(rightRiverText, gridLeft + cellSize * 6, riverCenterY);

  octx.strokeStyle = palette.riverText;
  octx.lineWidth = 1;
  octx.globalAlpha = 0.36;
  const dR = Math.max(5, cellSize * 0.13);
  octx.beginPath();
  octx.moveTo(riverCenterX, riverCenterY - dR);
  octx.lineTo(riverCenterX + dR, riverCenterY);
  octx.lineTo(riverCenterX, riverCenterY + dR);
  octx.lineTo(riverCenterX - dR, riverCenterY);
  octx.closePath();
  octx.stroke();
  octx.globalAlpha = 1;

  xiangqiBoardCache.set(key, off);
  return off;
}

export function renderXiangqiBoardCanvas(params: {
  canvas: HTMLCanvasElement;
  board: XiangqiBoard;
  metrics: XiangqiBoardMetrics;
  palette: XiangqiBoardThemePalette;
  isFlipped: boolean;
  selectedSquare: BoardCoord | null;
  legalTargets: BoardCoord[];
  lastMove: XiangqiMove | null;
  hintMove: XiangqiMove | null;
  inCheckSide: XiangqiSide | null;
  slideAnim: XiangqiSlideAnim | null;
  dragState: XiangqiDragRenderState;
  particles: XiangqiParticle[];
  shockwaves: XiangqiShockwave[];
  pendingMove?: { from: BoardCoord; to: BoardCoord } | null;
  animTime: number;
  pixelFxEngine?: PixelFxCanvasEngine | null;
}): void {
  const {
    canvas,
    board,
    metrics,
    palette,
    isFlipped,
    selectedSquare,
    legalTargets,
    lastMove,
    hintMove,
    inCheckSide,
    slideAnim,
    dragState,
    particles,
    shockwaves,
    pendingMove = null,
    animTime,
    pixelFxEngine = null,
  } = params;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const { width, height, padX, padY, cellSize } = metrics;
  const maxDpr = dragState.isTouch || width < 440 ? 1.5 : 2;
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const targetW = Math.round(width * dpr);
  const targetH = Math.round(height * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }

  const toDisplayCoord = (coord: BoardCoord) =>
    isFlipped
      ? { dr: BOARD_ROWS - 1 - coord.row, dc: BOARD_COLS - 1 - coord.col }
      : { dr: coord.row, dc: coord.col };

  const boardToCanvasPoint = (coord: BoardCoord) => {
    const { dr, dc } = toDisplayCoord(coord);
    return {
      x: padX + dc * cellSize,
      y: padY + dr * cellSize,
    };
  };

  ctx.save();
  ctx.scale(dpr, dpr);

  // 1-3. Blit Cached Frame, Wood/Stone Tabletop Texture, Grid, Palaces, River & Crosshairs
  const cachedBoard = getCachedXiangqiStaticBoard(
    width,
    height,
    padX,
    padY,
    cellSize,
    dpr,
    palette,
    isFlipped
  );
  if (cachedBoard) {
    ctx.drawImage(cachedBoard, 0, 0, width, height);
  } else {
    ctx.fillStyle = palette.outerFrame;
    ctx.fillRect(0, 0, width, height);
    const inset = Math.max(7, Math.round(cellSize * 0.16));
    drawWoodOrStoneTexture(ctx, palette.id, inset, width - inset * 2, height - inset * 2, palette);
  }

  // 4. Last move square tint + corner brackets
  if (lastMove) {
    const fromPt = boardToCanvasPoint(lastMove.from);
    const toPt = boardToCanvasPoint(lastMove.to);
    const box = cellSize * 0.84;
    const half = box / 2;
    const bLen = Math.max(7, box * 0.26);

    ctx.fillStyle = palette.highlightLastMove;
    ctx.fillRect(fromPt.x - half, fromPt.y - half, box, box);
    ctx.fillRect(toPt.x - half, toPt.y - half, box, box);

    ctx.strokeStyle = palette.highlightSelected;
    ctx.lineWidth = 2;
    for (const [sx, sy] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]) {
      const cx = toPt.x + sx * half;
      const cy = toPt.y + sy * half;
      ctx.beginPath();
      ctx.moveTo(cx, cy - sy * bLen);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx - sx * bLen, cy);
      ctx.stroke();
    }
  }

  // 5. Legal move indicators
  const pieceRadius = Math.max(15, cellSize * 0.425);
  for (const target of legalTargets) {
    const pt = boardToCanvasPoint(target);
    const hasEnemy = board[target.row][target.col] !== null;
    ctx.save();
    if (hasEnemy) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pieceRadius + 4, 0, Math.PI * 2);
      ctx.lineWidth = 2.8;
      ctx.strokeStyle = palette.captureRing;
      ctx.setLineDash([7, 4]);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(6.5, cellSize * 0.165), 0, Math.PI * 2);
      ctx.fillStyle = palette.legalDot;
      ctx.globalAlpha = 0.24;
      ctx.fill();
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, Math.max(4, cellSize * 0.095), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 5b. Pending Online Move dashed pulsing rings
  if (pendingMove) {
    const pulseAlpha = 0.55 + 0.35 * Math.sin(animTime * 8);
    ctx.save();
    ctx.globalAlpha = pulseAlpha;
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([6, 4]);
    for (const sq of [pendingMove.from, pendingMove.to]) {
      const pt = boardToCanvasPoint(sq);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pieceRadius + 5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Static Pieces (cached wooden/jade disc sprite stamps)
  const checkedKingPos = inCheckSide ? findKingPosition(board, inCheckSide) : null;
  for (let r = 0; r < BOARD_ROWS; r++) {
    for (let c = 0; c < BOARD_COLS; c++) {
      const piece = board[r][c];
      if (!piece) continue;
      if (slideAnim && slideAnim.to.row === r && slideAnim.to.col === c) continue;
      if (dragState.active && dragState.hasMoved && dragState.from?.row === r && dragState.from?.col === c) {
        continue;
      }
      const pt = boardToCanvasPoint({ row: r, col: c });
      const isSel = selectedSquare?.row === r && selectedSquare?.col === c;
      const isCheckTarget =
        checkedKingPos !== null && checkedKingPos.row === r && checkedKingPos.col === c;
      drawTactileXiangqiPieceCached(ctx, piece, pt.x, pt.y, pieceRadius, palette, dpr, {
        isSelected: isSel,
        isCheckTarget,
        pulsePhase: animTime * 5,
      });
    }
  }

  // 8. Sliding piece
  if (slideAnim) {
    const fromPt = boardToCanvasPoint(slideAnim.from);
    const toPt = boardToCanvasPoint(slideAnim.to);
    const t = 1 - Math.pow(1 - Math.min(1, slideAnim.progress), 3);
    const ix = fromPt.x + (toPt.x - fromPt.x) * t;
    const iy = fromPt.y + (toPt.y - fromPt.y) * t;
    drawTactileXiangqiPieceCached(ctx, slideAnim.piece, ix, iy, pieceRadius * 1.05, palette, dpr, {
      isLifted: true,
    });
  }

  // 9. Drag hover intersection reticle + Dragged piece
  if (dragState.active && dragState.hasMoved && dragState.piece) {
    if (dragState.hoverTarget) {
      const hpt = boardToCanvasPoint(dragState.hoverTarget);
      ctx.save();
      ctx.strokeStyle = palette.highlightSelected;
      ctx.lineWidth = 2.6;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
      ctx.beginPath();
      ctx.arc(hpt.x, hpt.y, pieceRadius * 1.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    drawTactileXiangqiPieceCached(
      ctx,
      dragState.piece,
      dragState.canvasX,
      dragState.canvasY,
      pieceRadius * (dragState.isTouch ? 1.22 : 1.12),
      palette,
      dpr,
      { isSelected: true, isLifted: true }
    );
  }

  // 10. Hint arrow (rendered above static pieces so capture arrowheads remain crisp)
  if (hintMove) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    drawGlowHintArrow(
      ctx,
      boardToCanvasPoint(hintMove.from),
      boardToCanvasPoint(hintMove.to),
      palette.highlightHint,
      cellSize
    );
    ctx.restore();
  }

  // 11. Shockwave Rings (captures / check)
  for (let i = 0; i < shockwaves.length; i++) {
    const sw = shockwaves[i];
    const progress = Math.min(1, sw.life / sw.maxLife);
    const radius = sw.maxRadius * (0.35 + 0.65 * progress);
    const alpha = (1 - progress) * 0.72;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = Math.max(1.2, (1 - progress) * 3.5);
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 11. Pooled particles
  for (let i = 0; i < particles.length; i++) {
    const p = particles[i];
    if (!p.active) continue;
    const alpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * alpha + 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 12. PixelFX Sprite Overlay (246 effects engine)
  pixelFxEngine?.render(ctx);

  ctx.restore();
}
