import { findBestChessMove, type ChessDifficulty, type ChessPosition } from './chessEngine.ts';
import { findBestGoMove, type GoDifficulty, type GoGameState } from './goEngine.ts';
import { findBestXiangqiMove, type XiangqiBoard, type XiangqiDifficulty, type XiangqiSide } from './xiangqiEngine.ts';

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
    }
  } catch {
    self.postMessage({ id: req.id, move: null });
  }
};
