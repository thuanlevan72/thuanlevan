export type GoSide = 'black' | 'white';
export type GoBoardSize = 9 | 13 | 19;
export type GoGameMode = 'ai' | 'pvp' | 'online';
export type GoDifficulty = 1 | 2 | 3 | 4 | 5;

export interface GoCoord {
  row: number;
  col: number;
}

export type GoBoard = (GoSide | null)[][];

export interface GoMove {
  side: GoSide;
  coord: GoCoord | null; // null = pass
  captures: GoCoord[];
  notation: string;
  moveNumber: number;
}

export interface GoScoreSummary {
  blackStones: number;
  whiteStones: number;
  blackTerritory: number;
  whiteTerritory: number;
  blackCaptures: number;
  whiteCaptures: number;
  komi: number;
  blackTotal: number;
  whiteTotal: number;
  margin: number;
  winner: GoSide | null;
  territoryMap: (GoSide | null)[][]; // filled for scored empty regions
}

export interface GoGameResult {
  status: 'ongoing' | 'black_win' | 'white_win' | 'draw';
  reason: 'score' | 'resign' | 'agreement' | 'timeout' | 'abandon' | null;
  winner: GoSide | null;
  score?: GoScoreSummary;
}

export interface GoGameState {
  boardSize: GoBoardSize;
  board: GoBoard;
  sideToMove: GoSide;
  komi: number;
  capturesByBlack: number;
  capturesByWhite: number;
  consecutivePasses: number;
  previousPositionKey: string | null;
  lastMove: GoMove | null;
  moveHistory: GoMove[];
  result: GoGameResult;
}

export interface GoLevelConfig {
  level: GoDifficulty;
  name: string;
  badge: string;
  summary: string;
}

export const GO_LEVELS: readonly GoLevelConfig[] = [
  { level: 1, name: 'Nhập Môn', badge: 'Cấp 1', summary: 'Chơi thoáng · Thỉnh thoảng đi nước mềm' },
  { level: 2, name: 'Kỳ Thủ', badge: 'Cấp 2', summary: 'Biết bắt quân, cứu khí & giữ đất cơ bản' },
  { level: 3, name: 'Sơ Đẳng', badge: 'Cấp 3', summary: 'Ưu tiên hoshi, nối nhóm & đe dọa atari' },
  { level: 4, name: 'Trung Đẳng', badge: 'Cấp 4', summary: 'Cân bằng tấn công – bảo vệ mắt thật' },
  { level: 5, name: 'Kỳ Thánh', badge: 'Cấp 5', summary: 'Đọc sâu chiến thuật địa bàn & bắt khí' },
];

const GO_LETTERS = 'ABCDEFGHJKLMNOPQRST'; // Standard Go omits 'I'
const DIRS: readonly [number, number][] = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function getOppositeGoSide(side: GoSide): GoSide {
  return side === 'black' ? 'white' : 'black';
}

export function createEmptyGoBoard(size: GoBoardSize): GoBoard {
  return Array.from({ length: size }, () => Array<GoSide | null>(size).fill(null));
}

export function cloneGoBoard(board: GoBoard): GoBoard {
  return board.map((row) => [...row]);
}

export function isInsideGoBoard(size: number, row: number, col: number): boolean {
  return row >= 0 && row < size && col >= 0 && col < size;
}

export function getGoPositionKey(board: GoBoard): string {
  let out = '';
  for (let r = 0; r < board.length; r++) {
    const row = board[r];
    for (let c = 0; c < row.length; c++) {
      const cell = row[c];
      out += cell === 'black' ? 'B' : cell === 'white' ? 'W' : '.';
    }
    if (r < board.length - 1) out += '/';
  }
  return out;
}

export function formatGoCoord(row: number, col: number, boardSize: GoBoardSize): string {
  const letter = GO_LETTERS[col] ?? String(col + 1);
  const rank = boardSize - row;
  return `${letter}${rank}`;
}

export function getHoshiPoints(boardSize: GoBoardSize): GoCoord[] {
  if (boardSize === 9) {
    return [
      { row: 2, col: 2 },
      { row: 2, col: 6 },
      { row: 4, col: 4 },
      { row: 6, col: 2 },
      { row: 6, col: 6 },
    ];
  }
  if (boardSize === 13) {
    return [
      { row: 3, col: 3 },
      { row: 3, col: 9 },
      { row: 6, col: 6 },
      { row: 9, col: 3 },
      { row: 9, col: 9 },
    ];
  }
  const coords = [3, 9, 15];
  const out: GoCoord[] = [];
  for (const r of coords) {
    for (const c of coords) {
      out.push({ row: r, col: c });
    }
  }
  return out;
}

export function createInitialGoState(boardSize: GoBoardSize = 9, komi = 6.5): GoGameState {
  return {
    boardSize,
    board: createEmptyGoBoard(boardSize),
    sideToMove: 'black',
    komi,
    capturesByBlack: 0,
    capturesByWhite: 0,
    consecutivePasses: 0,
    previousPositionKey: null,
    lastMove: null,
    moveHistory: [],
    result: { status: 'ongoing', reason: null, winner: null },
  };
}

export function getGroupAndLiberties(
  board: GoBoard,
  startRow: number,
  startCol: number
): { group: GoCoord[]; liberties: GoCoord[] } {
  const size = board.length;
  const color = board[startRow]?.[startCol];
  if (!color) return { group: [], liberties: [] };

  const visited = new Uint8Array(size * size);
  const libSeen = new Uint8Array(size * size);
  const group: GoCoord[] = [];
  const liberties: GoCoord[] = [];
  const stack: GoCoord[] = [{ row: startRow, col: startCol }];
  visited[startRow * size + startCol] = 1;

  while (stack.length > 0) {
    const cur = stack.pop()!;
    group.push(cur);

    for (const [dr, dc] of DIRS) {
      const nr = cur.row + dr;
      const nc = cur.col + dc;
      if (!isInsideGoBoard(size, nr, nc)) continue;
      const idx = nr * size + nc;
      const cell = board[nr][nc];
      if (cell === null) {
        if (!libSeen[idx]) {
          libSeen[idx] = 1;
          liberties.push({ row: nr, col: nc });
        }
      } else if (cell === color && !visited[idx]) {
        visited[idx] = 1;
        stack.push({ row: nr, col: nc });
      }
    }
  }

  return { group, liberties };
}

function simulatePlacement(
  board: GoBoard,
  row: number,
  col: number,
  side: GoSide
): { nextBoard: GoBoard; captures: GoCoord[]; selfLiberties: number } {
  const size = board.length;
  const nextBoard = cloneGoBoard(board);
  nextBoard[row][col] = side;
  const opponent = getOppositeGoSide(side);
  const captures: GoCoord[] = [];
  const capturedSeen = new Uint8Array(size * size);

  for (const [dr, dc] of DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (!isInsideGoBoard(size, nr, nc)) continue;
    if (nextBoard[nr][nc] !== opponent) continue;
    if (capturedSeen[nr * size + nc]) continue;
    const { group, liberties } = getGroupAndLiberties(nextBoard, nr, nc);
    if (liberties.length === 0) {
      for (const stone of group) {
        nextBoard[stone.row][stone.col] = null;
        capturedSeen[stone.row * size + stone.col] = 1;
        captures.push(stone);
      }
    }
  }

  const { liberties: selfLibs } = getGroupAndLiberties(nextBoard, row, col);
  return { nextBoard, captures, selfLiberties: selfLibs.length };
}

export function isLegalGoMove(
  state: GoGameState,
  row: number,
  col: number
): { legal: true; captures: GoCoord[]; nextBoard: GoBoard } | { legal: false; reason: 'finished' | 'bounds' | 'occupied' | 'suicide' | 'ko' } {
  if (state.result.status !== 'ongoing') {
    return { legal: false, reason: 'finished' };
  }
  if (!isInsideGoBoard(state.boardSize, row, col)) {
    return { legal: false, reason: 'bounds' };
  }
  if (state.board[row][col] !== null) {
    return { legal: false, reason: 'occupied' };
  }
  const { nextBoard, captures, selfLiberties } = simulatePlacement(
    state.board,
    row,
    col,
    state.sideToMove
  );
  if (captures.length === 0 && selfLiberties === 0) {
    return { legal: false, reason: 'suicide' };
  }
  const nextKey = getGoPositionKey(nextBoard);
  if (state.previousPositionKey !== null && nextKey === state.previousPositionKey) {
    return { legal: false, reason: 'ko' };
  }
  return { legal: true, captures, nextBoard };
}

export function executeGoMove(
  state: GoGameState,
  row: number,
  col: number
): { nextState: GoGameState; move: GoMove } | null {
  const check = isLegalGoMove(state, row, col);
  if (!check.legal) return null;

  const side = state.sideToMove;
  const move: GoMove = {
    side,
    coord: { row, col },
    captures: check.captures,
    notation: formatGoCoord(row, col, state.boardSize),
    moveNumber: state.moveHistory.length + 1,
  };

  const nextState: GoGameState = {
    boardSize: state.boardSize,
    board: check.nextBoard,
    sideToMove: getOppositeGoSide(side),
    komi: state.komi,
    capturesByBlack: state.capturesByBlack + (side === 'black' ? check.captures.length : 0),
    capturesByWhite: state.capturesByWhite + (side === 'white' ? check.captures.length : 0),
    consecutivePasses: 0,
    previousPositionKey: getGoPositionKey(state.board),
    lastMove: move,
    moveHistory: [...state.moveHistory, move],
    result: { status: 'ongoing', reason: null, winner: null },
  };

  return { nextState, move };
}

export function scoreGoBoard(
  board: GoBoard,
  komi = 6.5,
  capturesByBlack = 0,
  capturesByWhite = 0
): GoScoreSummary {
  const size = board.length;
  let blackStones = 0;
  let whiteStones = 0;
  let blackTerritory = 0;
  let whiteTerritory = 0;
  const territoryMap: (GoSide | null)[][] = Array.from({ length: size }, () =>
    Array<GoSide | null>(size).fill(null)
  );
  const visited = new Uint8Array(size * size);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const cell = board[r][c];
      if (cell === 'black') {
        blackStones += 1;
        continue;
      }
      if (cell === 'white') {
        whiteStones += 1;
        continue;
      }
      if (visited[r * size + c]) continue;

      const region: GoCoord[] = [];
      const stack: GoCoord[] = [{ row: r, col: c }];
      visited[r * size + c] = 1;
      let touchesBlack = false;
      let touchesWhite = false;

      while (stack.length > 0) {
        const cur = stack.pop()!;
        region.push(cur);
        for (const [dr, dc] of DIRS) {
          const nr = cur.row + dr;
          const nc = cur.col + dc;
          if (!isInsideGoBoard(size, nr, nc)) continue;
          const nCell = board[nr][nc];
          if (nCell === 'black') {
            touchesBlack = true;
          } else if (nCell === 'white') {
            touchesWhite = true;
          } else if (!visited[nr * size + nc]) {
            visited[nr * size + nc] = 1;
            stack.push({ row: nr, col: nc });
          }
        }
      }

      if (touchesBlack && !touchesWhite) {
        blackTerritory += region.length;
        for (const pt of region) territoryMap[pt.row][pt.col] = 'black';
      } else if (touchesWhite && !touchesBlack) {
        whiteTerritory += region.length;
        for (const pt of region) territoryMap[pt.row][pt.col] = 'white';
      }
    }
  }

  // Chinese area scoring: stones on board + surrounded territory (+ komi for White)
  const blackTotal = blackStones + blackTerritory;
  const whiteTotal = whiteStones + whiteTerritory + komi;
  const margin = Number(Math.abs(blackTotal - whiteTotal).toFixed(1));
  const winner: GoSide | null =
    blackTotal > whiteTotal ? 'black' : whiteTotal > blackTotal ? 'white' : null;

  return {
    blackStones,
    whiteStones,
    blackTerritory,
    whiteTerritory,
    blackCaptures: capturesByBlack,
    whiteCaptures: capturesByWhite,
    komi,
    blackTotal,
    whiteTotal,
    margin,
    winner,
    territoryMap,
  };
}

export function executeGoPass(state: GoGameState): { nextState: GoGameState; move: GoMove } {
  const side = state.sideToMove;
  const nextPasses = state.consecutivePasses + 1;
  const move: GoMove = {
    side,
    coord: null,
    captures: [],
    notation: 'Bỏ lượt',
    moveNumber: state.moveHistory.length + 1,
  };

  let result: GoGameResult = { status: 'ongoing', reason: null, winner: null };
  if (nextPasses >= 2) {
    const score = scoreGoBoard(
      state.board,
      state.komi,
      state.capturesByBlack,
      state.capturesByWhite
    );
    result = {
      status: score.winner === 'black' ? 'black_win' : score.winner === 'white' ? 'white_win' : 'draw',
      reason: 'score',
      winner: score.winner,
      score,
    };
  }

  const nextState: GoGameState = {
    boardSize: state.boardSize,
    board: cloneGoBoard(state.board),
    sideToMove: getOppositeGoSide(side),
    komi: state.komi,
    capturesByBlack: state.capturesByBlack,
    capturesByWhite: state.capturesByWhite,
    consecutivePasses: nextPasses,
    previousPositionKey: null,
    lastMove: move,
    moveHistory: [...state.moveHistory, move],
    result,
  };

  return { nextState, move };
}

function isSimpleOwnEye(board: GoBoard, row: number, col: number, side: GoSide): boolean {
  const size = board.length;
  let friendlyOrtho = 0;
  let totalOrtho = 0;
  for (const [dr, dc] of DIRS) {
    const nr = row + dr;
    const nc = col + dc;
    if (!isInsideGoBoard(size, nr, nc)) continue;
    totalOrtho += 1;
    if (board[nr][nc] === side) friendlyOrtho += 1;
  }
  if (friendlyOrtho < totalOrtho) return false;

  // Check diagonals to distinguish true eye from false eye
  const opponent = getOppositeGoSide(side);
  let diagEnemy = 0;
  let diagTotal = 0;
  for (const [dr, dc] of [
    [-1, -1],
    [-1, 1],
    [1, -1],
    [1, 1],
  ]) {
    const nr = row + dr;
    const nc = col + dc;
    if (!isInsideGoBoard(size, nr, nc)) continue;
    diagTotal += 1;
    if (board[nr][nc] === opponent) diagEnemy += 1;
  }
  return diagTotal < 4 ? diagEnemy === 0 : diagEnemy <= 1;
}

/**
 * Heuristic Go AI returning a legal coordinate or null (pass).
 */
export function findBestGoMove(
  state: GoGameState,
  difficulty: GoDifficulty = 3,
  rng: () => number = Math.random
): GoCoord | null {
  if (state.result.status !== 'ongoing') return null;
  const size = state.boardSize;
  const side = state.sideToMove;
  const opponent = getOppositeGoSide(side);
  const hoshi = getHoshiPoints(size);
  const hoshiSet = new Set(hoshi.map((p) => `${p.row},${p.col}`));
  const moveCount = state.moveHistory.length;

  // If opponent just passed in late game, evaluate whether passing secures the win
  const maxSuggestedMoves = size === 9 ? 54 : size === 13 ? 110 : 210;
  if (state.consecutivePasses >= 1 && moveCount >= Math.floor(maxSuggestedMoves * 0.45)) {
    const score = scoreGoBoard(
      state.board,
      state.komi,
      state.capturesByBlack,
      state.capturesByWhite
    );
    if (score.winner === side) return null;
  }

  const candidates: Array<{ coord: GoCoord; score: number }> = [];

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const check = isLegalGoMove(state, r, c);
      if (!check.legal) continue;

      if (check.captures.length === 0 && isSimpleOwnEye(state.board, r, c, side)) {
        continue; // Never fill own true eye
      }

      const { liberties: selfLibs } = getGroupAndLiberties(check.nextBoard, r, c);
      let s = 0;

      // Huge reward for capturing opponent stones
      s += check.captures.length * 140;

      // Evaluate neighbors: saving own groups in atari, putting opponent in atari
      let friendlyAdj = 0;
      let enemyAdj = 0;
      for (const [dr, dc] of DIRS) {
        const nr = r + dr;
        const nc = c + dc;
        if (!isInsideGoBoard(size, nr, nc)) continue;
        const cell = state.board[nr][nc];
        if (cell === side) {
          friendlyAdj += 1;
          const prevLibs = getGroupAndLiberties(state.board, nr, nc);
          if (prevLibs.liberties.length === 1 && selfLibs.length >= 2) {
            s += prevLibs.group.length * 75;
          } else if (prevLibs.liberties.length === 2 && selfLibs.length >= 3) {
            s += 10;
          }
        } else if (cell === opponent) {
          enemyAdj += 1;
          const nextEnemy = getGroupAndLiberties(check.nextBoard, nr, nc);
          if (nextEnemy.liberties.length === 1) {
            s += nextEnemy.group.length * 52; // Atari!
          } else if (nextEnemy.liberties.length === 2) {
            s += 14;
          }
        }
      }

      // Strongly avoid self-atari unless capturing >= 2
      if (selfLibs.length === 1 && check.captures.length === 0) {
        s -= 95;
      }

      // Opening star points & center influence
      if (moveCount < size * 1.4 && hoshiSet.has(`${r},${c}`)) {
        s += 28;
      }
      const distEdge = Math.min(r, c, size - 1 - r, size - 1 - c);
      if (moveCount < size * 2) {
        if (distEdge === 0) s -= 24;
        else if (distEdge === 2 || distEdge === 3) s += 14;
        else if (distEdge === 1) s += 2;
      } else {
        s += Math.min(3, distEdge) * 2;
      }

      // Slight proximity preference to last move for natural local fighting
      if (state.lastMove?.coord) {
        const dist =
          Math.abs(r - state.lastMove.coord.row) + Math.abs(c - state.lastMove.coord.col);
        if (dist <= 2) s += 18;
        else if (dist <= 4) s += 8;
      }

      // Mild connection preference
      if (friendlyAdj >= 1 && enemyAdj >= 1) s += 12;
      if (friendlyAdj >= 3 && enemyAdj === 0) s -= 10; // Avoid clumping

      const noiseRange = Math.max(2, (6 - difficulty) * 14);
      s += (rng() - 0.5) * noiseRange;

      candidates.push({ coord: { row: r, col: c }, score: s });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);

  if (candidates[0].score < -20 && moveCount >= size * 2) {
    return null; // Pass when no positive moves remain
  }

  if (difficulty === 1 && candidates.length >= 4) {
    return candidates[Math.floor(rng() * Math.min(5, candidates.length))].coord;
  }
  if (difficulty === 2 && candidates.length >= 2) {
    return candidates[Math.floor(rng() * Math.min(3, candidates.length))].coord;
  }
  return candidates[0].coord;
}
