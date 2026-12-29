import {
  findBestChessMove,
  type ChessDifficulty,
  type ChessPosition,
  type ChessPromotionType,
} from './chessEngine.ts';
import {
  findBestGoMove,
  type GoCoord,
  type GoDifficulty,
  type GoGameState,
} from './goEngine.ts';
import {
  findBestXiangqiMove,
  type BoardCoord,
  type XiangqiBoard,
  type XiangqiDifficulty,
  type XiangqiSide,
} from './xiangqiEngine.ts';
import {
  analyzeChessMove,
  analyzeGoMove,
  analyzeXiangqiMove,
} from './boardMoveCoach.ts';

type AiWorkerRequest =
  | {
      id: number;
      kind: 'xiangqi';
      board: XiangqiBoard;
      side: XiangqiSide;
      difficulty: XiangqiDifficulty;
    }
  | {
      id: number;
      kind: 'chess';
      position: ChessPosition;
      difficulty: ChessDifficulty;
    }
  | {
      id: number;
      kind: 'go';
      state: GoGameState;
      difficulty: GoDifficulty;
    }
  | {
      id: number;
      kind: 'analyze_chess';
      beforePos: ChessPosition;
      playedFrom: BoardCoord;
      playedTo: BoardCoord;
      promotion?: ChessPromotionType;
      plyNumber: number;
    }
  | {
      id: number;
      kind: 'analyze_xiangqi';
      beforeBoard: XiangqiBoard;
      side: XiangqiSide;
      playedFrom: BoardCoord;
      playedTo: BoardCoord;
      plyNumber: number;
    }
  | {
      id: number;
      kind: 'analyze_go';
      beforeState: GoGameState;
      coord: GoCoord | null;
      plyNumber: number;
    };

self.onmessage = (event: MessageEvent<AiWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.kind === 'xiangqi') {
      const move = findBestXiangqiMove(req.board, req.side, req.difficulty);
      self.postMessage({ id: req.id, move });
    } else if (req.kind === 'chess') {
      const move = findBestChessMove(req.position, req.difficulty);
      self.postMessage({ id: req.id, move });
    } else if (req.kind === 'go') {
      const move = findBestGoMove(req.state, req.difficulty);
      self.postMessage({ id: req.id, move });
    } else if (req.kind === 'analyze_chess') {
      const review = analyzeChessMove(
        req.beforePos,
        req.playedFrom,
        req.playedTo,
        req.promotion,
        req.plyNumber
      );
      self.postMessage({ id: req.id, review });
    } else if (req.kind === 'analyze_xiangqi') {
      const review = analyzeXiangqiMove(
        req.beforeBoard,
        req.side,
        req.playedFrom,
        req.playedTo,
        req.plyNumber
      );
      self.postMessage({ id: req.id, review });
    } else if (req.kind === 'analyze_go') {
      const review = analyzeGoMove(req.beforeState, req.coord, req.plyNumber);
      self.postMessage({ id: req.id, review });
    }
  } catch {
    if (req.kind.startsWith('analyze_')) {
      self.postMessage({ id: req.id, review: null });
    } else {
      self.postMessage({ id: req.id, move: null });
    }
  }
};
