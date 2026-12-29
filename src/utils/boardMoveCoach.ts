import {
  type BoardCoord,
  type ChessPieceType,
  type ChessPosition,
  type ChessPromotionType,
  coordToAlgebraic,
  evaluateChessRootMoves,
  executeMove as executeChessMove,
  isSquareAttackedBy as isChessSquareAttackedBy,
} from './chessEngine.ts';
import {
  evaluateGoBoardPosition,
  evaluateGoRootCandidates,
  formatGoCoord,
  getGroupAndLiberties,
  getOppositeGoSide,
  type GoCoord,
  type GoGameState,
  isLegalGoMove,
} from './goEngine.ts';
import {
  evaluateXiangqiRootMoves,
  executeMove as executeXiangqiMove,
  getOppositeSide as getOppositeXiangqiSide,
  isSquareAttackedBy as isXiangqiSquareAttackedBy,
  type XiangqiBoard,
  type XiangqiPieceType,
  type XiangqiSide,
} from './xiangqiEngine.ts';

export type BoardCoachGame = 'chess' | 'xiangqi' | 'go';

export type MoveQualityGrade =
  | 'brilliant'
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface MoveCoachReview {
  id: string;
  game: BoardCoachGame;
  plyNumber: number;
  side: string;
  sideLabel: string;
  playedNotation: string;
  grade: MoveQualityGrade;
  /** Evaluation in centipawns from the FIRST player's perspective (Trắng / Đỏ / Đen Cờ Vây). */
  evalAfterFirstCp: number;
  evalDeltaCp: number;
  cpLoss: number;
  moveAccuracy: number;
  summary: string;
  conceptTip: string;
  /** Spoiler-hidden optimal direction (only populated when cpLoss warrants learning). */
  betterMoveNotation?: string;
  betterMoveReason?: string;
}

export interface CoachGameSummary {
  totalMoves: number;
  accuracyPct: number;
  counts: Record<MoveQualityGrade, number>;
  latestEvalCp: number;
}

export interface MoveGradeMeta {
  symbol: string;
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  dotColor: string;
}

export const MOVE_GRADE_META: Record<MoveQualityGrade, MoveGradeMeta> = {
  brilliant: {
    symbol: '!!',
    label: 'Tuyệt Đỉnh',
    bgClass: 'bg-cyan-500/18',
    textClass: 'text-cyan-700 dark:text-cyan-300',
    borderClass: 'border-cyan-500/45',
    dotColor: '#06B6D4',
  },
  best: {
    symbol: '!',
    label: 'Rất Hay',
    bgClass: 'bg-emerald-500/18',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/45',
    dotColor: '#10B981',
  },
  good: {
    symbol: '✓',
    label: 'Tốt',
    bgClass: 'bg-green-500/12',
    textClass: 'text-green-700 dark:text-green-300',
    borderClass: 'border-green-500/35',
    dotColor: '#22C55E',
  },
  inaccuracy: {
    symbol: '?!',
    label: 'Chưa Tối Ưu',
    bgClass: 'bg-amber-500/18',
    textClass: 'text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-500/45',
    dotColor: '#F59E0B',
  },
  mistake: {
    symbol: '?',
    label: 'Sai Lầm',
    bgClass: 'bg-orange-500/18',
    textClass: 'text-orange-700 dark:text-orange-300',
    borderClass: 'border-orange-500/45',
    dotColor: '#F97316',
  },
  blunder: {
    symbol: '??',
    label: 'Nước Mất Cờ',
    bgClass: 'bg-rose-500/18',
    textClass: 'text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-500/45',
    dotColor: '#EF4444',
  },
};

export function computeWinProbabilityPct(cp: number): number {
  const clamped = Math.max(-2000, Math.min(2000, cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

/**
 * CAPS-inspired move accuracy (0..100) from win-probability drop.
 */
export function computeMoveAccuracyPct(bestEvalCp: number, playedEvalCp: number): number {
  const bestWin = computeWinProbabilityPct(bestEvalCp);
  const playedWin = computeWinProbabilityPct(playedEvalCp);
  const winDrop = Math.max(0, bestWin - playedWin);
  const raw = 103.1668 * Math.exp(-0.04354 * winDrop) - 3.1669;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

export function classifyMoveQuality(params: {
  cpLoss: number;
  isTopMove: boolean;
  secondBestGapCp: number | null;
  isBrilliantPattern?: boolean;
}): MoveQualityGrade {
  const { cpLoss, isTopMove, secondBestGapCp, isBrilliantPattern } = params;
  if (isBrilliantPattern && cpLoss <= 15) return 'brilliant';
  if (isTopMove && secondBestGapCp !== null && secondBestGapCp >= 160 && cpLoss === 0) {
    return 'brilliant';
  }
  if (cpLoss <= 15) return 'best';
  if (cpLoss <= 55) return 'good';
  if (cpLoss <= 125) return 'inaccuracy';
  if (cpLoss <= 260) return 'mistake';
  return 'blunder';
}

export function summarizeCoachReviews(reviews: MoveCoachReview[]): CoachGameSummary {
  const counts: Record<MoveQualityGrade, number> = {
    brilliant: 0,
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0,
  };
  if (reviews.length === 0) {
    return { totalMoves: 0, accuracyPct: 0, counts, latestEvalCp: 0 };
  }
  let accSum = 0;
  for (const r of reviews) {
    counts[r.grade] += 1;
    accSum += r.moveAccuracy;
  }
  return {
    totalMoves: reviews.length,
    accuracyPct: Math.round(accSum / reviews.length),
    counts,
    latestEvalCp: reviews[reviews.length - 1].evalAfterFirstCp,
  };
}

const CHESS_PIECE_NAMES_VI: Record<ChessPieceType, string> = {
  K: 'Vua',
  Q: 'Hậu',
  R: 'Xe',
  B: 'Tượng',
  N: 'Mã',
  P: 'Tốt',
};

const XIANGQI_PIECE_NAMES_VI: Record<XiangqiPieceType, string> = {
  K: 'Tướng',
  A: 'Sĩ',
  E: 'Tượng',
  H: 'Mã',
  R: 'Xe',
  C: 'Pháo',
  P: 'Tốt',
};

function sameCoord(a: BoardCoord, b: BoardCoord): boolean {
  return a.row === b.row && a.col === b.col;
}

export function analyzeChessMove(
  beforePos: ChessPosition,
  playedFrom: BoardCoord,
  playedTo: BoardCoord,
  promotion: ChessPromotionType | undefined,
  plyNumber: number
): MoveCoachReview | null {
  const exec = executeChessMove(beforePos, playedFrom, playedTo, promotion);
  if (!exec) return null;

  const side = beforePos.sideToMove;
  const sideLabel = side === 'white' ? 'Trắng' : 'Đen';
  const movedPiece = exec.move.piece;
  const playedNotation = exec.move.notation || `${coordToAlgebraic(playedFrom)}-${coordToAlgebraic(playedTo)}`;

  const root = evaluateChessRootMoves(beforePos, 2, 150);
  if (root.scoredMoves.length === 0) return null;

  const matched = root.scoredMoves.find(
    (m) =>
      sameCoord(m.from, playedFrom) &&
      sameCoord(m.to, playedTo) &&
      (m.promotion ?? undefined) === (promotion ?? undefined)
  );
  const playedScoreCp = matched?.scoreCp ?? root.bestScoreCp - 150;
  const cpLoss = Math.max(0, root.bestScoreCp - playedScoreCp);
  const isTopMove = matched ? matched === root.scoredMoves[0] : false;
  const secondBestGapCp =
    root.secondBestScoreCp !== null ? root.bestScoreCp - root.secondBestScoreCp : null;

  const destAttackedByEnemy = isChessSquareAttackedBy(
    exec.nextPosition.board,
    playedTo.row,
    playedTo.col,
    exec.nextPosition.sideToMove
  );
  const destDefendedByAlly = isChessSquareAttackedBy(
    exec.nextPosition.board,
    playedTo.row,
    playedTo.col,
    side
  );
  const hungMajorPiece =
    destAttackedByEnemy &&
    !destDefendedByAlly &&
    (movedPiece.type === 'Q' || movedPiece.type === 'R' || movedPiece.type === 'B' || movedPiece.type === 'N') &&
    cpLoss >= 180;

  const isBrilliantPattern =
    isTopMove &&
    Boolean(exec.move.isCheck || exec.move.captured || exec.move.isCastle) &&
    secondBestGapCp !== null &&
    secondBestGapCp >= 110;

  const grade = classifyMoveQuality({
    cpLoss,
    isTopMove,
    secondBestGapCp,
    isBrilliantPattern,
  });

  const evalAfterFirstCp = side === 'white' ? playedScoreCp : -playedScoreCp;
  const evalDeltaCp = playedScoreCp - root.bestScoreCp;
  const moveAccuracy = computeMoveAccuracyPct(root.bestScoreCp, playedScoreCp);

  let summary = '';
  let conceptTip = '';

  if (grade === 'brilliant') {
    summary = exec.move.isCheck
      ? `Nước chiếu sắc bén với ${CHESS_PIECE_NAMES_VI[movedPiece.type]}, tạo áp lực vượt trội.`
      : `Bạn tìm ra nước đi xuất sắc giúp bứt phá lợi thế thế trận.`;
    conceptTip = 'Duy trì nhịp tấn công (tempo) và giữ các quân phối hợp chặt chẽ.';
  } else if (grade === 'best') {
    if (exec.move.isCastle) {
      summary = 'Nhập thành kịp thời, đưa Vua vào vùng an toàn và mở thông Xe.';
    } else if (exec.move.captured) {
      summary = `Bắt quân ${CHESS_PIECE_NAMES_VI[exec.move.captured.type]} chính xác, cải thiện tương quan lực lượng.`;
    } else {
      summary = `Nước phát triển ${CHESS_PIECE_NAMES_VI[movedPiece.type]} tối ưu nhất ở hình cờ này.`;
    }
    conceptTip = 'Ưu tiên kiểm soát trung tâm và phát triển quân đều trước khi tấn công sớm.';
  } else if (grade === 'good') {
    summary = `Nước đi ổn định với ${CHESS_PIECE_NAMES_VI[movedPiece.type]}, thế trận vẫn giữ được cân bằng.`;
    conceptTip = 'Thử đặt câu hỏi: sau nước này, đối thủ có đòn phản công hoặc bắt quân nào không?';
  } else if (hungMajorPiece) {
    summary = `${CHESS_PIECE_NAMES_VI[movedPiece.type]} di chuyển vào ô bị khống chế mà chưa có quân bảo vệ.`;
    conceptTip = 'Quy tắc vàng: luôn kiểm tra các ô đối phương kiểm soát trước khi đặt quân giá trị cao.';
  } else if (grade === 'blunder') {
    summary =
      root.bestScoreCp > 8000 && playedScoreCp < 8000
        ? 'Bạn vừa bỏ lỡ cơ hội chiếu hết hoặc tạo ưu thế quyết định!'
        : `Nước đi làm mất lợi thế lớn (giảm ~${(cpLoss / 100).toFixed(1)} điểm quân).`;
    conceptTip = 'Kiểm tra theo thứ tự: Chiếu → Bắt quân → Đe dọa của đối thủ trước khi chốt nước.';
  } else if (grade === 'mistake') {
    summary = `Nước ${playedNotation} hở sơ hở chiến thuật (thụt ~${(cpLoss / 100).toFixed(1)} điểm thế trận).`;
    conceptTip = 'Tập trung giữ quân liên kết chặt và bảo vệ Vua an toàn.';
  } else {
    summary = `Có hướng tích cực hơn giúp ${sideLabel} giữ áp lực tốt hơn (chênh ~${(cpLoss / 100).toFixed(1)} điểm).`;
    conceptTip = 'Cân nhắc đưa quân chưa hoạt động vào trung tâm hoặc gia cố phòng thủ.';
  }

  const showBetter = cpLoss > 45 && root.bestMove && !isTopMove;
  return {
    id: `coach-chess-${plyNumber}-${playedNotation}`,
    game: 'chess',
    plyNumber,
    side,
    sideLabel,
    playedNotation,
    grade,
    evalAfterFirstCp,
    evalDeltaCp,
    cpLoss,
    moveAccuracy,
    summary,
    conceptTip,
    ...(showBetter && root.bestMove
      ? {
          betterMoveNotation: root.bestMove.notation,
          betterMoveReason: root.bestMove.isCheck
            ? 'Tạo đòn chiếu buộc đối thủ đối phó bị động.'
            : root.bestMove.captured
            ? `Gây áp lực/thu lợi thế chất (${CHESS_PIECE_NAMES_VI[root.bestMove.captured.type]}).`
            : 'Kiểm soát thế trận chặt chẽ và bảo toàn cấu trúc quân tốt hơn.',
        }
      : {}),
  };
}

export function analyzeXiangqiMove(
  beforeBoard: XiangqiBoard,
  side: XiangqiSide,
  playedFrom: BoardCoord,
  playedTo: BoardCoord,
  plyNumber: number
): MoveCoachReview | null {
  const exec = executeXiangqiMove(beforeBoard, playedFrom, playedTo);
  if (!exec) return null;

  const sideLabel = side === 'red' ? 'Đỏ' : 'Đen';
  const movedPiece = exec.move.piece;
  const playedNotation = exec.move.notation;

  const root = evaluateXiangqiRootMoves(beforeBoard, side, 2, 170);
  if (root.scoredMoves.length === 0) return null;

  const matched = root.scoredMoves.find(
    (m) => sameCoord(m.from, playedFrom) && sameCoord(m.to, playedTo)
  );
  const playedScoreCp = matched?.scoreCp ?? root.bestScoreCp - 150;
  const cpLoss = Math.max(0, root.bestScoreCp - playedScoreCp);
  const isTopMove = matched ? matched === root.scoredMoves[0] : false;
  const secondBestGapCp =
    root.secondBestScoreCp !== null ? root.bestScoreCp - root.secondBestScoreCp : null;

  const destAttacked = isXiangqiSquareAttackedBy(
    exec.nextBoard,
    playedTo.row,
    playedTo.col,
    getOppositeXiangqiSide(side)
  );
  const destDefended = isXiangqiSquareAttackedBy(
    exec.nextBoard,
    playedTo.row,
    playedTo.col,
    side
  );
  const hungMajorPiece =
    destAttacked &&
    !destDefended &&
    (movedPiece.type === 'R' || movedPiece.type === 'C' || movedPiece.type === 'H') &&
    cpLoss >= 180;

  const isBrilliantPattern =
    isTopMove &&
    Boolean(exec.move.isCheck || exec.move.captured) &&
    secondBestGapCp !== null &&
    secondBestGapCp >= 110;

  const grade = classifyMoveQuality({
    cpLoss,
    isTopMove,
    secondBestGapCp,
    isBrilliantPattern,
  });

  const evalAfterFirstCp = side === 'red' ? playedScoreCp : -playedScoreCp;
  const evalDeltaCp = playedScoreCp - root.bestScoreCp;
  const moveAccuracy = computeMoveAccuracyPct(root.bestScoreCp, playedScoreCp);

  let summary = '';
  let conceptTip = '';

  if (grade === 'brilliant') {
    summary = exec.move.isCheck
      ? `Nước chiếu tuyệt đẹp bằng ${XIANGQI_PIECE_NAMES_VI[movedPiece.type]}, ép đối phương rơi vào thế khó.`
      : `Phối hợp sát chiêu chính xác, tạo chênh lệch rõ rệt.`;
    conceptTip = 'Trong Cờ Tướng, "tiên thủ" (nhịp công) và lộ Xe thoáng quyết định cục diện.';
  } else if (grade === 'best') {
    summary = exec.move.captured
      ? `Bắt quân ${XIANGQI_PIECE_NAMES_VI[exec.move.captured.type]} rất chuẩn xác.`
      : `Nước điều quân ${XIANGQI_PIECE_NAMES_VI[movedPiece.type]} tối ưu nhất hiện tại.`;
    conceptTip = 'Chú ý giữ cặp Sĩ–Tượng liên hoàn và xuất Xe sớm vào các lộ trọng yếu.';
  } else if (grade === 'good') {
    summary = `Nước đi chắc chắn với ${XIANGQI_PIECE_NAMES_VI[movedPiece.type]}, giữ thế trận ổn định.`;
    conceptTip = 'Kiểm tra chân Mã, mắt Tượng và ngòi Pháo để tránh bị ghim bất ngờ.';
  } else if (hungMajorPiece) {
    summary = `Quân ${XIANGQI_PIECE_NAMES_VI[movedPiece.type]} đang đứng ở vị trí bị đối phương đánh trực tiếp mà không có quân giữ!`;
    conceptTip = 'Luôn rà đường thẳng của Xe/Pháo địch trước khi đưa quân chủ lực ra tuyến trước.';
  } else if (grade === 'blunder') {
    summary =
      root.bestScoreCp > 8000 && playedScoreCp < 8000
        ? 'Bạn vừa bỏ lỡ đòn chiếu bí / sát chiêu cực mạnh!'
        : `Nước đi mất lợi thế lớn (~${(cpLoss / 100).toFixed(1)} điểm quân).`;
    conceptTip = 'Ưu tiên kiểm tra: Pháo/Xe có đường chiếu nào không, và quân chủ lực có bị hở không?';
  } else if (grade === 'mistake') {
    summary = `Nước ${playedNotation} để lộ điểm yếu (thụt ~${(cpLoss / 100).toFixed(1)} điểm).`;
    conceptTip = 'Cố gắng phối hợp Xe–Pháo–Mã cùng hướng thay vì tiến đơn độc.';
  } else {
    summary = `Nước tạm ổn nhưng chưa phát huy hết sức mạnh đội hình (chênh ~${(cpLoss / 100).toFixed(1)} điểm).`;
    conceptTip = 'Xem xét các nước tranh trung lộ hoặc mở đường cho Xe thông suốt.';
  }

  const showBetter = cpLoss > 45 && root.bestMove && !isTopMove;
  return {
    id: `coach-xq-${plyNumber}-${playedNotation}`,
    game: 'xiangqi',
    plyNumber,
    side,
    sideLabel,
    playedNotation,
    grade,
    evalAfterFirstCp,
    evalDeltaCp,
    cpLoss,
    moveAccuracy,
    summary,
    conceptTip,
    ...(showBetter && root.bestMove
      ? {
          betterMoveNotation: root.bestMove.notation,
          betterMoveReason: root.bestMove.isCheck
            ? 'Chiếu buộc đối thủ thu quân phòng thủ.'
            : root.bestMove.captured
            ? `Ăn quân ${XIANGQI_PIECE_NAMES_VI[root.bestMove.captured.type]} để chiếm ưu thế vật chất.`
            : 'Giữ nhịp chủ động và cải thiện vị trí quân chủ lực.',
        }
      : {}),
  };
}

export function analyzeGoMove(
  beforeState: GoGameState,
  playedCoord: GoCoord | null,
  plyNumber: number
): MoveCoachReview | null {
  const side = beforeState.sideToMove;
  const sideLabel = side === 'black' ? 'Đen' : 'Trắng';
  const playedNotation = playedCoord
    ? formatGoCoord(playedCoord.row, playedCoord.col, beforeState.boardSize)
    : 'Bỏ Lượt';

  const root = evaluateGoRootCandidates(beforeState);
  const scale = 12; // convert Go heuristic points roughly into centipawn-like units

  if (!playedCoord) {
    // Pass move evaluation
    const bestIsStrong = root.candidates.length > 0 && root.bestScore >= 60;
    const cpLoss = bestIsStrong ? Math.round(root.bestScore * 6) : 0;
    const grade = classifyMoveQuality({
      cpLoss,
      isTopMove: !bestIsStrong,
      secondBestGapCp: null,
    });
    const evalAfterFirstCp = Math.round(
      (side === 'black' ? root.evalBefore : -root.evalBefore) * scale
    );
    return {
      id: `coach-go-${plyNumber}-pass`,
      game: 'go',
      plyNumber,
      side,
      sideLabel,
      playedNotation,
      grade,
      evalAfterFirstCp,
      evalDeltaCp: -cpLoss,
      cpLoss,
      moveAccuracy: computeMoveAccuracyPct(0, -cpLoss),
      summary: bestIsStrong
        ? 'Bỏ lượt hơi sớm khi trên bàn vẫn còn điểm chiến thuật lớn.'
        : 'Bỏ lượt hợp lý ở giai đoạn cuối ván.',
      conceptTip: 'Chỉ bỏ lượt khi không còn nước bắt quân, cứu khí hoặc tranh biên lợi nhuận.',
      ...(bestIsStrong && root.bestCoord
        ? {
            betterMoveNotation: formatGoCoord(
              root.bestCoord.row,
              root.bestCoord.col,
              beforeState.boardSize
            ),
            betterMoveReason: 'Vẫn còn điểm nóng tạo đất hoặc đe dọa khí đối phương.',
          }
        : {}),
    };
  }

  const legalCheck = isLegalGoMove(beforeState, playedCoord.row, playedCoord.col);
  if (!legalCheck.legal) return null;

  const { liberties: selfLibs, group: selfGroup } = getGroupAndLiberties(
    legalCheck.nextBoard,
    playedCoord.row,
    playedCoord.col
  );
  const selfAtariBlunder = legalCheck.captures.length === 0 && selfLibs.length === 1;

  const matched = root.candidates.find(
    (c) => c.coord.row === playedCoord.row && c.coord.col === playedCoord.col
  );
  const bestScore = root.candidates.length > 0 ? root.bestScore : 0;
  const playedScore = matched ? matched.score : selfAtariBlunder ? -140 : Math.min(0, bestScore - 35);
  const rawLoss = Math.max(0, bestScore - playedScore);
  const cpLoss = Math.round(Math.min(600, rawLoss * 2.2) + (selfAtariBlunder ? 200 : 0));

  const isTopMove =
    !selfAtariBlunder &&
    root.bestCoord !== null &&
    root.bestCoord.row === playedCoord.row &&
    root.bestCoord.col === playedCoord.col;

  const nextBlackCaps =
    beforeState.capturesByBlack + (side === 'black' ? legalCheck.captures.length : 0);
  const nextWhiteCaps =
    beforeState.capturesByWhite + (side === 'white' ? legalCheck.captures.length : 0);
  let evalAfterFirstCp = 0;
  if (beforeState.moveHistory.length < beforeState.boardSize * 1.8) {
    // Opening: avoid flood-fill area counting claiming 100% win from a single stone
    let blackStones = 0;
    let whiteStones = 0;
    for (let r = 0; r < beforeState.boardSize; r++) {
      for (let c = 0; c < beforeState.boardSize; c++) {
        const cell = legalCheck.nextBoard[r][c];
        if (cell === 'black') blackStones += 1;
        else if (cell === 'white') whiteStones += 1;
      }
    }
    const openingDiff =
      blackStones - whiteStones + (nextBlackCaps - nextWhiteCaps) * 1.8 - beforeState.komi * 0.15;
    evalAfterFirstCp = Math.round(Math.max(-450, Math.min(450, openingDiff * 38)));
  } else {
    const evalAfterSide = evaluateGoBoardPosition(
      legalCheck.nextBoard,
      side,
      beforeState.komi,
      nextBlackCaps,
      nextWhiteCaps
    );
    evalAfterFirstCp = Math.round(
      Math.max(-1800, Math.min(1800, (side === 'black' ? evalAfterSide : -evalAfterSide) * 2.5))
    );
  }

  const isBrilliantPattern = legalCheck.captures.length >= 2 || (isTopMove && legalCheck.captures.length >= 1);
  const grade = classifyMoveQuality({
    cpLoss,
    isTopMove,
    secondBestGapCp:
      root.secondBestScore !== null ? Math.round((bestScore - root.secondBestScore) * 2.2) : null,
    isBrilliantPattern,
  });

  // Check if move puts enemy group in Atari (1 liberty)
  let enemyAtariCount = 0;
  const opp = getOppositeGoSide(side);
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of dirs) {
    const nr = playedCoord.row + dr;
    const nc = playedCoord.col + dc;
    if (nr >= 0 && nr < beforeState.boardSize && nc >= 0 && nc < beforeState.boardSize) {
      if (legalCheck.nextBoard[nr][nc] === opp) {
        const g = getGroupAndLiberties(legalCheck.nextBoard, nr, nc);
        if (g.liberties.length === 1) enemyAtariCount += g.group.length;
      }
    }
  }

  let summary = '';
  let conceptTip = '';
  if (selfAtariBlunder) {
    summary = `Cẩn thận! Nhóm ${selfGroup.length} quân vừa tự rơi vào thế Atari (chỉ còn 1 khí) mà không bắt được quân.`;
    conceptTip = 'Luôn đếm số khí sau khi đặt quân; hạn chế tự nối vào thế 1 khí bị đối thủ ăn ngay.';
  } else if (legalCheck.captures.length > 0) {
    summary = `Bắt gọn ${legalCheck.captures.length} quân địch, mở rộng khí và cộng điểm trực tiếp!`;
    conceptTip = 'Sau khi bắt quân, quan sát xem nhóm mình đã có đủ 2 mắt hoặc đường sống chưa.';
  } else if (enemyAtariCount > 0) {
    summary = `Nước đánh tạo áp lực Atari lên ${enemyAtariCount} quân đối phương.`;
    conceptTip = 'Atari đúng lúc giúp giành tiên thủ (sente) để chuyển sang khu vực đất lớn hơn.';
  } else if (grade === 'best') {
    summary = `Vị trí ${playedNotation} cân bằng tốt giữa giữ đất, nối nhóm và áp lực bàn cờ.`;
    conceptTip = 'Khai cuộc Cờ Vây ưu tiên góc → biên → trung tâm (điểm Hoshi 3-4, 4-4).';
  } else if (grade === 'good') {
    summary = `Nước đi vững tại ${playedNotation}, duy trì hình quân ổn định.`;
    conceptTip = 'Cố gắng tạo thế "2 mắt" thật và tránh đặt quân quá sát biên ở đầu ván.';
  } else if (grade === 'blunder' || grade === 'mistake') {
    summary = `Nước ${playedNotation} bỏ qua điểm chiến thuật nóng hơn trên bàn.`;
    conceptTip = 'Ưu tiên kiểm tra: 1) Quân mình có bị Atari? 2) Có bắt được quân địch? 3) Biên nào còn mở?';
  } else {
    summary = `Vị trí ${playedNotation} hơi chậm, có điểm hiệu quả hơn cho nhịp trận.`;
    conceptTip = 'Đừng đi theo máy móc sát nước đối thủ; tìm khu vực rộng nhất (big point).';
  }

  const showBetter = cpLoss > 55 && root.bestCoord && !isTopMove;
  return {
    id: `coach-go-${plyNumber}-${playedNotation}`,
    game: 'go',
    plyNumber,
    side,
    sideLabel,
    playedNotation,
    grade,
    evalAfterFirstCp,
    evalDeltaCp: -cpLoss,
    cpLoss,
    moveAccuracy: computeMoveAccuracyPct(0, -cpLoss),
    summary,
    conceptTip,
    ...(showBetter && root.bestCoord
      ? {
          betterMoveNotation: formatGoCoord(
            root.bestCoord.row,
            root.bestCoord.col,
            beforeState.boardSize
          ),
          betterMoveReason:
            root.candidates[0]?.capturesCount > 0
              ? `Ăn ngay ${root.candidates[0].capturesCount} quân địch để lấy khí và điểm.`
              : 'Điểm ưu tiên cao hơn để mở rộng lãnh thổ hoặc cứu nhóm yếu.',
        }
      : {}),
  };
}
