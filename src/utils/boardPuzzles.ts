import type { ChessBoard, ChessPosition } from './chessEngine.ts';
import type { XiangqiBoard } from './xiangqiEngine.ts';

export interface ChessPuzzleDef {
  id: string;
  title: string;
  hint: string;
  sideToMove: 'white' | 'black';
  position: ChessPosition;
  solutionFrom: { row: number; col: number };
  solutionTo: { row: number; col: number };
}

export interface XiangqiPuzzleDef {
  id: string;
  title: string;
  hint: string;
  sideToMove: 'red' | 'black';
  board: XiangqiBoard;
  solutionFrom: { row: number; col: number };
  solutionTo: { row: number; col: number };
}

function emptyChessBoard(): ChessBoard {
  return Array.from({ length: 8 }, () => Array(8).fill(null));
}

function makeChessPos(
  placements: Array<{ r: number; c: number; side: 'white' | 'black'; type: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P' }>,
  sideToMove: 'white' | 'black' = 'white'
): ChessPosition {
  const board = emptyChessBoard();
  placements.forEach((p, idx) => {
    board[p.r][p.c] = { id: `pz-${p.side}-${p.type}-${idx}`, side: p.side, type: p.type };
  });
  return {
    board,
    sideToMove,
    castling: {
      whiteKingside: false,
      whiteQueenside: false,
      blackKingside: false,
      blackQueenside: false,
    },
    enPassantTarget: null,
    halfmoveClock: 0,
    fullmoveNumber: 1,
  };
}

export const CHESS_PUZZLES: readonly ChessPuzzleDef[] = [
  {
    id: 'chess-pz-1',
    title: 'Chiếu bí hàng ngang cuối (Back-Rank)',
    hint: 'Xe Trắng leo lên hàng 8 khóa chặt Vua Đen sau 3 quân Tốt.',
    sideToMove: 'white',
    position: makeChessPos([
      { r: 0, c: 6, side: 'black', type: 'K' },
      { r: 1, c: 5, side: 'black', type: 'P' },
      { r: 1, c: 6, side: 'black', type: 'P' },
      { r: 1, c: 7, side: 'black', type: 'P' },
      { r: 7, c: 0, side: 'white', type: 'R' },
      { r: 7, c: 6, side: 'white', type: 'K' },
    ]),
    solutionFrom: { row: 7, col: 0 },
    solutionTo: { row: 0, col: 0 },
  },
  {
    id: 'chess-pz-2',
    title: 'Hậu khóa sát cánh (Queen Kiss)',
    hint: 'Hậu Trắng tiến sát mặt Vua Đen, được Tốt g6/Vua g5 bảo vệ.',
    sideToMove: 'white',
    position: makeChessPos([
      { r: 0, c: 7, side: 'black', type: 'K' },
      { r: 2, c: 6, side: 'white', type: 'K' },
      { r: 2, c: 5, side: 'white', type: 'Q' },
    ]),
    solutionFrom: { row: 2, col: 5 },
    solutionTo: { row: 1, col: 6 },
  },
  {
    id: 'chess-pz-3',
    title: 'Sát cuộc Ả Rập (Xe + Mã)',
    hint: 'Mã f6 khóa góc thoát h7/h8, Xe Trắng giáng đòn xuống h7.',
    sideToMove: 'white',
    position: makeChessPos([
      { r: 0, c: 7, side: 'black', type: 'K' },
      { r: 2, c: 5, side: 'white', type: 'N' },
      { r: 6, c: 7, side: 'white', type: 'R' },
      { r: 7, c: 4, side: 'white', type: 'K' },
    ]),
    solutionFrom: { row: 6, col: 7 },
    solutionTo: { row: 1, col: 7 },
  },
  {
    id: 'chess-pz-4',
    title: 'Đòn thắt cổ kinh điển (Smothered Mate)',
    hint: 'Vua Đen bị Xe và Tốt chính mình vây kín — Mã Trắng nhảy vào f7.',
    sideToMove: 'white',
    position: makeChessPos([
      { r: 0, c: 7, side: 'black', type: 'K' },
      { r: 0, c: 6, side: 'black', type: 'R' },
      { r: 1, c: 6, side: 'black', type: 'P' },
      { r: 1, c: 7, side: 'black', type: 'P' },
      { r: 3, c: 6, side: 'white', type: 'N' },
      { r: 7, c: 4, side: 'white', type: 'K' },
    ]),
    solutionFrom: { row: 3, col: 6 },
    solutionTo: { row: 1, col: 5 },
  },
  {
    id: 'chess-pz-5',
    title: 'Song Xe thang máy (Ladder Mate)',
    hint: 'Xe Trắng ở b6 trượt lên b8 để khóa nốt hàng cuối cùng.',
    sideToMove: 'white',
    position: makeChessPos([
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 1, c: 0, side: 'white', type: 'R' },
      { r: 2, c: 1, side: 'white', type: 'R' },
      { r: 7, c: 4, side: 'white', type: 'K' },
    ]),
    solutionFrom: { row: 2, col: 1 },
    solutionTo: { row: 0, col: 1 },
  },
];

function emptyXiangqiBoard(): XiangqiBoard {
  return Array.from({ length: 10 }, () => Array(9).fill(null));
}

function makeXiangqiBoard(
  placements: Array<{
    r: number;
    c: number;
    side: 'red' | 'black';
    type: 'K' | 'A' | 'E' | 'R' | 'H' | 'C' | 'P';
  }>
): XiangqiBoard {
  const board = emptyXiangqiBoard();
  placements.forEach((p, idx) => {
    board[p.r][p.c] = { id: `xpz-${p.side}-${p.type}-${idx}`, side: p.side, type: p.type };
  });
  return board;
}

export const XIANGQI_PUZZLES: readonly XiangqiPuzzleDef[] = [
  {
    id: 'xq-pz-1',
    title: 'Bạch Mã Chiếu Bí',
    hint: 'Đưa Xe Đỏ lên hàng đáy chiếm trung lộ kết hợp Tướng đối diện.',
    sideToMove: 'red',
    board: makeXiangqiBoard([
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 1, c: 4, side: 'red', type: 'P' },
      { r: 3, c: 4, side: 'red', type: 'R' },
      { r: 9, c: 5, side: 'red', type: 'K' },
    ]),
    solutionFrom: { row: 3, col: 4 },
    solutionTo: { row: 1, col: 4 },
  },
  {
    id: 'xq-pz-2',
    title: 'Thiết Môn Thuyên',
    hint: 'Pháo Đỏ giữ cột 4, Xe Đỏ lao thẳng vào đáy chiếu bí.',
    sideToMove: 'red',
    board: makeXiangqiBoard([
      { r: 0, c: 3, side: 'black', type: 'K' },
      { r: 1, c: 4, side: 'black', type: 'A' },
      { r: 6, c: 4, side: 'red', type: 'C' },
      { r: 2, c: 0, side: 'red', type: 'R' },
      { r: 9, c: 4, side: 'red', type: 'K' },
    ]),
    solutionFrom: { row: 2, col: 0 },
    solutionTo: { row: 0, col: 0 },
  },
  {
    id: 'xq-pz-3',
    title: 'Song Xa Tề Hạ',
    hint: 'Đẩy Xe Đỏ lên hàng 0 chiếu ngang khi Xe kia khóa hàng 1.',
    sideToMove: 'red',
    board: makeXiangqiBoard([
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 1, c: 0, side: 'red', type: 'R' },
      { r: 2, c: 8, side: 'red', type: 'R' },
      { r: 9, c: 5, side: 'red', type: 'K' },
    ]),
    solutionFrom: { row: 2, col: 8 },
    solutionTo: { row: 0, col: 8 },
  },
  {
    id: 'xq-pz-4',
    title: 'Độc Tốt Diệt Vương',
    hint: 'Tiến Tốt Đỏ sát cung kết hợp Pháo trung lộ yểm trợ.',
    sideToMove: 'red',
    board: makeXiangqiBoard([
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 0, c: 3, side: 'black', type: 'A' },
      { r: 0, c: 5, side: 'black', type: 'A' },
      { r: 2, c: 4, side: 'red', type: 'P' },
      { r: 4, c: 4, side: 'red', type: 'C' },
      { r: 9, c: 5, side: 'red', type: 'K' },
    ]),
    solutionFrom: { row: 2, col: 4 },
    solutionTo: { row: 1, col: 4 },
  },
  {
    id: 'xq-pz-5',
    title: 'Pháo Trùng Sát (Trùng Pháo)',
    hint: 'Dùng Pháo sau làm ngòi bắn thẳng vào Tướng Đen ở trung lộ.',
    sideToMove: 'red',
    board: makeXiangqiBoard([
      { r: 0, c: 4, side: 'black', type: 'K' },
      { r: 1, c: 3, side: 'black', type: 'A' },
      { r: 1, c: 5, side: 'black', type: 'A' },
      { r: 3, c: 4, side: 'red', type: 'C' },
      { r: 5, c: 2, side: 'red', type: 'C' },
      { r: 9, c: 3, side: 'red', type: 'K' },
    ]),
    solutionFrom: { row: 5, col: 2 },
    solutionTo: { row: 5, col: 4 },
  },
];
