import {
  type GoBoard,
  type GoBoardSize,
  type GoCoord,
  type GoScoreSummary,
  type GoSide,
  getHoshiPoints,
} from './goEngine.ts';

export type GoThemeId = 'kaya' | 'bamboo' | 'slate';

export interface GoThemeConfig {
  id: GoThemeId;
  name: string;
  boardTop: string;
  boardBottom: string;
  border: string;
  grid: string;
  coord: string;
  hoshi: string;
  lastMoveBlack: string;
  lastMoveWhite: string;
}

export const GO_THEMES: readonly GoThemeConfig[] = [
  {
    id: 'kaya',
    name: 'Gỗ Kaya',
    boardTop: '#E8C583',
    boardBottom: '#CFA059',
    border: '#7A5122',
    grid: 'rgba(61, 38, 12, 0.78)',
    coord: '#5E3B16',
    hoshi: '#3D260C',
    lastMoveBlack: '#F8FAFC',
    lastMoveWhite: '#0F172A',
  },
  {
    id: 'bamboo',
    name: 'Tre Xanh',
    boardTop: '#C9D6B0',
    boardBottom: '#9FB384',
    border: '#495C3A',
    grid: 'rgba(34, 51, 27, 0.72)',
    coord: '#314526',
    hoshi: '#22331B',
    lastMoveBlack: '#FEF08A',
    lastMoveWhite: '#14532D',
  },
  {
    id: 'slate',
    name: 'Đá Huyền',
    boardTop: '#293548',
    boardBottom: '#1B2535',
    border: '#0F172A',
    grid: 'rgba(148, 163, 184, 0.45)',
    coord: '#94A3B8',
    hoshi: '#CBD5E1',
    lastMoveBlack: '#38BDF8',
    lastMoveWhite: '#0F172A',
  },
];

export interface GoRenderParticle {
  x: number; // board-normalized coord (col)
  y: number; // board-normalized coord (row)
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  radius: number;
}

export interface GoShockwave {
  row: number;
  col: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface GoBoardGeometry {
  width: number;
  height: number;
  pad: number;
  step: number;
  originX: number;
  originY: number;
  boardSize: GoBoardSize;
  stoneRadius: number;
}

export function computeGoGeometry(
  width: number,
  height: number,
  boardSize: GoBoardSize
): GoBoardGeometry {
  const minDim = Math.min(width, height);
  const pad = Math.max(26, minDim * 0.068);
  const usable = Math.max(80, minDim - pad * 2);
  const step = usable / Math.max(1, boardSize - 1);
  const originX = (width - usable) / 2;
  const originY = (height - usable) / 2;
  const stoneRadius = step * 0.465;
  return { width, height, pad, step, originX, originY, boardSize, stoneRadius };
}

export function hitTestGoIntersection(
  geo: GoBoardGeometry,
  x: number,
  y: number
): GoCoord | null {
  const col = Math.round((x - geo.originX) / geo.step);
  const row = Math.round((y - geo.originY) / geo.step);
  if (row < 0 || row >= geo.boardSize || col < 0 || col >= geo.boardSize) return null;
  const px = geo.originX + col * geo.step;
  const py = geo.originY + row * geo.step;
  const dist = Math.hypot(x - px, y - py);
  if (dist > geo.step * 0.56) return null;
  return { row, col };
}

const LETTERS = 'ABCDEFGHJKLMNOPQRST';

export function renderGoBoard(
  ctx: CanvasRenderingContext2D,
  geo: GoBoardGeometry,
  params: {
    board: GoBoard;
    sideToMove: GoSide;
    theme: GoThemeConfig;
    lastMove: GoCoord | null;
    hover: GoCoord | null;
    hint: GoCoord | null;
    canInteract: boolean;
    score?: GoScoreSummary | null;
    deadStoneKeys?: ReadonlySet<string>;
    atariKeys?: ReadonlySet<string>;
    particles?: GoRenderParticle[];
    shockwaves?: GoShockwave[];
    timeSec: number;
  }
): void {
  const { width, height, originX, originY, step, boardSize, stoneRadius } = geo;
  const { theme, board } = params;
  const usable = step * (boardSize - 1);

  ctx.save();
  // Board surface gradient
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, theme.boardTop);
  bg.addColorStop(1, theme.boardBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle wood grain lines for non-slate themes
  if (theme.id !== 'slate') {
    ctx.strokeStyle =
      theme.id === 'kaya' ? 'rgba(130, 82, 24, 0.08)' : 'rgba(55, 80, 38, 0.07)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 18; i++) {
      const y = (i / 17) * height;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(
        width * 0.3,
        y + Math.sin(i * 1.4) * 5,
        width * 0.7,
        y - Math.cos(i * 1.1) * 5,
        width,
        y
      );
      ctx.stroke();
    }
  }

  // Outer bevel frame
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, width - 4, height - 4);

  // Grid lines
  ctx.strokeStyle = theme.grid;
  ctx.lineWidth = boardSize === 19 ? 1 : 1.25;
  for (let i = 0; i < boardSize; i++) {
    const pos = originX + i * step;
    const py = originY + i * step;
    ctx.beginPath();
    ctx.moveTo(pos, originY);
    ctx.lineTo(pos, originY + usable);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(originX, py);
    ctx.lineTo(originX + usable, py);
    ctx.stroke();
  }

  // Hoshi star points
  ctx.fillStyle = theme.hoshi;
  const hoshiR = Math.max(2.4, step * 0.09);
  for (const pt of getHoshiPoints(boardSize)) {
    ctx.beginPath();
    ctx.arc(originX + pt.col * step, originY + pt.row * step, hoshiR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Coordinates
  const fontSize = Math.max(9, Math.min(12, Math.floor(geo.pad * 0.42)));
  ctx.fillStyle = theme.coord;
  ctx.font = `600 ${fontSize}px ui-monospace, SFMono-Regular, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < boardSize; i++) {
    const letter = LETTERS[i] ?? '';
    const num = String(boardSize - i);
    const x = originX + i * step;
    const y = originY + i * step;
    ctx.fillText(letter, x, originY - geo.pad * 0.56);
    ctx.fillText(letter, x, originY + usable + geo.pad * 0.56);
    ctx.fillText(num, originX - geo.pad * 0.58, y);
    ctx.fillText(num, originX + usable + geo.pad * 0.58, y);
  }

  // Territory overlay after match finishes
  if (params.score) {
    const sq = step * 0.34;
    for (let r = 0; r < boardSize; r++) {
      for (let c = 0; c < boardSize; c++) {
        const owner = params.score.territoryMap[r]?.[c];
        if (!owner) continue;
        const px = originX + c * step;
        const py = originY + r * step;
        ctx.fillStyle =
          owner === 'black' ? 'rgba(15, 23, 42, 0.72)' : 'rgba(248, 250, 252, 0.85)';
        ctx.strokeStyle = owner === 'black' ? 'rgba(255,255,255,0.4)' : 'rgba(15,23,42,0.5)';
        ctx.lineWidth = 1;
        ctx.fillRect(px - sq / 2, py - sq / 2, sq, sq);
        ctx.strokeRect(px - sq / 2, py - sq / 2, sq, sq);
      }
    }
  }

  // Hover ghost stone
  if (
    params.canInteract &&
    params.hover &&
    board[params.hover.row]?.[params.hover.col] === null
  ) {
    const px = originX + params.hover.col * step;
    const py = originY + params.hover.row * step;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.beginPath();
    ctx.arc(px, py, stoneRadius, 0, Math.PI * 2);
    ctx.fillStyle = params.sideToMove === 'black' ? '#0B0F17' : '#F8FAFC';
    ctx.fill();
    ctx.restore();
  }

  // Hint pulsing ring
  if (params.hint && board[params.hint.row]?.[params.hint.col] === null) {
    const px = originX + params.hint.col * step;
    const py = originY + params.hint.row * step;
    const pulse = 0.7 + 0.3 * Math.sin(params.timeSec * 6);
    ctx.save();
    ctx.strokeStyle = `rgba(16, 185, 129, ${pulse})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(px, py, stoneRadius * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Stones
  for (let r = 0; r < boardSize; r++) {
    for (let c = 0; c < boardSize; c++) {
      const stone = board[r][c];
      if (!stone) continue;
      const px = originX + c * step;
      const py = originY + r * step;

      // Ground drop shadow
      const isDead = params.deadStoneKeys?.has(`${r},${c}`) ?? false;
      ctx.save();
      if (isDead) ctx.globalAlpha = 0.42;

      ctx.beginPath();
      ctx.arc(px + stoneRadius * 0.08, py + stoneRadius * 0.14, stoneRadius * 0.99, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.fill();

      // 3D radial gradient
      const g = ctx.createRadialGradient(
        px - stoneRadius * 0.3,
        py - stoneRadius * 0.32,
        stoneRadius * 0.08,
        px,
        py,
        stoneRadius
      );
      if (stone === 'black') {
        g.addColorStop(0, '#4B5563');
        g.addColorStop(0.35, '#171C26');
        g.addColorStop(1, '#05070B');
      } else {
        g.addColorStop(0, '#FFFFFF');
        g.addColorStop(0.6, '#E9EEF5');
        g.addColorStop(1, '#B8C4D4');
      }
      ctx.beginPath();
      ctx.arc(px, py, stoneRadius, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = stone === 'black' ? 'rgba(0,0,0,0.65)' : 'rgba(100,116,139,0.5)';
      ctx.lineWidth = 0.8;
      ctx.stroke();

      // Last move marker
      if (!isDead && params.lastMove && params.lastMove.row === r && params.lastMove.col === c) {
        ctx.beginPath();
        ctx.arc(px, py, stoneRadius * 0.34, 0, Math.PI * 2);
        ctx.strokeStyle = stone === 'black' ? theme.lastMoveBlack : theme.lastMoveWhite;
        ctx.lineWidth = Math.max(1.8, stoneRadius * 0.16);
        ctx.stroke();
      }
      ctx.restore();

      // Dead-stone X mark during scoring phase
      if (isDead) {
        ctx.save();
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = Math.max(2, stoneRadius * 0.22);
        const d = stoneRadius * 0.45;
        ctx.beginPath();
        ctx.moveTo(px - d, py - d);
        ctx.lineTo(px + d, py + d);
        ctx.moveTo(px + d, py - d);
        ctx.lineTo(px - d, py + d);
        ctx.stroke();
        ctx.restore();
      } else if (params.atariKeys?.has(`${r},${c}`)) {
        // Pulsing Atari warning ring for 1-liberty stones
        const pulse = 0.55 + 0.45 * Math.sin(params.timeSec * 7.5);
        ctx.save();
        ctx.strokeStyle = `rgba(244, 63, 94, ${pulse})`;
        ctx.lineWidth = Math.max(1.8, stoneRadius * 0.15);
        ctx.beginPath();
        ctx.arc(px, py, stoneRadius * 0.92, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Shockwaves
  if (params.shockwaves) {
    for (const sw of params.shockwaves) {
      const p = 1 - sw.life / sw.maxLife;
      const px = originX + sw.col * step;
      const py = originY + sw.row * step;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p) * 0.7;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = Math.max(1, (1 - p) * 3.5);
      ctx.beginPath();
      ctx.arc(px, py, stoneRadius * (0.9 + p * 1.45), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Capture burst particles
  if (params.particles) {
    for (const pt of params.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(
        originX + pt.x * step,
        originY + pt.y * step,
        pt.radius,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.restore();
    }
  }

  ctx.restore();
}
