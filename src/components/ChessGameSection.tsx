import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  ArrowUpDown,
  Bot,
  Flag,
  Globe,
  Handshake,
  Lightbulb,
  LogOut,
  MessageSquare,
  Minus,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BOARD_SIZE,
  BoardCoord,
  CHESS_LEVELS,
  ChessDifficulty,
  ChessGameMode,
  ChessGameResult,
  ChessMove,
  ChessPiece,
  ChessPosition,
  ChessPromotionType,
  ChessSide,
  createInitialPosition,
  evaluateGameResult,
  executeMove,
  findBestChessMove,
  findKingPosition,
  getChessLevelConfig,
  getLegalMovesForPiece,
  getOppositeSide,
  getPositionRepetitionKey,
  isPromotionMove,
  isSideInCheck,
  PIECE_DISPLAY_INFO,
  PIECE_MATERIAL_VALUE,
} from '../utils/chessEngine.ts';
import { BoardMoveCoachPanel } from './BoardMoveCoachPanel.tsx';
import {
  analyzeChessMove,
  type MoveCoachReview,
} from '../utils/boardMoveCoach.ts';

const COACH_ENABLED_STORAGE_KEY = 'thuan_board_coach_enabled_v1';
import {
  CHESS_BOARD_THEMES,
  ChessBoardMetrics,
  ChessBoardThemeId,
  ChessDragRenderState,
  ChessParticle,
  ChessShockwave,
  ChessSlideAnim,
  renderChessBoardCanvas,
} from '../utils/chessCanvasRenderer.ts';
import { ThemeMode } from '../utils/portfolioLogic.ts';
import { formatClockMs, type OnlineBoardGameType } from '../utils/onlineBoardProtocol.ts';
import {
  markResumableAutoResume,
  readResumableOnlineMatch,
  useOnlineBoardMatch,
} from '../hooks/useOnlineBoardMatch.ts';
import { OnlineBoardLobbyOverlay, OnlineMatchSidebarPanel } from './OnlineBoardPanel.tsx';
import { BoardPuzzleModal } from './BoardPuzzleModal.tsx';
import { CHESS_PUZZLES } from '../utils/boardPuzzles.ts';
import { loadGameHubProfile, recordBoardMatchResult } from '../utils/gameHubProfile.ts';
import type { BoardPixelFxCanvasEngine } from '../utils/boardPixelFxEngine.ts';
import { BoardElapsedClock } from './BoardElapsedClock.tsx';
import {
  BoardFxEventKind,
  PIXEL_FX_PACK_LABELS,
  PixelFxPackPreset,
  pickBoardPixelFx,
} from '../utils/pixelFxPresets.ts';

type BoardFxMode = PixelFxPackPreset | 'off';
const BOARD_FX_MODES: readonly BoardFxMode[] = ['all', 'elemental', 'combat', 'arcane_holy', 'scifi_void', 'off'];

type GameState = 'title' | 'playing' | 'paused' | 'gameover';

interface ChessGameSectionProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  initialOnlineRoomCode?: string | null;
  onSwitchGameWithRoom?: (targetGame: OnlineBoardGameType, roomCode: string) => void;
}

interface SnapshotHistoryItem {
  position: ChessPosition;
  move: ChessMove | null;
  positionKey: string;
}

const OFFLINE_CHESS_TIME_CONTROLS = [
  { id: 'unlimited', label: 'Không giới hạn', baseMs: 0, incMs: 0 },
  { id: '3+2', label: '3+2', baseMs: 180_000, incMs: 2_000 },
  { id: '5+3', label: '5+3', baseMs: 300_000, incMs: 3_000 },
  { id: '10+0', label: '10+0', baseMs: 600_000, incMs: 0 },
] as const;
type OfflineChessTimeControlId = (typeof OFFLINE_CHESS_TIME_CONTROLS)[number]['id'];

const PARTICLE_POOL_SIZE = 32;

const PROMOTION_OPTIONS: readonly { type: ChessPromotionType; label: string; symbolWhite: string; symbolBlack: string }[] = [
  { type: 'Q', label: 'Hậu', symbolWhite: '♕', symbolBlack: '♛' },
  { type: 'R', label: 'Xe', symbolWhite: '♖', symbolBlack: '♜' },
  { type: 'B', label: 'Tượng', symbolWhite: '♗', symbolBlack: '♝' },
  { type: 'N', label: 'Mã', symbolWhite: '♘', symbolBlack: '♞' },
];

function StauntonMiniIcon({ type, side, className = 'w-5 h-5' }: { type: 'K' | 'Q' | 'R' | 'B' | 'N' | 'P'; side: ChessSide; className?: string }) {
  const isWhite = side === 'white';
  const fill = isWhite ? '#FCF8EE' : '#1E2532';
  const stroke = isWhite ? '#1E293B' : '#CBD5E1';
  return (
    <svg viewBox="0 0 36 36" className={className} aria-hidden="true">
      {type === 'P' && (
        <path
          d="M11 29h14c0-3-3-4-4-5l-1-6 2-1.5-2-1.5a4 4 0 1 0-4 0l-2 1.5 2 1.5-1 6c-1 1-4 2-4 5z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {type === 'R' && (
        <path
          d="M9 29h18l-1-3-2-1.5-.5-9.5L26 13V8h-3.2v2.8h-2.8V8h-4v2.8h-2.8V8H10v5l2.5 2-.5 9.5L10 26l-1 3z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {type === 'N' && (
        <path
          d="M9 29h18c0-3-2-4-4-5 1-6-1-12-4-15l-1.5-3-2.2 2-2-1.8-.8 3C10 11 8 15 7.5 18.5c-.3 1.8 1.5 2.5 3.5 1.8 1.5-.6 3-1.8 4-2.8.5 2.5-1 4.8-3.5 6.5C9.5 25.2 9 26.8 9 29z"
          fill={fill}
          stroke={stroke}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      )}
      {type === 'B' && (
        <>
          <circle cx="18" cy="7" r="2" fill={fill} stroke={stroke} strokeWidth="1.5" />
          <path
            d="M10 29h16c0-3-2.5-4-4-5l-1.2-2.5c2.5-3.5 2-8.5-2.8-12-4.8 3.5-5.3 8.5-2.8 12L14 24c-1.5 1-4 2-4 5z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <path d="M16 14h4M18 12v4" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}
      {type === 'Q' && (
        <>
          <path
            d="M9 29h18l-1.8-4.5L28 13l-5 4.5L22 10l-4 5.5L14 10l-1 7.5L8 13l2.8 11.5L9 29z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <circle cx="8" cy="11.5" r="1.4" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <circle cx="14" cy="8.5" r="1.4" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <circle cx="18" cy="7" r="1.5" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <circle cx="22" cy="8.5" r="1.4" fill={fill} stroke={stroke} strokeWidth="1.2" />
          <circle cx="28" cy="11.5" r="1.4" fill={fill} stroke={stroke} strokeWidth="1.2" />
        </>
      )}
      {type === 'K' && (
        <>
          <path d="M18 4v6.5M15 7h6" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" />
          <path
            d="M9 29h18l-1.8-5c3-5.2 1.2-10-3.2-11.2-1.8-.5-3.2.8-4 2-.8-1.2-2.2-2.5-4-2-4.4 1.2-6.2 6-3.2 11.2L9 29z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}

function playChessSound(
  type: 'move' | 'capture' | 'castle' | 'check' | 'win' | 'lose' | 'tick',
  enabled: boolean,
  audioCtxRef: { current: AudioContext | null }
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const now = ctx.currentTime;
    const playTone = (
      freq: number,
      endFreq: number,
      duration: number,
      gainVal: number,
      wave: OscillatorType = 'triangle',
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + duration);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    const jitter = 0.94 + Math.random() * 0.12;
    if (type === 'move') {
      playTone(280 * jitter, 120, 0.065, 0.15, 'triangle');
    } else if (type === 'castle') {
      playTone(260 * jitter, 115, 0.06, 0.14, 'triangle', 0);
      playTone(320 * jitter, 140, 0.065, 0.14, 'triangle', 0.07);
    } else if (type === 'capture') {
      playTone(360 * jitter, 90, 0.1, 0.23, 'triangle');
      playTone(640 * jitter, 240, 0.055, 0.1, 'sine');
    } else if (type === 'check') {
      playTone(523.25, 490, 0.2, 0.17, 'sine');
      playTone(784, 740, 0.26, 0.12, 'sine', 0.06);
    } else if (type === 'win') {
      playTone(523.25, 523.25, 0.15, 0.15, 'triangle', 0);
      playTone(659.25, 659.25, 0.15, 0.15, 'triangle', 0.11);
      playTone(783.99, 783.99, 0.25, 0.19, 'triangle', 0.22);
    } else if (type === 'lose') {
      playTone(392, 349.23, 0.18, 0.14, 'triangle', 0);
      playTone(293.66, 220, 0.28, 0.15, 'triangle', 0.15);
    } else if (type === 'tick') {
      playTone(880, 620, 0.04, 0.09, 'sine');
    }
  } catch {
    // Ignore audio blocks
  }
}

export function ChessGameSection({
  theme,
  onToggleTheme,
  initialOnlineRoomCode = null,
  onSwitchGameWithRoom,
}: ChessGameSectionProps) {
  const [gameState, setGameState] = useState<GameState>(() => {
    if (typeof window !== 'undefined') {
      const autostart = new URLSearchParams(window.location.search).get('autostart');
      if (autostart === '1' && !initialOnlineRoomCode) return 'playing';
    }
    return 'title';
  });

  const [gameMode, setGameMode] = useState<ChessGameMode>(() => {
    if (initialOnlineRoomCode) return 'online';
    if (typeof window !== 'undefined') {
      const autostart = new URLSearchParams(window.location.search).get('autostart');
      if (autostart !== '1' && readResumableOnlineMatch('chess')?.autoResumeOnReopen) {
        return 'online';
      }
    }
    return 'ai';
  });
  const [difficulty, setDifficulty] = useState<ChessDifficulty>(5);
  const [playerSide, setPlayerSide] = useState<ChessSide>('white');
  const [manualFlip, setManualFlip] = useState<boolean>(false);
  const [boardTheme, setBoardTheme] = useState<ChessBoardThemeId>('wood');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [fxMode, setFxMode] = useState<BoardFxMode>('all');

  const [position, setPosition] = useState<ChessPosition>(() => createInitialPosition());
  const [selectedSquare, setSelectedSquare] = useState<BoardCoord | null>(null);
  const [legalTargets, setLegalTargets] = useState<BoardCoord[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: BoardCoord;
    to: BoardCoord;
  } | null>(null);
  const [lastMove, setLastMove] = useState<ChessMove | null>(null);
  const [hintMove, setHintMove] = useState<ChessMove | null>(null);
  const [coachEnabled, setCoachEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(COACH_ENABLED_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [coachReviews, setCoachReviews] = useState<MoveCoachReview[]>([]);
  const [coachAnalyzing, setCoachAnalyzing] = useState(false);
  const coachWorkerRef = useRef<Worker | null>(null);
  const coachReqIdRef = useRef(0);

  const toggleCoachEnabled = useCallback(() => {
    setCoachEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COACH_ENABLED_STORAGE_KEY, String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  useEffect(() => {
    return () => {
      coachWorkerRef.current?.terminate();
      coachWorkerRef.current = null;
    };
  }, []);

  const triggerChessCoachAnalysis = useCallback(
    (
      beforePos: ChessPosition,
      from: BoardCoord,
      to: BoardCoord,
      promotion: ChessPromotionType | undefined,
      plyNumber: number
    ) => {
      if (!coachEnabled || gameMode === 'online') return;
      const side = beforePos.sideToMove;
      if (gameMode === 'ai' && side !== playerSide) return;

      const reqId = ++coachReqIdRef.current;
      setCoachAnalyzing(true);
      const applyReview = (review: MoveCoachReview | null) => {
        if (coachReqIdRef.current !== reqId) return;
        setCoachAnalyzing(false);
        if (review) {
          setCoachReviews((prev) => [...prev.filter((r) => r.plyNumber < plyNumber), review]);
        }
      };

      try {
        if (!coachWorkerRef.current) {
          coachWorkerRef.current = new Worker(
            new URL('../utils/boardAiWorker.ts', import.meta.url),
            { type: 'module' }
          );
        }
        const worker = coachWorkerRef.current;
        const onMessage = (ev: MessageEvent<{ id: number; review?: MoveCoachReview | null }>) => {
          if (ev.data.id !== reqId) return;
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
          applyReview(ev.data.review ?? null);
        };
        const onError = () => {
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
          applyReview(analyzeChessMove(beforePos, from, to, promotion, plyNumber));
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({
          id: reqId,
          kind: 'analyze_chess',
          beforePos,
          playedFrom: from,
          playedTo: to,
          promotion,
          plyNumber,
        });
      } catch {
        applyReview(analyzeChessMove(beforePos, from, to, promotion, plyNumber));
      }
    },
    [coachEnabled, gameMode, playerSide]
  );
  const [moveHistory, setMoveHistory] = useState<ChessMove[]>([]);
  const [snapshots, setSnapshots] = useState<SnapshotHistoryItem[]>(() => {
    const init = createInitialPosition();
    return [{ position: init, move: null, positionKey: getPositionRepetitionKey(init) }];
  });
  const [gameResult, setGameResult] = useState<ChessGameResult>({
    status: 'ongoing',
    reason: null,
    winner: null,
  });
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [elapsedResetEpoch, setElapsedResetEpoch] = useState(0);
  const elapsedSecondsRef = useRef(0);
  const [reviewPlyIndex, setReviewPlyIndex] = useState<number | null>(null);
  const [hintThinking, setHintThinking] = useState<boolean>(false);
  const [timeControlId, setTimeControlId] = useState<OfflineChessTimeControlId>('unlimited');
  const [offlineClocksMs, setOfflineClocksMs] = useState<{ white: number; black: number }>({
    white: 0,
    black: 0,
  });
  const [chessProfile, setChessProfile] = useState(() => loadGameHubProfile().boards.chess);
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null);
  const [showPuzzleModal, setShowPuzzleModal] = useState<boolean>(false);
  const [activePuzzleIdx, setActivePuzzleIdx] = useState<number | null>(null);
  const [solvedPuzzleIds, setSolvedPuzzleIds] = useState<string[]>([]);
  const [puzzleMessage, setPuzzleMessage] = useState<string | null>(null);
  const recordedResultRef = useRef<object | null>(null);
  const [confirmMobileResign, setConfirmMobileResign] = useState(false);

  useEffect(() => {
    if (!confirmMobileResign) return;
    const t = window.setTimeout(() => setConfirmMobileResign(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmMobileResign]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const metricsRef = useRef<ChessBoardMetrics>({
    width: 520,
    height: 520,
    pad: 20,
    cellSize: 60,
  });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const matchTokenRef = useRef<number>(1);
  const aiTimerRef = useRef<number | null>(null);
  const slideAnimRef = useRef<ChessSlideAnim | null>(null);

  const dragStateRef = useRef<
    ChessDragRenderState & { startClientX: number; startClientY: number; legalTargets: BoardCoord[] }
  >({
    active: false,
    hasMoved: false,
    isTouch: false,
    from: null,
    piece: null,
    hoverTarget: null,
    legalTargets: [],
    startClientX: 0,
    startClientY: 0,
    canvasX: 0,
    canvasY: 0,
  });

  const particlesRef = useRef<ChessParticle[]>(
    Array.from({ length: PARTICLE_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 0.4,
      size: 3,
      color: '#D97706',
    }))
  );
  const shockwavesRef = useRef<ChessShockwave[]>([]);
  const pixelFxEngineRef = useRef<BoardPixelFxCanvasEngine | null>(null);
  const getPixelFxMetaRef = useRef<((id: string) => { size?: number[] } | undefined) | null>(null);
  const aiWorkerRef = useRef<Worker | null>(null);
  const aiReqIdRef = useRef<number>(0);
  const fxModeRef = useRef<BoardFxMode>(fxMode);
  fxModeRef.current = fxMode;
  const fxSeqRef = useRef<number>(1);
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const animTimeRef = useRef<number>(0);
  const inCheckActiveRef = useRef<boolean>(false);
  const pendingMoveRef = useRef<{ from: BoardCoord; to: BoardCoord } | null>(null);
  const lastOnlineDragMoveRef = useRef<{ from: BoardCoord; to: BoardCoord } | null>(null);
  const lastTickSecRef = useRef<number>(-1);
  const pendingFxQueueRef = useRef<
    Array<{
      coord: BoardCoord;
      kind: BoardFxEventKind;
      spanMult: number;
      alpha: number;
      playbackRate: number;
    }>
  >([]);
  const scheduleAnimationLoopRef = useRef<() => void>(() => {});
  const spawnBoardPixelFxRef = useRef<
    (coord: BoardCoord, kind: BoardFxEventKind, spanMult?: number, alpha?: number, playbackRate?: number) => void
  >(() => {});

  const ensurePixelFxEngine = useCallback(() => {
    if (pixelFxEngineRef.current || fxModeRef.current === 'off') return;
    void import('../utils/boardPixelFxEngine.ts')
      .then((mod) => {
        if (!pixelFxEngineRef.current) {
          pixelFxEngineRef.current = new mod.BoardPixelFxCanvasEngine({ maxConcurrent: 10 });
        }
        getPixelFxMetaRef.current = mod.getPixelFxMeta;
        if (pendingFxQueueRef.current.length > 0 && fxModeRef.current !== 'off') {
          const queued = pendingFxQueueRef.current.splice(0);
          for (const item of queued) {
            spawnBoardPixelFxRef.current(
              item.coord,
              item.kind,
              item.spanMult,
              item.alpha,
              item.playbackRate
            );
          }
          scheduleAnimationLoopRef.current();
        }
      })
      .catch(() => {
        // Ignore transient chunk load failures for optional decorative FX
      });
  }, []);

  useEffect(() => {
    if (fxMode !== 'off') {
      ensurePixelFxEngine();
    }
  }, [ensurePixelFxEngine, fxMode]);

  const online = useOnlineBoardMatch({
    gameType: 'chess',
    enabled: gameMode === 'online',
    initialRoomCode: initialOnlineRoomCode,
  });

  const isOnlineMode = gameMode === 'online';
  const onlineSnap = isOnlineMode ? online.roomSnapshot : null;
  const onlineChess = onlineSnap?.chess ?? null;
  const onlineSeat = onlineSnap?.yourSeat ?? null;
  const isOnlinePlayer = onlineSeat === 'white' || onlineSeat === 'black';

  const activePosition =
    isOnlineMode && onlineChess
      ? onlineChess.position
      : reviewPlyIndex !== null && snapshots[reviewPlyIndex]
      ? snapshots[reviewPlyIndex].position
      : position;
  const activeMoveHistory = isOnlineMode && onlineChess ? onlineChess.moveHistory : moveHistory;
  const activeLastMove =
    isOnlineMode && onlineChess
      ? onlineChess.lastMove
      : reviewPlyIndex !== null && snapshots[reviewPlyIndex]
      ? snapshots[reviewPlyIndex].move
      : lastMove;
  const activeGameResult = isOnlineMode && onlineChess ? onlineChess.result : gameResult;

  const effectiveGameState: GameState = isOnlineMode
    ? !onlineSnap || onlineSnap.status === 'waiting'
      ? 'title'
      : onlineSnap.status === 'finished'
      ? 'gameover'
      : 'playing'
    : gameState;

  const aiSide: ChessSide = getOppositeSide(playerSide);
  const isFlipped = isOnlineMode
    ? (onlineSeat === 'black') !== manualFlip
    : gameMode === 'ai'
    ? (playerSide === 'black') !== manualFlip
    : manualFlip;
  const palette = CHESS_BOARD_THEMES[boardTheme];
  const activeLevelInfo = getChessLevelConfig(difficulty);
  const sideToMove = activePosition.sideToMove;
  const board = activePosition.board;

  const isHumanTurn =
    effectiveGameState === 'playing' &&
    activeGameResult.status === 'ongoing' &&
    pendingPromotion === null &&
    (isOnlineMode
      ? isOnlinePlayer && sideToMove === onlineSeat && !online.pendingMove
      : reviewPlyIndex === null && (gameMode === 'pvp' || (sideToMove === playerSide && !isAiThinking)));

  pendingMoveRef.current = isOnlineMode && online.pendingMove ? online.pendingMove : null;

  const inCheckSide: ChessSide | null = useMemo(() => {
    if (isSideInCheck(board, 'white')) return 'white';
    if (isSideInCheck(board, 'black')) return 'black';
    return null;
  }, [board]);

  inCheckActiveRef.current =
    inCheckSide !== null &&
    effectiveGameState === 'playing' &&
    !(typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const capturedStats = useMemo(() => {
    const whiteCaptured: ChessPiece[] = [];
    const blackCaptured: ChessPiece[] = [];
    let whiteGain = 0;
    let blackGain = 0;
    for (const m of activeMoveHistory) {
      if (m.captured) {
        if (m.piece.side === 'white') {
          whiteCaptured.push(m.captured);
          whiteGain += PIECE_MATERIAL_VALUE[m.captured.type];
        } else {
          blackCaptured.push(m.captured);
          blackGain += PIECE_MATERIAL_VALUE[m.captured.type];
        }
      }
    }
    const bottomSide: ChessSide = isFlipped ? 'black' : 'white';
    const bottomCaptured = bottomSide === 'white' ? whiteCaptured : blackCaptured;
    const topCaptured = bottomSide === 'white' ? blackCaptured : whiteCaptured;
    const rawDiff = bottomSide === 'white' ? whiteGain - blackGain : blackGain - whiteGain;
    return {
      whiteCaptured,
      blackCaptured,
      bottomCaptured,
      topCaptured,
      bottomDelta: Math.round(rawDiff / 100),
      topDelta: Math.round(-rawDiff / 100),
    };
  }, [activeMoveHistory, isFlipped]);

  // Mirror state to document.body.dataset.state while mounted
  useEffect(() => {
    document.body.dataset.state = effectiveGameState;
    return () => {
      delete document.body.dataset.state;
    };
  }, [effectiveGameState]);

  // Match timer lives inside memoized <BoardElapsedClock /> to prevent full-tree 1s re-renders

  const clearAiTimer = useCallback(() => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
  }, []);

  const boardToCanvasPoint = useCallback(
    (coord: BoardCoord): { x: number; y: number } => {
      const { pad, cellSize } = metricsRef.current;
      const dr = isFlipped ? BOARD_SIZE - 1 - coord.row : coord.row;
      const dc = isFlipped ? BOARD_SIZE - 1 - coord.col : coord.col;
      return {
        x: pad + (dc + 0.5) * cellSize,
        y: pad + (dr + 0.5) * cellSize,
      };
    },
    [isFlipped]
  );

  const screenToBoard = useCallback(
    (
      clientX: number,
      clientY: number,
      liftPx = 0
    ): { coord: BoardCoord | null; cx: number; cy: number; rectWidth: number; rectHeight: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { coord: null, cx: 0, cy: 0, rectWidth: 1, rectHeight: 1 };
      const rect = canvas.getBoundingClientRect();
      const rw = Math.max(1, rect.width);
      const rh = Math.max(1, rect.height);
      const { width, height, pad, cellSize } = metricsRef.current;
      const cx = ((clientX - rect.left) / rw) * width;
      const cy = ((clientY - liftPx - rect.top) / rh) * height;
      const dc = Math.floor((cx - pad) / cellSize);
      const dr = Math.floor((cy - pad) / cellSize);
      if (dc < 0 || dc >= BOARD_SIZE || dr < 0 || dr >= BOARD_SIZE) {
        return { coord: null, cx, cy, rectWidth: rw, rectHeight: rh };
      }
      const coord: BoardCoord = isFlipped
        ? { row: BOARD_SIZE - 1 - dr, col: BOARD_SIZE - 1 - dc }
        : { row: dr, col: dc };
      return { coord, cx, cy, rectWidth: rw, rectHeight: rh };
    },
    [isFlipped]
  );

  const spawnBurstParticles = useCallback(
    (coord: BoardCoord, color: string, count: number) => {
      const pt = boardToCanvasPoint(coord);
      const pool = particlesRef.current;
      let spawned = 0;
      for (let i = 0; i < pool.length && spawned < count; i++) {
        if (!pool[i].active) {
          const angle = (Math.PI * 2 * spawned) / count + (Math.random() - 0.5) * 0.4;
          const speed = 55 + Math.random() * 115;
          pool[i].active = true;
          pool[i].x = pt.x;
          pool[i].y = pt.y;
          pool[i].vx = Math.cos(angle) * speed;
          pool[i].vy = Math.sin(angle) * speed;
          pool[i].life = 0;
          pool[i].maxLife = 0.28 + Math.random() * 0.2;
          pool[i].size = 2.2 + Math.random() * 2.5;
          pool[i].color = color;
          spawned++;
        }
      }
    },
    [boardToCanvasPoint]
  );

  const spawnShockwave = useCallback(
    (coord: BoardCoord, color: string) => {
      const pt = boardToCanvasPoint(coord);
      shockwavesRef.current.push({
        x: pt.x,
        y: pt.y,
        life: 0,
        maxLife: 0.36,
        maxRadius: metricsRef.current.cellSize * 0.72,
        color,
      });
    },
    [boardToCanvasPoint]
  );

  const spawnBoardPixelFx = useCallback(
    (coord: BoardCoord, kind: BoardFxEventKind, spanMult = 1.65, alpha = 0.94, playbackRate = 1.38) => {
      const mode = fxModeRef.current;
      const engine = pixelFxEngineRef.current;
      if (mode === 'off') return;
      if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return;
      }
      if (!engine) {
        if (pendingFxQueueRef.current.length >= 6) pendingFxQueueRef.current.shift();
        pendingFxQueueRef.current.push({ coord, kind, spanMult, alpha, playbackRate });
        ensurePixelFxEngine();
        return;
      }
      fxSeqRef.current += 1;
      const seed = fxSeqRef.current * 17 + coord.row * 31 + coord.col * 13;
      const effectId = pickBoardPixelFx(kind, seed, mode);
      const meta = getPixelFxMetaRef.current?.(effectId);
      const [fw, fh] = meta?.size ?? [128, 128];
      const pt = boardToCanvasPoint(coord);
      const desiredSpan = metricsRef.current.cellSize * spanMult;
      const scale = Math.max(0.45, Math.min(1.9, desiredSpan / Math.max(48, Math.max(fw, fh))));
      engine.spawn(effectId, {
        x: pt.x,
        y: pt.y,
        scale,
        alpha,
        playbackRate,
        priority: kind === 'victory' || kind === 'check' ? 3 : kind.startsWith('capture') ? 2 : 1,
        autoStopAfter: kind === 'victory' || kind === 'draw' ? 1.8 : 1.05,
        seed,
      });
    },
    [boardToCanvasPoint, ensurePixelFxEngine]
  );
  spawnBoardPixelFxRef.current = spawnBoardPixelFx;

  const spawnChessMoveEffects = useCallback(
    (move: ChessMove, boardAfter: ChessPosition['board'], sideAfter: ChessSide, resultStatus: ChessGameResult) => {
      if (move.isCastle) {
        spawnBoardPixelFx(move.to, 'castle', 1.9, 0.95, 1.35);
      } else if (move.captured) {
        const capKind: BoardFxEventKind =
          move.captured.type === 'Q' || move.captured.type === 'R'
            ? 'capture_heavy'
            : move.captured.type === 'B' || move.captured.type === 'N'
            ? 'capture_medium'
            : 'capture_light';
        spawnBoardPixelFx(move.to, capKind, capKind === 'capture_heavy' ? 2.3 : 1.85, 0.98, 1.45);
      } else if (move.promotion) {
        spawnBoardPixelFx(move.to, 'promotion', 2.1, 0.98, 1.35);
      } else {
        spawnBoardPixelFx(move.to, 'move', 1.2, 0.8, 1.6);
      }

      if (move.isCheck) {
        const kingCoord = findKingPosition(boardAfter, sideAfter);
        if (kingCoord) {
          spawnBoardPixelFx(kingCoord, 'check', 2.35, 0.98, 1.3);
        }
      }

      if (resultStatus.status !== 'ongoing') {
        if (resultStatus.winner) {
          spawnBoardPixelFx({ row: 3, col: 3 }, 'victory', 2.8, 1, 1.2);
          spawnBoardPixelFx({ row: 4, col: 4 }, 'victory', 2.6, 0.95, 1.15);
        } else {
          spawnBoardPixelFx({ row: 3, col: 3 }, 'draw', 2.4, 0.92, 1.2);
        }
      }
    },
    [spawnBoardPixelFx]
  );

  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const checkedKingPos = inCheckSide ? findKingPosition(board, inCheckSide) : null;
    renderChessBoardCanvas({
      canvas,
      board,
      metrics: metricsRef.current,
      palette,
      isFlipped,
      selectedSquare,
      legalTargets,
      lastMove: activeLastMove,
      hintMove: isOnlineMode ? null : hintMove,
      checkedKingPos,
      slideAnim: slideAnimRef.current,
      dragState: dragStateRef.current,
      particles: particlesRef.current,
      shockwaves: shockwavesRef.current,
      pendingMove: pendingMoveRef.current,
      animTime: animTimeRef.current,
      pixelFxEngine: pixelFxEngineRef.current,
    });
  }, [
    activeLastMove,
    board,
    hintMove,
    inCheckSide,
    isFlipped,
    isOnlineMode,
    legalTargets,
    palette,
    selectedSquare,
  ]);

  const renderCanvasRef = useRef(renderCanvas);
  renderCanvasRef.current = renderCanvas;

  const scheduleAnimationLoop = useCallback(() => {
    if (rafRef.current !== null) return;
    lastFrameTimeRef.current = performance.now();

    const tick = (now: number) => {
      const rawDt = (now - lastFrameTimeRef.current) / 1000;
      lastFrameTimeRef.current = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      animTimeRef.current += dt;

      let keepRunning = false;

      if (slideAnimRef.current) {
        slideAnimRef.current.progress += dt / 0.16;
        if (slideAnimRef.current.progress >= 1) {
          slideAnimRef.current = null;
        } else {
          keepRunning = true;
        }
      }

      const pool = particlesRef.current;
      for (let i = 0; i < pool.length; i++) {
        const p = pool[i];
        if (!p.active) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          p.active = false;
        } else {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vx *= 0.92;
          p.vy *= 0.92;
          keepRunning = true;
        }
      }

      if (shockwavesRef.current.length > 0) {
        const alive: ChessShockwave[] = [];
        for (const sw of shockwavesRef.current) {
          sw.life += dt;
          if (sw.life < sw.maxLife) {
            alive.push(sw);
            keepRunning = true;
          }
        }
        shockwavesRef.current = alive;
      }

      if (pixelFxEngineRef.current && pixelFxEngineRef.current.activeCount() > 0) {
        pixelFxEngineRef.current.update(dt);
        if (pixelFxEngineRef.current.activeCount() > 0) {
          keepRunning = true;
        }
      }

      if (dragStateRef.current.active && dragStateRef.current.hasMoved) {
        keepRunning = true;
      }

      if (
        (inCheckActiveRef.current || pendingMoveRef.current !== null) &&
        !(typeof document !== 'undefined' && document.hidden)
      ) {
        keepRunning = true;
      }

      renderCanvasRef.current();

      if (keepRunning) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, []);
  scheduleAnimationLoopRef.current = scheduleAnimationLoop;

  // Keep check pulse & pending-move outline smoothly animated
  useEffect(() => {
    if ((inCheckSide !== null || online.pendingMove !== null) && effectiveGameState === 'playing') {
      scheduleAnimationLoop();
    }
  }, [effectiveGameState, inCheckSide, online.pendingMove, scheduleAnimationLoop]);

  // Low-time (<30s) tick warning sound for active online clock
  useEffect(() => {
    if (!isOnlineMode || effectiveGameState !== 'playing' || !online.displayClocksMs) {
      lastTickSecRef.current = -1;
      return;
    }
    const activeMs = online.displayClocksMs[sideToMove] ?? 0;
    const secsLeft = Math.ceil(activeMs / 1000);
    if (secsLeft > 0 && secsLeft <= 30) {
      const shouldTick = secsLeft <= 10 || secsLeft === 20 || secsLeft === 30;
      if (shouldTick && lastTickSecRef.current !== secsLeft) {
        lastTickSecRef.current = secsLeft;
        playChessSound('tick', soundEnabled, audioCtxRef);
      }
    } else {
      lastTickSecRef.current = -1;
    }
  }, [effectiveGameState, isOnlineMode, online.displayClocksMs, sideToMove, soundEnabled]);

  // ResizeObserver for crisp responsive Canvas scaling
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateMetrics = () => {
      const rect = container.getBoundingClientRect();
      const size = Math.max(150, Math.round(rect.width));
      const pad = Math.max(10, Math.round(size * 0.042));
      const cellSize = (size - pad * 2) / BOARD_SIZE;
      metricsRef.current = { width: size, height: size, pad, cellSize };
      renderCanvas();
    };

    updateMetrics();
    const observer = new ResizeObserver(updateMetrics);
    observer.observe(container);
    return () => observer.disconnect();
  }, [renderCanvas]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas, theme]);

  useEffect(() => {
    return () => {
      clearAiTimer();
      aiWorkerRef.current?.terminate();
      aiWorkerRef.current = null;
      pixelFxEngineRef.current?.clear();
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [clearAiTimer]);

  // Focus-loss drag release hygiene
  useEffect(() => {
    const releaseDrag = () => {
      if (dragStateRef.current.active) {
        dragStateRef.current.active = false;
        dragStateRef.current.hasMoved = false;
        dragStateRef.current.piece = null;
        renderCanvas();
      }
    };
    window.addEventListener('blur', releaseDrag);
    document.addEventListener('visibilitychange', releaseDrag);
    return () => {
      window.removeEventListener('blur', releaseDrag);
      document.removeEventListener('visibilitychange', releaseDrag);
    };
  }, [renderCanvas]);

  const commitMove = useCallback(
    (
      currentPos: ChessPosition,
      from: BoardCoord,
      to: BoardCoord,
      currentSnapshots: SnapshotHistoryItem[],
      animateSlide: boolean,
      promotion?: ChessPromotionType
    ) => {
      const executed = executeMove(currentPos, from, to, promotion);
      if (!executed) return false;

      const { nextPosition, move } = executed;
      const nextKey = getPositionRepetitionKey(nextPosition);
      const nextSnapshots: SnapshotHistoryItem[] = [
        ...currentSnapshots,
        { position: nextPosition, move, positionKey: nextKey },
      ];
      const nextResult = evaluateGameResult(
        nextPosition,
        nextSnapshots.map((s) => s.positionKey)
      );

      if (animateSlide && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        slideAnimRef.current = {
          piece: move.piece,
          from,
          to,
          progress: 0,
        };
      }

      if (move.captured) {
        const burstColor = move.captured.side === 'white' ? '#F8FAFC' : '#F59E0B';
        spawnBurstParticles(to, burstColor, 20);
        spawnShockwave(to, burstColor);
      }
      if (move.isCheck) {
        const kingCoord = findKingPosition(nextPosition.board, nextPosition.sideToMove);
        if (kingCoord) {
          spawnBurstParticles(kingCoord, '#DC2626', 24);
          spawnShockwave(kingCoord, '#EF4444');
        }
      }
      spawnChessMoveEffects(move, nextPosition.board, nextPosition.sideToMove, nextResult);

      if (nextResult.status !== 'ongoing') {
        const soundType =
          gameMode === 'ai'
            ? nextResult.winner
              ? nextResult.winner === playerSide
                ? 'win'
                : 'lose'
              : 'check'
            : nextResult.winner
            ? 'win'
            : 'check';
        playChessSound(soundType, soundEnabled, audioCtxRef);
      } else if (move.isCheck) {
        playChessSound('check', soundEnabled, audioCtxRef);
      } else if (move.captured) {
        playChessSound('capture', soundEnabled, audioCtxRef);
      } else if (move.isCastle) {
        playChessSound('castle', soundEnabled, audioCtxRef);
      } else {
        playChessSound('move', soundEnabled, audioCtxRef);
      }

      setPosition(nextPosition);
      setLastMove(move);
      setHintMove(null);
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      setMoveHistory((prev) => [...prev, move]);
      setSnapshots(nextSnapshots);
      setReviewPlyIndex(null);
      setGameResult(nextResult);
      if (activePuzzleIdx === null) {
        triggerChessCoachAnalysis(currentPos, from, to, promotion, nextSnapshots.length - 1);
      }

      const tc = OFFLINE_CHESS_TIME_CONTROLS.find((t) => t.id === timeControlId);
      if (!isOnlineMode && activePuzzleIdx === null && tc && tc.incMs > 0) {
        setOfflineClocksMs((prev) => ({
          ...prev,
          [move.piece.side]: prev[move.piece.side] + tc.incMs,
        }));
      }

      if (nextResult.status !== 'ongoing') {
        setGameState('gameover');
      }

      scheduleAnimationLoop();
      return true;
    },
    [
      triggerChessCoachAnalysis,
      gameMode,
      playerSide,
      scheduleAnimationLoop,
      soundEnabled,
      spawnBurstParticles,
      spawnChessMoveEffects,
      spawnShockwave,
    ]
  );

  const prevOnlineSyncRef = useRef<{
    roomCode: string;
    matchNumber: number;
    moveCount: number;
    status: string;
  }>({ roomCode: '', matchNumber: 0, moveCount: 0, status: '' });

  // Animate, emit particles, and play sound when authoritative Online server state updates
  useEffect(() => {
    if (!isOnlineMode || !onlineSnap || !onlineChess) {
      prevOnlineSyncRef.current = { roomCode: '', matchNumber: 0, moveCount: 0, status: '' };
      return;
    }

    const prev = prevOnlineSyncRef.current;
    const nextMoveCount = onlineChess.moveHistory.length;
    const sameMatch =
      prev.roomCode === onlineSnap.roomCode && prev.matchNumber === onlineSnap.matchNumber;

    if (!sameMatch) {
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      setHintMove(null);
      elapsedSecondsRef.current = 0;
      setElapsedResetEpoch((e) => e + 1);
      slideAnimRef.current = null;
      prevOnlineSyncRef.current = {
        roomCode: onlineSnap.roomCode,
        matchNumber: onlineSnap.matchNumber,
        moveCount: nextMoveCount,
        status: onlineSnap.status,
      };
      return;
    }

    if (nextMoveCount > prev.moveCount && onlineChess.lastMove) {
      const m = onlineChess.lastMove;
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      setHintMove(null);

      const recentDrag = lastOnlineDragMoveRef.current;
      const matchesRecentDrag =
        recentDrag !== null &&
        recentDrag.from.row === m.from.row &&
        recentDrag.from.col === m.from.col &&
        recentDrag.to.row === m.to.row &&
        recentDrag.to.col === m.to.col;
      lastOnlineDragMoveRef.current = null;

      if (!matchesRecentDrag && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        slideAnimRef.current = {
          piece: m.piece,
          from: m.from,
          to: m.to,
          progress: 0,
        };
      }
      if (m.captured) {
        const burstColor = m.captured.side === 'white' ? '#F8FAFC' : '#F59E0B';
        spawnBurstParticles(m.to, burstColor, 20);
        spawnShockwave(m.to, burstColor);
      }
      if (m.isCheck) {
        const kingCoord = findKingPosition(onlineChess.position.board, onlineChess.position.sideToMove);
        if (kingCoord) {
          spawnBurstParticles(kingCoord, '#DC2626', 24);
          spawnShockwave(kingCoord, '#EF4444');
        }
      }
      spawnChessMoveEffects(m, onlineChess.position.board, onlineChess.position.sideToMove, onlineChess.result);

      if (onlineChess.result.status !== 'ongoing') {
        const soundType = onlineChess.result.winner
          ? isOnlinePlayer
            ? onlineChess.result.winner === onlineSeat
              ? 'win'
              : 'lose'
            : 'win'
          : 'check';
        playChessSound(soundType, soundEnabled, audioCtxRef);
      } else if (m.isCheck) {
        playChessSound('check', soundEnabled, audioCtxRef);
      } else if (m.captured) {
        playChessSound('capture', soundEnabled, audioCtxRef);
      } else if (m.isCastle) {
        playChessSound('castle', soundEnabled, audioCtxRef);
      } else {
        playChessSound('move', soundEnabled, audioCtxRef);
      }
      scheduleAnimationLoop();
    } else if (prev.status === 'playing' && onlineSnap.status === 'finished') {
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      if (onlineChess.result.winner) {
        spawnBoardPixelFx({ row: 3, col: 3 }, 'victory', 2.8, 1, 1.2);
        spawnBoardPixelFx({ row: 4, col: 4 }, 'victory', 2.6, 0.95, 1.15);
      } else {
        spawnBoardPixelFx({ row: 3, col: 3 }, 'draw', 2.4, 0.92, 1.2);
      }
      const soundType = onlineChess.result.winner
        ? isOnlinePlayer
          ? onlineChess.result.winner === onlineSeat
            ? 'win'
            : 'lose'
          : 'win'
        : 'check';
      playChessSound(soundType, soundEnabled, audioCtxRef);
      scheduleAnimationLoop();
    }

    prevOnlineSyncRef.current = {
      roomCode: onlineSnap.roomCode,
      matchNumber: onlineSnap.matchNumber,
      moveCount: nextMoveCount,
      status: onlineSnap.status,
    };
  }, [
    isOnlineMode,
    isOnlinePlayer,
    onlineChess,
    onlineSeat,
    onlineSnap,
    scheduleAnimationLoop,
    soundEnabled,
    spawnBurstParticles,
    spawnChessMoveEffects,
    spawnShockwave,
  ]);

  const startNewGame = useCallback(
    (overrideSide?: ChessSide, overrideMode?: ChessGameMode) => {
      clearAiTimer();
      matchTokenRef.current += 1;
      const activeMode = overrideMode ?? gameMode;
      const activeSide = overrideSide ?? playerSide;
      const freshPos = createInitialPosition();

      setPosition(freshPos);
      setSelectedSquare(null);
      setLegalTargets([]);
      setPendingPromotion(null);
      setLastMove(null);
      setHintMove(null);
      setCoachReviews([]);
      setCoachAnalyzing(false);
      coachReqIdRef.current += 1;
      setMoveHistory([]);
      setSnapshots([
        {
          position: freshPos,
          move: null,
          positionKey: getPositionRepetitionKey(freshPos),
        },
      ]);
      setReviewPlyIndex(null);
      setActivePuzzleIdx(null);
      setPuzzleMessage(null);
      setLastEloDelta(null);
      const tc = OFFLINE_CHESS_TIME_CONTROLS.find((t) => t.id === timeControlId);
      setOfflineClocksMs({ white: tc?.baseMs ?? 0, black: tc?.baseMs ?? 0 });
      setGameResult({ status: 'ongoing', reason: null, winner: null });
      elapsedSecondsRef.current = 0;
      setElapsedResetEpoch((e) => e + 1);
      setIsAiThinking(activeMode === 'ai' && activeSide === 'black');
      setGameState('playing');
      slideAnimRef.current = null;
      pixelFxEngineRef.current?.clear();
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    },
    [clearAiTimer, gameMode, playerSide, timeControlId]
  );

  // Offline Blitz / Rapid clock countdown
  useEffect(() => {
    if (
      isOnlineMode ||
      activePuzzleIdx !== null ||
      gameState !== 'playing' ||
      gameResult.status !== 'ongoing' ||
      timeControlId === 'unlimited'
    ) {
      return;
    }
    const tick = window.setInterval(() => {
      if (document.hidden) return;
      setOfflineClocksMs((prev) => {
        const nextVal = Math.max(0, prev[sideToMove] - 250);
        if (nextVal <= 0 && prev[sideToMove] > 0) {
          const winner = getOppositeSide(sideToMove);
          setGameResult({
            status: winner === 'white' ? 'white_win' : 'black_win',
            reason: 'timeout',
            winner,
          });
          setGameState('gameover');
        }
        return { ...prev, [sideToMove]: nextVal };
      });
    }, 250);
    return () => window.clearInterval(tick);
  }, [activePuzzleIdx, gameResult.status, gameState, isOnlineMode, sideToMove, timeControlId]);

  // Record ELO when offline AI match concludes (non-puzzle)
  useEffect(() => {
    if (
      isOnlineMode ||
      activePuzzleIdx !== null ||
      gameMode !== 'ai' ||
      gameResult.status === 'ongoing'
    ) {
      return;
    }
    if (recordedResultRef.current === gameResult) return;
    recordedResultRef.current = gameResult;
    const outcome =
      gameResult.winner === null
        ? 'draw'
        : gameResult.winner === playerSide
        ? 'win'
        : 'loss';
    const { profile, eloDelta } = recordBoardMatchResult('chess', outcome, difficulty);
    setChessProfile(profile.boards.chess);
    setLastEloDelta(eloDelta);
  }, [activePuzzleIdx, difficulty, gameMode, gameResult, isOnlineMode, playerSide]);

  const startChessPuzzle = useCallback((idx: number) => {
    const pz = CHESS_PUZZLES[idx];
    if (!pz) return;
    clearAiTimer();
    matchTokenRef.current += 1;
    const clonedPos: ChessPosition = {
      ...pz.position,
      castling: { ...pz.position.castling },
      enPassantTarget: null,
      board: pz.position.board.map((row) => row.map((c) => (c ? { ...c } : null))),
    };
    setGameMode('pvp');
    setPosition(clonedPos);
    setSelectedSquare(null);
    setLegalTargets([]);
    setPendingPromotion(null);
    setLastMove(null);
    setHintMove(null);
    setMoveHistory([]);
    setSnapshots([
      {
        position: clonedPos,
        move: null,
        positionKey: getPositionRepetitionKey(clonedPos),
      },
    ]);
    setReviewPlyIndex(null);
    setActivePuzzleIdx(idx);
    setPuzzleMessage(`Thế #${idx + 1}: ${pz.title} — ${pz.sideToMove === 'white' ? 'Trắng' : 'Đen'} đi trước!`);
    setShowPuzzleModal(false);
    setGameResult({ status: 'ongoing', reason: null, winner: null });
    setGameState('playing');
  }, [clearAiTimer]);

  // Validate active chess puzzle after a human move
  useEffect(() => {
    if (activePuzzleIdx === null || !lastMove) return;
    const pz = CHESS_PUZZLES[activePuzzleIdx];
    if (!pz) return;
    const isMatch =
      (lastMove.from.row === pz.solutionFrom.row &&
        lastMove.from.col === pz.solutionFrom.col &&
        lastMove.to.row === pz.solutionTo.row &&
        lastMove.to.col === pz.solutionTo.col) ||
      gameResult.reason === 'checkmate';
    if (isMatch) {
      setSolvedPuzzleIds((prev) => (prev.includes(pz.id) ? prev : [...prev, pz.id]));
      setPuzzleMessage(`✅ Chiếu bí chuẩn xác! Đã giải "${pz.title}"!`);
    } else {
      setPuzzleMessage('Chưa đúng nước chiếu bí. Bấm "Gợi ý" hoặc thử lại!');
    }
  }, [activePuzzleIdx, gameResult.reason, lastMove]);

  // Trigger AI move automatically in AI mode
  useEffect(() => {
    if (gameMode !== 'ai' || gameState !== 'playing' || gameResult.status !== 'ongoing') {
      setIsAiThinking(false);
      return;
    }
    if (sideToMove !== aiSide) {
      setIsAiThinking(false);
      return;
    }

    const activeToken = matchTokenRef.current;
    setIsAiThinking(true);
    clearAiTimer();

    aiTimerRef.current = window.setTimeout(() => {
      if (matchTokenRef.current !== activeToken) return;

      const applyAiMove = (aiMove: ChessMove | null) => {
        if (matchTokenRef.current !== activeToken) return;
        setIsAiThinking(false);
        if (!aiMove) return;
        commitMove(position, aiMove.from, aiMove.to, snapshots, true, aiMove.promotion);
      };

      const runSyncFallback = () => {
        const aiMove = findBestChessMove(position, difficulty);
        applyAiMove(aiMove);
      };

      if (typeof Worker === 'undefined') {
        runSyncFallback();
        return;
      }

      try {
        if (!aiWorkerRef.current) {
          aiWorkerRef.current = new Worker(new URL('../utils/boardAiWorker.ts', import.meta.url), {
            type: 'module',
          });
        }
        const worker = aiWorkerRef.current;
        const reqId = ++aiReqIdRef.current;
        const onMessage = (ev: MessageEvent<{ id: number; move: ChessMove | null }>) => {
          if (ev.data?.id !== reqId) return;
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
          applyAiMove(ev.data.move ?? null);
        };
        const onError = () => {
          worker.removeEventListener('message', onMessage);
          worker.removeEventListener('error', onError);
          aiWorkerRef.current?.terminate();
          aiWorkerRef.current = null;
          runSyncFallback();
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({ id: reqId, kind: 'chess', position, difficulty });
      } catch {
        runSyncFallback();
      }
    }, 120);

    return () => {
      clearAiTimer();
      aiReqIdRef.current += 1;
    };
  }, [
    aiSide,
    clearAiTimer,
    commitMove,
    difficulty,
    gameMode,
    gameResult.status,
    gameState,
    position,
    sideToMove,
    snapshots,
  ]);

  const handleUndoMove = useCallback(() => {
    if (isOnlineMode) return;
    if (gameState !== 'playing' && gameState !== 'gameover') return;
    if (snapshots.length <= 1) return;

    clearAiTimer();
    matchTokenRef.current += 1;
    setIsAiThinking(false);
    setPendingPromotion(null);

    let targetIdx = snapshots.length - 1;
    if (gameMode === 'pvp') {
      targetIdx = Math.max(0, targetIdx - 1);
    } else {
      if (snapshots[targetIdx].position.sideToMove === playerSide && targetIdx >= 2) {
        targetIdx -= 2;
      } else if (snapshots[targetIdx].position.sideToMove !== playerSide) {
        targetIdx -= 1;
      } else {
        targetIdx = 0;
      }
      targetIdx = Math.max(0, targetIdx);
    }

    const restored = snapshots[targetIdx];
    const truncatedHistory = moveHistory.slice(0, targetIdx);
    const truncatedSnapshots = snapshots.slice(0, targetIdx + 1);

    setPosition(restored.position);
    setLastMove(restored.move);
    setMoveHistory(truncatedHistory);
    setSnapshots(truncatedSnapshots);
    setSelectedSquare(null);
    setLegalTargets([]);
    setHintMove(null);
    setCoachReviews((prev) => prev.filter((r) => r.plyNumber <= targetIdx));
    setCoachAnalyzing(false);
    coachReqIdRef.current += 1;
    setGameResult({ status: 'ongoing', reason: null, winner: null });
    setGameState('playing');
  }, [clearAiTimer, gameMode, gameState, isOnlineMode, moveHistory, playerSide, snapshots]);

  const handleShowHint = useCallback(() => {
    if (isOnlineMode || !isHumanTurn || hintThinking) return;
    if (activePuzzleIdx !== null) {
      const pz = CHESS_PUZZLES[activePuzzleIdx];
      if (pz) {
        setPuzzleMessage(`Gợi ý: ${pz.hint}`);
        setSelectedSquare(pz.solutionFrom);
        setLegalTargets(getLegalMovesForPiece(position, pz.solutionFrom.row, pz.solutionFrom.col));
      }
      return;
    }
    const applyHint = (best: ChessMove | null) => {
      setHintThinking(false);
      if (best) {
        setHintMove(best);
        setSelectedSquare(best.from);
        setLegalTargets(getLegalMovesForPiece(position, best.from.row, best.from.col));
      }
    };
    if (typeof Worker === 'undefined') {
      applyHint(findBestChessMove(position, 6));
      return;
    }
    try {
      if (!aiWorkerRef.current) {
        aiWorkerRef.current = new Worker(new URL('../utils/boardAiWorker.ts', import.meta.url), {
          type: 'module',
        });
      }
      const worker = aiWorkerRef.current;
      const reqId = ++aiReqIdRef.current;
      setHintThinking(true);
      const onMessage = (ev: MessageEvent<{ id: number; move: ChessMove | null }>) => {
        if (ev.data?.id !== reqId) return;
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        applyHint(ev.data.move ?? null);
      };
      const onError = () => {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        applyHint(findBestChessMove(position, 6));
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      worker.postMessage({ id: reqId, kind: 'chess', position, difficulty: 8 });
    } catch {
      applyHint(findBestChessMove(position, 6));
    }
  }, [activePuzzleIdx, hintThinking, isHumanTurn, isOnlineMode, position]);

  const handleResign = useCallback(() => {
    if (isOnlineMode) {
      online.resign();
      return;
    }
    if (gameState !== 'playing') return;
    clearAiTimer();
    matchTokenRef.current += 1;
    setIsAiThinking(false);
    setPendingPromotion(null);
    const winner = gameMode === 'ai' ? aiSide : getOppositeSide(sideToMove);
    setGameResult({
      status: winner === 'white' ? 'white_win' : 'black_win',
      reason: 'resign',
      winner,
    });
    playChessSound(gameMode === 'ai' ? 'lose' : 'win', soundEnabled, audioCtxRef);
    setGameState('gameover');
  }, [aiSide, clearAiTimer, gameMode, gameState, isOnlineMode, online, sideToMove, soundEnabled]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;

      if (e.key === 'Escape' && pendingPromotion) {
        e.preventDefault();
        setPendingPromotion(null);
        return;
      }

      if ((e.key === 'm' || e.key === 'M') && effectiveGameState !== 'title') {
        e.preventDefault();
        setSoundEnabled((prev) => !prev);
        return;
      }

      if (isOnlineMode) return;

      if (gameState === 'title' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startNewGame();
        return;
      }
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (gameState === 'playing') {
          e.preventDefault();
          clearAiTimer();
          setGameState('paused');
        } else if (gameState === 'paused') {
          e.preventDefault();
          setGameState('playing');
        }
        return;
      }
      if ((e.key === 'z' || e.key === 'Z') && gameState === 'playing') {
        e.preventDefault();
        handleUndoMove();
      } else if ((e.key === 'h' || e.key === 'H') && gameState === 'playing') {
        e.preventDefault();
        handleShowHint();
      } else if ((e.key === 'r' || e.key === 'R') && (gameState === 'playing' || gameState === 'paused')) {
        e.preventDefault();
        startNewGame();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    clearAiTimer,
    effectiveGameState,
    gameState,
    handleShowHint,
    handleUndoMove,
    isOnlineMode,
    pendingPromotion,
    startNewGame,
  ]);

  const trySubmitMoveOrPromptPromotion = useCallback(
    (from: BoardCoord, to: BoardCoord, animateSlide: boolean) => {
      if (isPromotionMove(activePosition, from, to)) {
        setPendingPromotion({ from, to });
        setSelectedSquare(from);
        setLegalTargets([]);
        return;
      }
      if (isOnlineMode) {
        setSelectedSquare(null);
        setLegalTargets([]);
        setHintMove(null);
        lastOnlineDragMoveRef.current = animateSlide ? null : { from, to };
        online.submitMove(from, to);
        return;
      }
      commitMove(position, from, to, snapshots, animateSlide);
    },
    [activePosition, commitMove, isOnlineMode, online, position, snapshots]
  );

  const handlePointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!isHumanTurn) return;
    const isTouch = e.pointerType === 'touch';
    const { coord, cx, cy } = screenToBoard(e.clientX, e.clientY, 0);
    if (!coord) return;

    const clickedPiece = board[coord.row][coord.col];

    if (
      selectedSquare &&
      legalTargets.some((t) => t.row === coord.row && t.col === coord.col)
    ) {
      trySubmitMoveOrPromptPromotion(selectedSquare, coord, true);
      return;
    }

    if (clickedPiece && clickedPiece.side === sideToMove) {
      const moves = getLegalMovesForPiece(activePosition, coord.row, coord.col);
      setSelectedSquare(coord);
      setLegalTargets(moves);
      setHintMove(null);

      dragStateRef.current = {
        active: true,
        hasMoved: false,
        isTouch,
        from: coord,
        piece: clickedPiece,
        hoverTarget: null,
        legalTargets: moves,
        startClientX: e.clientX,
        startClientY: e.clientY,
        canvasX: cx,
        canvasY: cy,
      };
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } else {
      setSelectedSquare(null);
      setLegalTargets([]);
    }
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const liftCssPx = drag.isTouch && drag.hasMoved ? Math.min(30, rect.height * 0.075) : 0;
    const { coord, cx, cy } = screenToBoard(e.clientX, e.clientY, liftCssPx);
    drag.canvasX = cx;
    drag.canvasY = cy;
    drag.hoverTarget =
      coord && drag.legalTargets.some((t) => t.row === coord.row && t.col === coord.col) ? coord : null;

    if (!drag.hasMoved) {
      const dist = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
      const dragThreshold = drag.isTouch ? 9 : 6;
      if (dist > dragThreshold) {
        drag.hasMoved = true;
        const lifted = drag.isTouch ? Math.min(30, rect.height * 0.075) : 0;
        const liftedPos = screenToBoard(e.clientX, e.clientY, lifted);
        drag.canvasX = liftedPos.cx;
        drag.canvasY = liftedPos.cy;
        drag.hoverTarget =
          liftedPos.coord &&
          drag.legalTargets.some((t) => t.row === liftedPos.coord!.row && t.col === liftedPos.coord!.col)
            ? liftedPos.coord
            : null;
        scheduleAnimationLoop();
      }
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active) return;

    const wasDragged = drag.hasMoved;
    const origin = drag.from;
    const isTouch = Boolean(drag.isTouch);
    const activeMoves = drag.legalTargets;

    drag.active = false;
    drag.hasMoved = false;
    drag.isTouch = false;
    drag.piece = null;
    drag.from = null;
    drag.hoverTarget = null;
    drag.legalTargets = [];

    if (wasDragged && origin) {
      const canvas = canvasRef.current;
      const liftCssPx = isTouch && canvas ? Math.min(30, canvas.getBoundingClientRect().height * 0.075) : 0;
      const { coord } = screenToBoard(e.clientX, e.clientY, liftCssPx);
      if (coord && activeMoves.some((t) => t.row === coord.row && t.col === coord.col)) {
        trySubmitMoveOrPromptPromotion(origin, coord, false);
        return;
      }
    }
    renderCanvas();
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const topSide: ChessSide = isFlipped ? 'white' : 'black';
  const bottomSide: ChessSide = isFlipped ? 'black' : 'white';
  const playerIsWhite = playerSide === 'white';

  const getPlayerLabel = (side: ChessSide) => {
    if (isOnlineMode && onlineSnap) {
      const p = onlineSnap.players[side];
      const sideLabel = side === 'white' ? 'Trắng' : 'Đen';
      if (!p) return `Đang chờ đối thủ · Quân ${sideLabel}`;
      const meTag = onlineSeat === side ? ' (Bạn)' : '';
      const statusTag = p.left ? ' · Đã rời' : !p.connected ? ' · Mất kết nối' : '';
      return `${p.name}${meTag} · ${sideLabel}${statusTag}`;
    }
    if (gameMode === 'ai') {
      if (side === aiSide) {
        return `Máy AI · ${activeLevelInfo.badge} (${activeLevelInfo.name})`;
      }
      return `Bạn · Quân ${side === 'white' ? 'Trắng' : 'Đen'}`;
    }
    return side === 'white' ? 'Người Chơi 1 · Quân Trắng' : 'Người Chơi 2 · Quân Đen';
  };

  const resultHeadline = isOnlineMode
    ? activeGameResult.winner === null
      ? 'Ván Cờ Hòa'
      : isOnlinePlayer
      ? activeGameResult.winner === onlineSeat
        ? 'Bạn Đã Chiến Thắng!'
        : 'Bạn Đã Thất Bại'
      : activeGameResult.winner === 'white'
      ? 'Quân Trắng Chiến Thắng!'
      : 'Quân Đen Chiến Thắng!'
    : gameMode === 'ai'
    ? activeGameResult.winner === playerSide
      ? 'Chiến Thắng Tuyệt Đối!'
      : activeGameResult.winner === aiSide
      ? 'Máy AI Giành Phần Thắng'
      : 'Ván Cờ Hòa'
    : activeGameResult.winner === 'white'
    ? 'Quân Trắng Chiến Thắng!'
    : activeGameResult.winner === 'black'
    ? 'Quân Đen Chiến Thắng!'
    : 'Ván Cờ Hòa';

  const resultSubtext =
    activeGameResult.reason === 'checkmate'
      ? isOnlineMode && isOnlinePlayer
        ? activeGameResult.winner === onlineSeat
          ? 'Bạn đã chiếu hết Vua đối phương trong trận đấu trực tuyến.'
          : 'Vua của bạn đã bị chiếu hết.'
        : gameMode === 'ai'
        ? activeGameResult.winner === playerSide
          ? 'Bạn đã chiếu hết Vua đối phương với thế trận sắc bén.'
          : 'Vua của bạn đã bị chiếu hết.'
        : `Quân ${activeGameResult.winner === 'white' ? 'Trắng' : 'Đen'} đã chiếu hết Vua đối phương.`
      : activeGameResult.reason === 'resign'
      ? `${activeGameResult.winner === 'white' ? 'Quân Đen' : 'Quân Trắng'} đã xin thua hoặc rời bàn.`
      : activeGameResult.reason === 'agreement'
      ? 'Hai kỳ thủ đã đồng ý thỏa thuận hòa.'
      : activeGameResult.reason === 'timeout'
      ? `${activeGameResult.winner === 'white' ? 'Quân Đen' : 'Quân Trắng'} đã hết thời gian suy nghĩ.`
      : activeGameResult.reason === 'abandon'
      ? activeGameResult.winner === null
        ? 'Ván đấu xử hòa do đối thủ mất kết nối quá 60 giây.'
        : 'Đối thủ mất kết nối quá 60 giây — xử thắng theo luật phòng.'
      : activeGameResult.reason === 'stalemate'
      ? 'Bên đến lượt không còn nước đi hợp lệ nhưng không bị chiếu (Hòa Pat).'
      : activeGameResult.reason === 'threefold_repetition'
      ? 'Thế cờ lặp lại 3 lần — xử hòa theo luật FIDE.'
      : activeGameResult.reason === 'fifty_move_rule'
      ? 'Đạt 50 nước liên tiếp không ăn quân hoặc đẩy Tốt — xử hòa.'
      : 'Hai bên không còn đủ lực lượng chiếu hết — xử hòa.';

  const movePairs = useMemo(() => {
    const pairs: Array<{ moveNumber: number; white?: ChessMove; black?: ChessMove }> = [];
    for (let i = 0; i < activeMoveHistory.length; i += 2) {
      pairs.push({
        moveNumber: Math.floor(i / 2) + 1,
        white: activeMoveHistory[i],
        black: activeMoveHistory[i + 1],
      });
    }
    return pairs;
  }, [activeMoveHistory]);

  return (
    <section
      id="chess-game"
      aria-label="Trò chơi Cờ Vua 2D Chuẩn FIDE"
      data-game-state={effectiveGameState}
      data-game-mode={gameMode}
      data-turn={sideToMove}
      data-difficulty={difficulty}
      data-board-theme={boardTheme}
      data-move-count={activeMoveHistory.length}
      data-last-move={activeLastMove?.notation ?? ''}
      data-online-room={onlineSnap?.roomCode ?? ''}
      data-online-seat={onlineSeat ?? ''}
      data-online-status={onlineSnap?.status ?? (isOnlineMode ? 'lobby' : 'offline')}
      className="scroll-mt-24 pt-1 sm:pt-2 pb-6 space-y-2.5 sm:space-y-3.5 mobile-ls:py-0.5 mobile-ls:pb-1 mobile-ls:space-y-1.5"
    >
      {/* Top Game Utility Bar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-1.5 sm:gap-2 border-b border-[#DCE6D8] dark:border-[#1E3B2E] pb-1.5 sm:pb-3 mobile-ls:flex-row mobile-ls:items-center mobile-ls:justify-end mobile-ls:pb-1 mobile-ls:gap-1.5">
        <div className="space-y-0.5 mobile-ls:hidden">
          <p className="hidden sm:block text-[11px] font-mono uppercase tracking-[0.16em] text-[#169C68] dark:text-[#5CE2AE]">
            Khu Giải Trí Chiến Thuật · Chuẩn FIDE 8×8 · Online WebSocket
          </p>
          <h1 className="font-display text-lg sm:text-3xl font-bold text-[#070B14] dark:text-[#F1F5F9] leading-tight">
            Cờ Vua Đối Kháng Online &amp; AI
          </h1>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 sm:flex-wrap">
          {/* Board Material Selector */}
          <div
            role="group"
            aria-label="Chọn chất liệu bàn cờ vua"
            className="inline-flex items-center p-0.5 sm:p-1 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] shrink-0"
          >
            {(Object.keys(CHESS_BOARD_THEMES) as ChessBoardThemeId[]).map((tid) => (
              <button
                key={tid}
                type="button"
                onClick={() => setBoardTheme(tid)}
                className={`min-h-[34px] sm:min-h-[38px] mobile-ls:min-h-[28px] px-1.5 sm:px-2.5 py-1 text-[10.5px] sm:text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation ${
                  boardTheme === tid
                    ? 'bg-[#121A15] text-white dark:bg-[#169C68]'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:text-[#070B14] dark:hover:text-white'
                }`}
              >
                {tid === 'emerald' ? (
                  <>
                    <span className="sm:hidden">Lục Bảo</span>
                    <span className="hidden sm:inline">{CHESS_BOARD_THEMES[tid].label}</span>
                  </>
                ) : (
                  CHESS_BOARD_THEMES[tid].label
                )}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setManualFlip((prev) => !prev)}
            aria-label="Xoay chiều bàn cờ vua"
            title="Xoay chiều bàn cờ"
            className="min-h-[36px] sm:min-h-[40px] mobile-ls:min-h-[30px] min-w-[34px] sm:min-w-[40px] inline-flex items-center justify-center gap-1.5 px-1.5 sm:px-3 py-1 text-xs font-semibold rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-[#070B14] dark:text-[#F1F5F9] hover:border-[#169C68] dark:hover:border-[#5CE2AE] transition-colors shrink-0 cursor-pointer touch-manipulation"
          >
            <ArrowUpDown className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE]" />
            <span className="hidden sm:inline mobile-ls:hidden">Xoay Bàn</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const idx = BOARD_FX_MODES.indexOf(fxMode);
              const nextMode = BOARD_FX_MODES[(idx + 1) % BOARD_FX_MODES.length];
              setFxMode(nextMode);
              if (nextMode === 'off') {
                pixelFxEngineRef.current?.clear();
                renderCanvas();
              } else {
                fxModeRef.current = nextMode;
                spawnBoardPixelFx({ row: 3, col: 3 }, 'promotion', 1.85, 0.9, 1.35);
                scheduleAnimationLoop();
              }
            }}
            aria-label={`Chuyển gói hiệu ứng PixelFX: ${fxMode === 'off' ? 'Tắt' : PIXEL_FX_PACK_LABELS[fxMode]}`}
            title="Đổi bộ 246 hiệu ứng PixelFX"
            className={`min-h-[36px] sm:min-h-[40px] mobile-ls:min-h-[30px] inline-flex items-center justify-center gap-1 px-1.5 sm:px-3 py-1 text-[10.5px] sm:text-xs font-semibold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation ${
              fxMode === 'off'
                ? 'border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-[#64748B]'
                : 'border-amber-400/60 dark:border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 hover:border-amber-500'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="sm:hidden">
              {fxMode === 'off' ? 'FX' : '246'}
            </span>
            <span className="hidden sm:inline mobile-ls:hidden">
              {fxMode === 'off' ? 'FX: Tắt' : `FX: ${PIXEL_FX_PACK_LABELS[fxMode]}`}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Tắt âm thanh bàn cờ' : 'Bật âm thanh bàn cờ'}
            className="min-h-[36px] sm:min-h-[40px] mobile-ls:min-h-[30px] min-w-[34px] sm:min-w-[40px] inline-flex items-center justify-center gap-1.5 px-1.5 sm:px-3 py-1 text-xs font-semibold rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-[#070B14] dark:text-[#F1F5F9] hover:border-[#169C68] dark:hover:border-[#5CE2AE] transition-colors shrink-0 cursor-pointer touch-manipulation"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE]" /> : <VolumeX className="w-4 h-4 text-[#64748B]" />}
            <span className="hidden sm:inline mobile-ls:hidden">{soundEnabled ? 'Âm Bật' : 'Tắt Tiếng'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-[36px] sm:min-h-[40px] mobile-ls:min-h-[30px] px-2 sm:px-3 py-1 text-[10.5px] sm:text-xs font-semibold rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-[#070B14] dark:text-[#F1F5F9] hover:border-[#169C68] dark:hover:border-[#5CE2AE] transition-colors whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
          >
            <span className="sm:hidden">{theme === 'dark' ? 'Tối' : 'Sáng'}</span>
            <span className="hidden sm:inline">{theme === 'dark' ? 'Nền Tối' : 'Nền Sáng'}</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Game Shell */}
      <div className="grid grid-cols-1 mobile-ls:grid-cols-[minmax(0,1fr)_316px] lg:grid-cols-12 gap-3 sm:gap-4 mobile-ls:gap-2.5 lg:gap-6 items-start">
        {/* Board Column */}
        <div className="mobile-ls:min-w-0 lg:col-span-7 xl:col-span-7 flex flex-col items-center gap-2 sm:gap-2.5 mobile-ls:gap-1">
          {/* Top Compact Strip */}
          <div className="w-full max-w-[min(100%,calc((100dvh-295px)*1))] sm:max-w-[520px] mobile-ls:max-w-[360px] flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 mobile-ls:px-2 mobile-ls:py-1 rounded-xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-white dark:bg-[#0B1222]">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border-2 shrink-0 ${
                  topSide === 'black'
                    ? 'bg-[#1E2430] border-[#475569]'
                    : 'bg-[#FCF9F2] border-[#C9A86B]'
                }`}
              >
                <StauntonMiniIcon type="K" side={topSide} className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#070B14] dark:text-[#F1F5F9] truncate">
                  {getPlayerLabel(topSide)}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mobile-ls:hidden">
                  {isOnlineMode && onlineSnap && onlineSnap.players[topSide] && !onlineSnap.players[topSide]!.connected && !onlineSnap.players[topSide]!.left
                    ? 'Đang mất kết nối — chờ quay lại...'
                    : gameMode === 'ai' && isAiThinking && sideToMove === topSide
                    ? `Đang tính nước đi (${activeLevelInfo.badge})...`
                    : sideToMove === topSide && effectiveGameState === 'playing'
                    ? 'Đang đến lượt đi'
                    : `Đã ăn ${capturedStats.topCaptured.length} quân${
                        capturedStats.topDelta > 0 ? ` (+${capturedStats.topDelta})` : ''
                      }`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {isOnlineMode &&
                onlineSnap &&
                onlineSnap.players[topSide] &&
                !onlineSnap.players[topSide]!.connected &&
                !onlineSnap.players[topSide]!.left && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-500/50 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">
                    Mất kết nối
                  </span>
                )}
              {inCheckSide === topSide && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Bị Chiếu
                </span>
              )}
              <span
                className={`font-mono text-xs sm:text-sm font-semibold tabular-nums px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg ${
                  isOnlineMode && online.displayClocksMs && sideToMove === topSide && effectiveGameState === 'playing'
                    ? (online.displayClocksMs[topSide] ?? 0) <= 30_000
                      ? 'bg-rose-600 text-white animate-pulse'
                      : 'bg-emerald-600 text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#13203A] text-[#070B14] dark:text-[#E2E8F0]'
                }`}
              >
                {isOnlineMode && online.displayClocksMs ? (
                  formatClockMs(online.displayClocksMs[topSide] ?? 0)
                ) : (
                  <BoardElapsedClock
                    running={effectiveGameState === 'playing'}
                    resetEpoch={elapsedResetEpoch}
                    elapsedRef={elapsedSecondsRef}
                  />
                )}
              </span>
            </div>
          </div>

          {/* Interactive 2D 8x8 Chessboard + Overlays */}
          <div
            ref={containerRef}
            className={`relative w-full ${
              isOnlineMode && (!onlineSnap || onlineSnap.status === 'waiting')
                ? 'max-w-[520px] min-h-[480px] sm:min-h-0 sm:aspect-square mobile-ls:max-w-[440px] mobile-ls:min-h-[265px] mobile-ls:aspect-auto'
                : 'max-w-[min(100%,calc((100dvh-295px)*1))] sm:max-w-[520px] mobile-ls:max-w-[min(100%,calc((100dvh-174px)*1))] aspect-square'
            } mx-auto rounded-2xl overflow-hidden shadow-[0_20px_50px_-18px_rgba(7,11,20,0.38)] border-2 border-[#3E2414] dark:border-[#2B3E5E] select-none touch-none`}
          >
            <canvas
              ref={canvasRef}
              data-testid="chess-board-canvas"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label="Bàn cờ vua 2D tương tác 8x8"
              className="block w-full h-full cursor-pointer touch-none"
            />

            {/* Online Lobby / Waiting Overlay */}
            {isOnlineMode && (!onlineSnap || onlineSnap.status === 'waiting') && (
              <OnlineBoardLobbyOverlay
                gameType="chess"
                connectionStatus={online.connectionStatus}
                playerName={online.playerName}
                onChangePlayerName={online.setPlayerName}
                lobbyRooms={online.lobbyRooms}
                roomSnapshot={onlineSnap}
                resumableMatch={online.resumableMatch}
                errorMessage={online.errorMessage}
                errorMeta={online.errorMeta}
                onClearError={online.clearError}
                onQuickMatch={(tc) => online.quickMatch(tc)}
                onCreateRoom={(opts) => online.createRoom(opts)}
                onJoinRoom={(code, opts) => online.joinRoom(code, opts)}
                onResumeMatch={online.resumeMatch}
                onAbandonResumable={online.abandonResumableMatch}
                onRefreshLobby={online.refreshLobby}
                onSwitchGameWithRoom={onSwitchGameWithRoom}
                onLeaveRoom={online.leaveRoom}
                onBackOffline={() => setGameMode('ai')}
                onRetryConnection={online.retryConnect}
              />
            )}

            {/* Title Screen Modal Overlay (AI / Local 2P) */}
            {!isOnlineMode && gameState === 'title' && (
              <div
                role="region"
                aria-label="Màn hình bắt đầu Cờ Vua"
                className="absolute inset-0 flex flex-col items-center p-3 sm:p-5 mobile-ls:p-2 text-center overflow-y-auto overscroll-contain"
                style={{ backgroundColor: 'rgba(10, 15, 28, 0.88)' }}
              >
                <div className="w-full max-w-md my-auto space-y-2 sm:space-y-2.5 mobile-ls:space-y-1.5 text-white">
                  {/* Sculpted Staunton King & Queen Crest */}
                  <div className="flex flex-col items-center gap-0.5 sm:gap-1 mobile-ls:gap-0">
                    <svg
                      viewBox="0 0 132 58"
                      className="hidden sm:block w-28 h-12 mobile-ls:hidden"
                      aria-hidden="true"
                    >
                      <defs>
                        <linearGradient id="chessIvoryCrest" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#FFFDF7" />
                          <stop offset="100%" stopColor="#DFCAA6" />
                        </linearGradient>
                        <linearGradient id="chessObsidianCrest" x1="0%" y1="0%" x2="100%" y2="100%">
                          <stop offset="0%" stopColor="#434E61" />
                          <stop offset="100%" stopColor="#0D121B" />
                        </linearGradient>
                      </defs>
                      {/* White King medallion */}
                      <circle cx="44" cy="29" r="23" fill="url(#chessIvoryCrest)" stroke="#D97706" strokeWidth="2.4" />
                      <g transform="translate(26,11)">
                        <path d="M18 4v6M15.2 6.8h5.6" stroke="#1E293B" strokeWidth="1.9" strokeLinecap="round" />
                        <path d="M9 29h18l-1.8-5c3-5.2 1.2-10-3.2-11.2-1.8-.5-3.2.8-4 2-.8-1.2-2.2-2.5-4-2-4.4 1.2-6.2 6-3.2 11.2L9 29z" fill="#FCF9F2" stroke="#1E293B" strokeWidth="1.7" strokeLinejoin="round" />
                      </g>
                      {/* Black Queen medallion */}
                      <circle cx="88" cy="29" r="23" fill="url(#chessObsidianCrest)" stroke="#94A3B8" strokeWidth="2.4" />
                      <g transform="translate(70,11)">
                        <path d="M9 29h18l-1.8-4.5L28 13l-5 4.5L22 10l-4 5.5L14 10l-1 7.5L8 13l2.8 11.5L9 29z" fill="#1E2532" stroke="#E2E8F0" strokeWidth="1.5" strokeLinejoin="round" />
                        <circle cx="8" cy="11.5" r="1.2" fill="#E2E8F0" />
                        <circle cx="14" cy="8.5" r="1.2" fill="#E2E8F0" />
                        <circle cx="18" cy="7" r="1.3" fill="#E2E8F0" />
                        <circle cx="22" cy="8.5" r="1.2" fill="#E2E8F0" />
                        <circle cx="28" cy="11.5" r="1.2" fill="#E2E8F0" />
                      </g>
                    </svg>
                    <h2 className="font-display text-xl sm:text-3xl mobile-ls:text-base font-bold tracking-tight text-white">
                      Kỳ Đài Cờ Vua
                    </h2>
                    <p className="hidden sm:block mobile-ls:hidden text-xs text-slate-300">
                      Luật chuẩn FIDE · Đấu Online WebSocket, AI 10 cấp độ hoặc 2 người chơi
                    </p>
                  </div>

                  {/* Mode Selection */}
                  <div className="space-y-1 text-left mobile-ls:hidden">
                    <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-amber-300">
                      1. Chọn Chế Độ Chơi
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        data-testid="chess-mode-ai"
                        onClick={() => setGameMode('ai')}
                        className={`min-h-[34px] sm:min-h-[36px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          gameMode === 'ai'
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                            : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <Bot className="w-3.5 h-3.5 shrink-0" />
                        <span>Đấu AI</span>
                      </button>
                      <button
                        type="button"
                        data-testid="chess-mode-pvp"
                        onClick={() => setGameMode('pvp')}
                        className={`min-h-[34px] sm:min-h-[36px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all cursor-pointer ${
                          gameMode === 'pvp'
                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                            : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5 shrink-0" />
                        <span>2 Người</span>
                      </button>
                      <button
                        type="button"
                        data-testid="chess-mode-online"
                        onClick={() => {
                          clearAiTimer();
                          setGameMode('online');
                        }}
                        className="min-h-[34px] sm:min-h-[36px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs font-semibold inline-flex items-center justify-center gap-1 transition-all cursor-pointer bg-sky-600/90 hover:bg-sky-500 text-white border-sky-400"
                      >
                        <Globe className="w-3.5 h-3.5 shrink-0" />
                        <span>Online</span>
                      </button>
                    </div>
                  </div>

                  {/* Difficulty Selection (10 Levels — shown in AI mode) */}
                  {gameMode === 'ai' && (
                    <div className="space-y-1 text-left mobile-ls:hidden">
                      <div className="flex items-center justify-between gap-1.5">
                        <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-wider text-amber-300 truncate">
                          2. Chọn Cấp AI
                        </p>
                        <span className="text-[10px] sm:text-xs font-semibold text-amber-200 whitespace-nowrap">
                          {activeLevelInfo.badge} · {activeLevelInfo.name}
                        </span>
                      </div>
                      <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                        {CHESS_LEVELS.map((cfg) => (
                          <button
                            key={cfg.level}
                            type="button"
                            aria-label={`Chọn ${cfg.badge} ${cfg.name}`}
                            onClick={() => setDifficulty(cfg.level)}
                            className={`min-h-[30px] sm:min-h-[32px] py-1 rounded-lg border text-center transition-all cursor-pointer ${
                              difficulty === cfg.level
                                ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold shadow-sm'
                                : 'bg-slate-900/90 text-slate-200 border-slate-700 hover:border-slate-500'
                            }`}
                          >
                            <div className="text-[10px] sm:text-xs font-mono leading-tight whitespace-nowrap">
                              <span className="sm:inline hidden">Cấp </span>
                              <span className="sm:hidden">C</span>
                              {cfg.level}
                            </div>
                          </button>
                        ))}
                      </div>
                      <p className="hidden sm:block text-[11px] text-slate-300 bg-slate-900/80 border border-slate-700/80 rounded-lg px-2.5 py-1 leading-snug truncate">
                        <strong className="text-amber-300">{activeLevelInfo.name}:</strong>{' '}
                        {activeLevelInfo.summary}
                      </p>
                    </div>
                  )}

                  {/* Side Selection (in AI mode) */}
                  {gameMode === 'ai' && (
                    <div className="space-y-1 text-left">
                      <p className="text-[10px] sm:text-[11px] mobile-ls:hidden font-mono uppercase tracking-wider text-amber-300">
                        3. Chọn Phe Thi Đấu
                      </p>
                      <div className="grid grid-cols-2 gap-1.5 mobile-ls:gap-1">
                        <button
                          type="button"
                          onClick={() => setPlayerSide('white')}
                          className={`min-h-[34px] sm:min-h-[36px] mobile-ls:min-h-[28px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs mobile-ls:text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                            playerIsWhite
                              ? 'bg-[#FCF9F2] text-slate-950 border-amber-400'
                              : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          <span className="mobile-ls:hidden">Quân </span>Trắng <span className="hidden sm:inline mobile-ls:hidden">(Đi Trước)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlayerSide('black')}
                          className={`min-h-[34px] sm:min-h-[36px] mobile-ls:min-h-[28px] px-2 py-1 rounded-xl border text-[11px] sm:text-xs mobile-ls:text-[10px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
                            !playerIsWhite
                              ? 'bg-[#1E2430] text-white border-amber-400'
                              : 'bg-slate-900/90 text-slate-300 border-slate-700 hover:border-slate-500'
                          }`}
                        >
                          <span className="mobile-ls:hidden">Quân </span>Đen <span className="hidden sm:inline mobile-ls:hidden">(Đi Sau)</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {online.resumableMatch && (
                    <button
                      type="button"
                      data-testid="chess-title-resume-online-btn"
                      onClick={() => {
                        clearAiTimer();
                        markResumableAutoResume('chess', true);
                        setGameMode('online');
                      }}
                      className="w-full py-2 px-3 rounded-xl bg-emerald-600/90 hover:bg-emerald-500 border border-emerald-400 text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Tiếp Tục Ván Online Đang Dở (#{online.resumableMatch.roomCode} ·{' '}
                        {online.resumableMatch.moveCount} nước)
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    data-start="true"
                    onClick={() => startNewGame()}
                    className="w-full py-2 sm:py-2.5 mobile-ls:py-1.5 px-4 mobile-ls:px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm mobile-ls:text-xs inline-flex items-center justify-center gap-1.5 shadow-lg transition-transform active:scale-[0.98] cursor-pointer"
                  >
                    <Play className="w-4 h-4 mobile-ls:w-3.5 mobile-ls:h-3.5 fill-current shrink-0" />
                    <span className="mobile-ls:hidden">Bắt Đầu Ván Đấu</span>
                    <span className="hidden mobile-ls:inline">Bắt Đầu</span>
                  </button>

                  <p className="hidden mobile-ls:block text-[9.5px] text-slate-300/90 leading-tight">
                    Đổi chế độ &amp; cấp AI ở bảng bên phải →
                  </p>
                  <p className="hidden sm:block mobile-ls:hidden text-[10px] sm:text-[11px] text-slate-300/90">
                    Chạm hoặc kéo thả quân · Enter Bắt đầu · Z Đi lại · H Gợi ý
                  </p>
                </div>
              </div>
            )}

            {/* Pawn Promotion Modal Overlay */}
            {pendingPromotion && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Chọn quân phong cấp"
                className="ux-modal-backdrop absolute inset-0 flex flex-col items-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain"
                style={{ backgroundColor: 'rgba(10, 15, 28, 0.82)' }}
              >
                <div className="ux-modal-pop w-full max-w-xs my-auto rounded-2xl bg-[#111827] border border-amber-500/50 p-4 sm:p-5 mobile-ls:p-3 text-center space-y-2.5 sm:space-y-3 mobile-ls:space-y-2 text-white shadow-2xl">
                  <p className="text-xs font-mono uppercase tracking-widest text-amber-400">
                    Phong Cấp Tốt
                  </p>
                  <h3 className="font-display text-lg sm:text-xl mobile-ls:text-base font-bold">Chọn Quân Nâng Cấp</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {PROMOTION_OPTIONS.map((opt) => (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => {
                          if (isOnlineMode) {
                            const { from, to } = pendingPromotion;
                            setPendingPromotion(null);
                            setSelectedSquare(null);
                            setLegalTargets([]);
                            online.submitMove(from, to, opt.type);
                          } else {
                            commitMove(
                              position,
                              pendingPromotion.from,
                              pendingPromotion.to,
                              snapshots,
                              true,
                              opt.type
                            );
                          }
                        }}
                        className="min-h-[44px] py-2.5 px-3 mobile-ls:py-1.5 rounded-xl bg-slate-800 hover:bg-amber-500 hover:text-slate-950 border border-slate-700 font-semibold text-sm flex flex-col items-center gap-1 transition-colors cursor-pointer touch-manipulation"
                      >
                        <StauntonMiniIcon
                          type={opt.type}
                          side={sideToMove}
                          className="w-7 h-7 sm:w-8 sm:h-8"
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingPromotion(null)}
                    className="w-full min-h-[36px] py-1.5 text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Hủy (Esc)
                  </button>
                </div>
              </div>
            )}

            {/* Pause Modal Overlay */}
            {!isOnlineMode && gameState === 'paused' && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Trò chơi đang tạm dừng"
                className="ux-modal-backdrop absolute inset-0 flex flex-col items-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain"
                style={{ backgroundColor: 'rgba(10, 15, 28, 0.82)' }}
              >
                <div className="ux-modal-pop w-full max-w-xs my-auto rounded-2xl bg-[#111827] border border-slate-700 p-4 sm:p-6 mobile-ls:p-3 text-center space-y-3 sm:space-y-4 mobile-ls:space-y-2 text-white shadow-2xl">
                  <p className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
                    Tạm Dừng Ván Cờ
                  </p>
                  <h3 className="font-display text-xl sm:text-2xl mobile-ls:text-base font-bold">Đang Nghỉ Giữa Hiệp</h3>
                  <div className="grid grid-cols-2 gap-2 text-left bg-slate-900 rounded-xl p-2.5 sm:p-3 border border-slate-800">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Tổng Nước</div>
                      <div className="font-mono text-sm sm:text-base font-bold tabular-nums">
                        {moveHistory.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Thời Gian</div>
                      <div className="font-mono text-sm sm:text-base font-bold tabular-nums">
                        {formatDuration(elapsedSecondsRef.current)}
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1.5 sm:space-y-2 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setGameState('playing')}
                      className="w-full min-h-[42px] mobile-ls:min-h-[34px] py-2 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm cursor-pointer touch-manipulation"
                    >
                      Tiếp Tục Đánh (P)
                    </button>
                    <button
                      type="button"
                      onClick={() => startNewGame()}
                      className="w-full min-h-[42px] mobile-ls:min-h-[34px] py-2 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-xs sm:text-sm cursor-pointer touch-manipulation"
                    >
                      Chơi Lại Từ Đầu
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        clearAiTimer();
                        setGameState('title');
                      }}
                      className="w-full min-h-[34px] py-1.5 px-4 rounded-xl text-slate-300 hover:text-white text-xs cursor-pointer"
                    >
                      Về Màn Hình Cấu Hình
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Game Over / Victory Modal Overlay */}
            {effectiveGameState === 'gameover' && (
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Kết quả ván Cờ Vua"
                className="ux-modal-backdrop absolute inset-0 flex flex-col items-center p-2.5 sm:p-5 overflow-y-auto overscroll-contain"
                style={{ backgroundColor: 'rgba(10, 15, 28, 0.85)' }}
              >
                <div className="ux-modal-pop w-full max-w-sm my-auto rounded-2xl bg-[#111827] border border-amber-500/40 p-4 sm:p-6 mobile-ls:p-3 text-center space-y-3 sm:space-y-4 mobile-ls:space-y-2 text-white shadow-2xl">
                  <div className="mx-auto w-10 h-10 sm:w-12 sm:h-12 mobile-ls:hidden rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center">
                    <Trophy className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="space-y-0.5 sm:space-y-1">
                    <h3 className="font-display text-xl sm:text-3xl mobile-ls:text-base font-bold text-white">
                      {resultHeadline}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-300">{resultSubtext}</p>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-slate-900 rounded-xl p-3 border border-slate-800 text-center">
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Số Nước</div>
                      <div className="font-mono text-base font-bold tabular-nums">
                        {activeMoveHistory.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Thời Gian</div>
                      <div className="font-mono text-base font-bold tabular-nums">
                        {formatDuration(elapsedSecondsRef.current)}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-400">Quân Ăn</div>
                      <div className="font-mono text-base font-bold tabular-nums">
                        {capturedStats.bottomCaptured.length}
                      </div>
                    </div>
                  </div>

                  {isOnlineMode && onlineSnap ? (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      {isOnlinePlayer &&
                        !onlineSnap.players.white?.left &&
                        !onlineSnap.players.black?.left && (
                          <button
                            type="button"
                            disabled={onlineSnap.rematchRequests.includes(onlineSeat)}
                            onClick={online.requestRematch}
                            className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-65 text-slate-950 font-bold text-sm cursor-pointer"
                          >
                            {onlineSnap.rematchRequests.includes(onlineSeat)
                              ? 'Đang Chờ Đấu Lại...'
                              : 'Đấu Lại (Đổi Phe)'}
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={online.leaveRoom}
                        className="flex-1 py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
                      >
                        Về Sảnh Online
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <button
                        type="button"
                        data-start="true"
                        onClick={() => startNewGame()}
                        className="flex-1 py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
                      >
                        Chơi Ván Mới
                      </button>
                      <button
                        type="button"
                        onClick={() => setGameState('title')}
                        className="py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm cursor-pointer"
                      >
                        Đổi Chế Độ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Compact Player Strip */}
          <div className="w-full max-w-[min(100%,calc((100dvh-295px)*1))] sm:max-w-[520px] mobile-ls:max-w-[360px] flex items-center justify-between gap-2 px-2.5 py-1.5 sm:px-3 sm:py-2 mobile-ls:px-2 mobile-ls:py-1 rounded-xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-white dark:bg-[#0B1222]">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <div
                aria-hidden="true"
                className={`w-6 h-6 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border-2 shrink-0 ${
                  bottomSide === 'white'
                    ? 'bg-[#FCF9F2] border-[#C9A86B]'
                    : 'bg-[#1E2430] border-[#475569]'
                }`}
              >
                <StauntonMiniIcon type="K" side={bottomSide} className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-semibold text-[#070B14] dark:text-[#F1F5F9] truncate">
                  {getPlayerLabel(bottomSide)}
                </p>
                <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate mobile-ls:hidden">
                  {isOnlineMode && online.pendingMove
                    ? 'Đang gửi nước đi...'
                    : effectiveGameState === 'playing' && sideToMove === bottomSide
                    ? 'Đến lượt đi'
                    : `Đã ăn ${capturedStats.bottomCaptured.length} quân${
                        capturedStats.bottomDelta !== 0
                          ? ` (${capturedStats.bottomDelta > 0 ? `+${capturedStats.bottomDelta}` : capturedStats.bottomDelta}đ)`
                          : ''
                      }`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {inCheckSide === bottomSide && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-red-600 text-white text-[11px] font-bold">
                  <ShieldAlert className="w-3.5 h-3.5" />
                  Chiếu Tướng!
                </span>
              )}
              {isOnlineMode && online.displayClocksMs && (
                <span
                  className={`font-mono text-xs sm:text-sm font-bold tabular-nums px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg ${
                    sideToMove === bottomSide && effectiveGameState === 'playing'
                      ? (online.displayClocksMs[bottomSide] ?? 0) <= 30_000
                        ? 'bg-rose-600 text-white animate-pulse'
                        : 'bg-emerald-600 text-white'
                      : 'bg-[#F1F5F9] dark:bg-[#13203A] text-[#070B14] dark:text-[#E2E8F0]'
                  }`}
                >
                  {formatClockMs(online.displayClocksMs[bottomSide] ?? 0)}
                </span>
              )}
              <span
                className={`text-[11px] sm:text-xs font-semibold px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg whitespace-nowrap ${
                  sideToMove === bottomSide && effectiveGameState === 'playing'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-[#F1F5F9] dark:bg-[#13203A] text-[#475569] dark:text-[#94A3B8]'
                }`}
              >
                {effectiveGameState === 'title'
                  ? 'Chờ Bắt Đầu'
                  : sideToMove === bottomSide
                  ? isOnlineMode
                    ? onlineSeat === bottomSide
                      ? 'Lượt Của Bạn'
                      : 'Lượt Đối Thủ'
                    : gameMode === 'ai' && bottomSide === playerSide
                    ? 'Lượt Của Bạn'
                    : 'Lượt Đi'
                  : gameMode === 'ai'
                  ? 'Lượt Máy AI'
                  : 'Đợi Đối Thủ'}
              </span>
            </div>
          </div>

          {/* Mobile Portrait Thumb-Zone Quick Command Dock (Hidden on Desktop lg+ and Mobile Landscape) */}
          <div
            data-testid="chess-mobile-thumb-dock"
            className="lg:hidden mobile-ls:hidden w-full max-w-[520px] space-y-2 pt-0.5"
          >
            {/* Row 1: Quick Mode Switch + Compact AI Level Stepper */}
            <div className="flex flex-wrap items-center gap-1.5">
              <div className="flex-1 min-w-[205px] grid grid-cols-3 gap-1 p-1 rounded-xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-white dark:bg-[#0B1222]">
                <button
                  type="button"
                  onClick={() => {
                    if (gameMode !== 'ai') {
                      if (isOnlineMode && onlineSnap) online.suspendMatch();
                      setGameMode('ai');
                      startNewGame(playerSide, 'ai');
                    }
                  }}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer touch-manipulation ${
                    gameMode === 'ai'
                      ? 'bg-[#121A15] text-white dark:bg-[#169C68]'
                      : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  <Bot className="w-3.5 h-3.5 shrink-0" />
                  Đấu AI
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (gameMode !== 'pvp') {
                      if (isOnlineMode && onlineSnap) online.suspendMatch();
                      setGameMode('pvp');
                      startNewGame(playerSide, 'pvp');
                    }
                  }}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer touch-manipulation ${
                    gameMode === 'pvp'
                      ? 'bg-[#121A15] text-white dark:bg-[#169C68]'
                      : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 shrink-0" />
                  2 Người
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!isOnlineMode) {
                      clearAiTimer();
                      setGameMode('online');
                    }
                  }}
                  className={`min-h-[38px] px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer touch-manipulation ${
                    isOnlineMode
                      ? 'bg-[#121A15] text-white dark:bg-[#169C68]'
                      : 'text-[#475569] dark:text-[#CBD5E1]'
                  }`}
                >
                  <Globe className="w-3.5 h-3.5 shrink-0" />
                  Online
                </button>
              </div>

              {gameMode === 'ai' && (
                <div
                  role="group"
                  aria-label="Điều chỉnh cấp độ AI nhanh"
                  className="inline-flex items-center p-1 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] shrink-0"
                >
                  <button
                    type="button"
                    aria-label="Giảm cấp độ AI"
                    disabled={difficulty <= 1}
                    onClick={() => setDifficulty((prev) => Math.max(1, prev - 1) as ChessDifficulty)}
                    className="min-w-[36px] min-h-[38px] rounded-lg inline-flex items-center justify-center text-[#070B14] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#13203A] disabled:opacity-35 cursor-pointer touch-manipulation"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-2 font-mono text-xs font-bold tabular-nums text-[#169C68] dark:text-[#5CE2AE] whitespace-nowrap">
                    AI C{difficulty}
                  </span>
                  <button
                    type="button"
                    aria-label="Tăng cấp độ AI"
                    disabled={difficulty >= 10}
                    onClick={() => setDifficulty((prev) => Math.min(10, prev + 1) as ChessDifficulty)}
                    className="min-w-[36px] min-h-[38px] rounded-lg inline-flex items-center justify-center text-[#070B14] dark:text-[#F1F5F9] hover:bg-[#F1F5F9] dark:hover:bg-[#13203A] disabled:opacity-35 cursor-pointer touch-manipulation"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            {/* Urgent Online Draw Offer Banner in Thumb Zone */}
            {isOnlineMode &&
              onlineSnap &&
              onlineSnap.status === 'playing' &&
              isOnlinePlayer &&
              onlineSnap.drawOfferBy !== null &&
              onlineSnap.drawOfferBy !== onlineSeat && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 p-2.5 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-amber-900 dark:text-amber-200">
                    Đối thủ cầu hòa
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => online.respondDraw(true)}
                      className="min-h-[36px] px-3 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer touch-manipulation"
                    >
                      Đồng Ý
                    </button>
                    <button
                      type="button"
                      onClick={() => online.respondDraw(false)}
                      className="min-h-[36px] px-3 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer touch-manipulation"
                    >
                      Từ Chối
                    </button>
                  </div>
                </div>
              )}

            {/* Row 2: 44px Thumb Action Strip */}
            {isOnlineMode ? (
              onlineSnap && (
                <div className="grid grid-cols-4 gap-1.5">
                  {onlineSnap.status === 'finished' && isOnlinePlayer ? (
                    <button
                      type="button"
                      disabled={onlineSnap.rematchRequests.includes(onlineSeat)}
                      onClick={online.requestRematch}
                      className="col-span-2 min-h-[44px] px-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 disabled:opacity-60 whitespace-nowrap cursor-pointer touch-manipulation"
                    >
                      <RotateCcw className="w-4 h-4 shrink-0" />
                      {onlineSnap.rematchRequests.includes(onlineSeat) ? 'Chờ Đấu Lại' : 'Đấu Lại'}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={!isOnlinePlayer || onlineSnap.status !== 'playing' || onlineSnap.drawOfferBy === onlineSeat}
                        onClick={online.offerDraw}
                        className="min-h-[44px] px-2 rounded-xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-white dark:bg-[#0B1222] disabled:opacity-45 text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                      >
                        <Handshake className="w-4 h-4 text-amber-500 shrink-0" />
                        Cầu Hòa
                      </button>
                      <button
                        type="button"
                        disabled={!isOnlinePlayer || onlineSnap.status !== 'playing'}
                        onClick={() => {
                          if (!confirmMobileResign) {
                            setConfirmMobileResign(true);
                            return;
                          }
                          setConfirmMobileResign(false);
                          online.resign();
                        }}
                        className={`min-h-[44px] px-2 rounded-xl border disabled:opacity-45 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation transition-colors ${
                          confirmMobileResign
                            ? 'border-rose-500 bg-rose-600 text-white font-bold animate-pulse'
                            : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        <Flag className="w-4 h-4 shrink-0" />
                        {confirmMobileResign ? 'Chắc chắn?' : 'Xin Thua'}
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      document
                        .getElementById('online-chat-section-chess')
                        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className="min-h-[44px] px-2 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                  >
                    <MessageSquare className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE] shrink-0" />
                    Chat{onlineSnap.chat.length > 0 ? ` (${onlineSnap.chat.length})` : ''}
                  </button>
                  <button
                    type="button"
                    onClick={
                      onlineSnap.status === 'playing' && isOnlinePlayer
                        ? online.suspendMatch
                        : online.leaveRoom
                    }
                    className="min-h-[44px] px-2 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                  >
                    <LogOut className="w-4 h-4 shrink-0" />
                    {onlineSnap.status === 'playing' && isOnlinePlayer ? 'Tạm Rời' : 'Rời'}
                  </button>
                </div>
              )
            ) : (
              <div className="grid grid-cols-4 gap-1.5">
                <button
                  type="button"
                  onClick={handleUndoMove}
                  disabled={snapshots.length <= 1 || gameState === 'title'}
                  className="min-h-[44px] px-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] disabled:opacity-45 text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  <Undo2 className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE] shrink-0" />
                  <span>Đi Lại</span>
                </button>
                <button
                  type="button"
                  onClick={handleShowHint}
                  disabled={!isHumanTurn}
                  className="min-h-[44px] px-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] disabled:opacity-45 text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>Gợi Ý</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (gameState === 'playing') {
                      clearAiTimer();
                      setGameState('paused');
                    } else if (gameState === 'paused') {
                      setGameState('playing');
                    }
                  }}
                  disabled={gameState !== 'playing' && gameState !== 'paused'}
                  className="min-h-[44px] px-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] disabled:opacity-45 text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  {gameState === 'paused' ? (
                    <>
                      <Play className="w-4 h-4 text-emerald-500 shrink-0" />
                      <span>Tiếp</span>
                    </>
                  ) : (
                    <>
                      <Pause className="w-4 h-4 text-[#475569] dark:text-[#94A3B8] shrink-0" />
                      <span>Tạm Dừng</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => startNewGame()}
                  className="min-h-[44px] px-1.5 rounded-xl bg-[#121A15] dark:bg-[#169C68] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer touch-manipulation"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" />
                  <span>Ván Mới</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Right Side Control Dock & Live Match Log */}
        <aside className="lg:col-span-5 xl:col-span-5 space-y-3 sm:space-y-4 mobile-ls:max-h-[calc(100dvh-100px)] mobile-ls:overflow-y-auto mobile-ls:pr-1 mobile-ls:space-y-2">
          {/* Action Toolbar */}
          <div className="rounded-2xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] p-3.5 sm:p-5 mobile-ls:p-2.5 space-y-3 sm:space-y-4 mobile-ls:space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs sm:text-sm font-bold uppercase tracking-wider text-[#070B14] dark:text-[#F1F5F9] whitespace-nowrap truncate">
                Bảng Điều Khiển Ván Đấu
              </h2>
              <span className="font-mono text-xs tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap shrink-0">
                Nước #{activeMoveHistory.length}
              </span>
            </div>

            {/* Mode Quick Switch (Hidden on Portrait Mobile where Thumb Dock sits above) */}
            <div className="hidden lg:grid mobile-ls:grid grid-cols-3 gap-1.5" role="group" aria-label="Chuyển chế độ chơi">
              <button
                type="button"
                onClick={() => {
                  if (gameMode !== 'ai') {
                    if (isOnlineMode && onlineSnap) online.suspendMatch();
                    setGameMode('ai');
                    startNewGame(playerSide, 'ai');
                  }
                }}
                className={`min-h-[38px] mobile-ls:min-h-[34px] px-2 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  gameMode === 'ai'
                    ? 'bg-[#121A15] text-white border-[#121A15] dark:bg-[#169C68] dark:border-[#5CE2AE]'
                    : 'bg-[#F8FAFC] dark:bg-[#111C33] text-[#475569] dark:text-[#CBD5E1] border-[#DCE6D8] dark:border-[#1E3B2E]'
                }`}
              >
                <Bot className="w-3.5 h-3.5 shrink-0" />
                Đấu AI
              </button>
              <button
                type="button"
                onClick={() => {
                  if (gameMode !== 'pvp') {
                    if (isOnlineMode && onlineSnap) online.suspendMatch();
                    setGameMode('pvp');
                    startNewGame(playerSide, 'pvp');
                  }
                }}
                className={`min-h-[38px] mobile-ls:min-h-[34px] px-2 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  gameMode === 'pvp'
                    ? 'bg-[#121A15] text-white border-[#121A15] dark:bg-[#169C68] dark:border-[#5CE2AE]'
                    : 'bg-[#F8FAFC] dark:bg-[#111C33] text-[#475569] dark:text-[#CBD5E1] border-[#DCE6D8] dark:border-[#1E3B2E]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                2 Người
              </button>
              <button
                type="button"
                data-testid="chess-sidebar-mode-online"
                onClick={() => {
                  if (!isOnlineMode) {
                    clearAiTimer();
                    setGameMode('online');
                  }
                }}
                className={`min-h-[38px] mobile-ls:min-h-[34px] px-2 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap transition-colors cursor-pointer ${
                  isOnlineMode
                    ? 'bg-[#121A15] text-white border-[#121A15] dark:bg-[#169C68] dark:border-[#5CE2AE]'
                    : 'bg-[#F8FAFC] dark:bg-[#111C33] text-[#475569] dark:text-[#CBD5E1] border-[#DCE6D8] dark:border-[#1E3B2E]'
                }`}
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                Online
              </button>
            </div>

            {!isOnlineMode && online.resumableMatch && (
              <div className="rounded-xl border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 p-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300 truncate">
                    Ván Online Đang Dở (#{online.resumableMatch.roomCode})
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-200/80 truncate">
                    {online.resumableMatch.opponentName ?? 'Đối thủ'} · {online.resumableMatch.moveCount} nước
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    clearAiTimer();
                    markResumableAutoResume('chess', true);
                    setGameMode('online');
                  }}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold shrink-0 cursor-pointer"
                >
                  Đánh Tiếp
                </button>
              </div>
            )}

            {isOnlineMode ? (
              onlineSnap ? (
                <OnlineMatchSidebarPanel
                  gameType="chess"
                  connectionStatus={online.connectionStatus}
                  roomSnapshot={onlineSnap}
                  clockNowMs={online.clockNowMs}
                  errorMessage={online.errorMessage}
                  onClearError={online.clearError}
                  onResign={online.resign}
                  onOfferDraw={online.offerDraw}
                  onRespondDraw={online.respondDraw}
                  onRequestRematch={online.requestRematch}
                  onClaimDisconnectOutcome={online.claimDisconnectOutcome}
                  onSuspendMatch={online.suspendMatch}
                  onLeaveRoom={online.leaveRoom}
                  onSendChat={online.sendChat}
                />
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] bg-[#F8FAFC] dark:bg-[#111C33] rounded-xl p-3 border border-[#DCE6D8] dark:border-[#1E3B2E]">
                  Tạo phòng, bấm <strong>Ghép Nhanh</strong> hoặc nhập mã phòng ngay trên khung bàn cờ để thi đấu Cờ Vua trực tuyến.
                </p>
              )
            ) : (
              <>
                {/* 44px+ Tactile Controls Grid (Hidden on Portrait Mobile where Thumb Dock sits above) */}
                <div className="hidden lg:grid mobile-ls:grid grid-cols-2 gap-2.5 mobile-ls:gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndoMove}
                    disabled={snapshots.length <= 1 || gameState === 'title'}
                    className="min-h-[44px] mobile-ls:min-h-[38px] px-3 mobile-ls:px-2 py-2 mobile-ls:py-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F8FAFC] dark:bg-[#111C33] hover:border-[#169C68] dark:hover:border-[#5CE2AE] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm mobile-ls:text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-2 mobile-ls:gap-1 transition-colors cursor-pointer"
                  >
                    <Undo2 className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE]" />
                    Đi Lại (Z)
                  </button>

                  <button
                    type="button"
                    onClick={handleShowHint}
                    disabled={!isHumanTurn}
                    className="min-h-[44px] mobile-ls:min-h-[38px] px-3 mobile-ls:px-2 py-2 mobile-ls:py-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F8FAFC] dark:bg-[#111C33] hover:border-[#169C68] dark:hover:border-[#5CE2AE] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm mobile-ls:text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-2 mobile-ls:gap-1 transition-colors cursor-pointer"
                  >
                    <Lightbulb className="w-4 h-4 text-amber-500" />
                    Gợi Ý (H)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (gameState === 'playing') {
                        clearAiTimer();
                        setGameState('paused');
                      } else if (gameState === 'paused') {
                        setGameState('playing');
                      }
                    }}
                    disabled={gameState !== 'playing' && gameState !== 'paused'}
                    className="min-h-[44px] mobile-ls:min-h-[38px] px-3 mobile-ls:px-2 py-2 mobile-ls:py-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F8FAFC] dark:bg-[#111C33] hover:border-[#169C68] dark:hover:border-[#5CE2AE] disabled:opacity-45 disabled:cursor-not-allowed text-xs sm:text-sm mobile-ls:text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center justify-center gap-2 mobile-ls:gap-1 transition-colors cursor-pointer"
                  >
                    {gameState === 'paused' ? (
                      <>
                        <Play className="w-4 h-4 text-emerald-500" />
                        Tiếp Tục
                      </>
                    ) : (
                      <>
                        <Pause className="w-4 h-4 text-[#475569] dark:text-[#94A3B8]" />
                        Tạm Dừng
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => startNewGame()}
                    className="min-h-[44px] mobile-ls:min-h-[38px] px-3 mobile-ls:px-2 py-2 mobile-ls:py-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#121A15] hover:bg-[#1C2A22] dark:bg-[#169C68] dark:hover:bg-[#0D7B52] text-white text-xs sm:text-sm mobile-ls:text-xs font-semibold inline-flex items-center justify-center gap-2 mobile-ls:gap-1 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Ván Mới (R)
                  </button>
                </div>

                {/* Quick 10-Level AI Selector + Resign during play */}
                <div className="pt-2.5 border-t border-[#DCE6D8] dark:border-[#1E3B2E] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#070B14] dark:text-[#F1F5F9]">
                      {gameMode === 'ai' ? (
                        <>
                          Trình độ AI:{' '}
                          <span className="text-[#169C68] dark:text-[#5CE2AE]">
                            {activeLevelInfo.badge} · {activeLevelInfo.name}
                          </span>
                        </>
                      ) : (
                        'Chế độ 2 Người Chơi (Pass & Play)'
                      )}
                    </span>
                    {gameState === 'playing' && (
                      <button
                        type="button"
                        onClick={handleResign}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        Xin Thua
                      </button>
                    )}
                  </div>

                  {gameMode === 'ai' && (
                    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Điều chỉnh nhanh cấp độ AI từ 1 đến 10">
                      {CHESS_LEVELS.map((cfg) => (
                        <button
                          key={cfg.level}
                          type="button"
                          title={`${cfg.badge} · ${cfg.name}`}
                          aria-label={`Đổi độ khó ${cfg.badge} ${cfg.name}`}
                          onClick={() => setDifficulty(cfg.level)}
                          className={`min-h-[40px] mobile-ls:min-h-[34px] py-1.5 mobile-ls:py-1 rounded-lg text-xs font-mono font-semibold transition-colors cursor-pointer ${
                            difficulty === cfg.level
                              ? 'bg-[#169C68] text-white shadow-sm'
                              : chessProfile.clearedAiLevels.includes(cfg.level)
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/40'
                              : 'bg-[#F1F5F9] dark:bg-[#13203A] text-[#475569] dark:text-[#94A3B8] hover:text-[#070B14] dark:hover:text-white'
                          }`}
                        >
                          {cfg.level}{chessProfile.clearedAiLevels.includes(cfg.level) ? '✓' : ''}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Offline Time Control & ELO & Puzzles */}
                  <div className="pt-2 border-t border-[#DCE6D8] dark:border-[#1E3B2E] space-y-2 text-[11px]">
                    <div className="flex items-center justify-between gap-2 font-mono">
                      <span className="font-bold text-[#169C68] dark:text-[#5CE2AE]" data-testid="chess-elo-badge">
                        ELO {chessProfile.elo}
                        {lastEloDelta !== null ? ` (${lastEloDelta >= 0 ? `+${lastEloDelta}` : lastEloDelta})` : ''}
                      </span>
                      <span className="text-[#64748B] dark:text-[#94A3B8]">
                        Chuỗi {chessProfile.streak} · Hạ {chessProfile.clearedAiLevels.length}/10 AI
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {OFFLINE_CHESS_TIME_CONTROLS.map((tc) => (
                        <button
                          key={tc.id}
                          type="button"
                          onClick={() => {
                            setTimeControlId(tc.id);
                            setOfflineClocksMs({ white: tc.baseMs, black: tc.baseMs });
                          }}
                          className={`min-h-[28px] px-2 rounded-md font-mono font-bold border cursor-pointer ${
                            timeControlId === tc.id
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-[#F1F5F9] dark:bg-[#13203A] text-[#475569] dark:text-[#94A3B8] border-transparent'
                          }`}
                        >
                          {tc.label}
                        </button>
                      ))}
                      <button
                        type="button"
                        data-testid="chess-puzzles-btn"
                        onClick={() => setShowPuzzleModal(true)}
                        className="ml-auto min-h-[28px] px-2.5 rounded-md bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-300 font-bold cursor-pointer"
                      >
                        Cờ Thế ({solvedPuzzleIds.length}/{CHESS_PUZZLES.length})
                      </button>
                    </div>
                    {timeControlId !== 'unlimited' && activePuzzleIdx === null && (
                      <div className="flex items-center justify-between gap-2 font-mono font-bold px-2 py-1 rounded-lg bg-[#F1F5F9] dark:bg-[#13203A]">
                        <span>Trắng: {formatClockMs(offlineClocksMs.white)}</span>
                        <span className="text-sky-600 dark:text-sky-300">Đen: {formatClockMs(offlineClocksMs.black)}</span>
                      </div>
                    )}
                    {puzzleMessage && (
                      <div className="rounded-lg bg-amber-500/15 border border-amber-400/35 px-2.5 py-1.5 text-amber-800 dark:text-amber-200 font-medium flex items-center justify-between gap-2">
                        <span>{puzzleMessage}</span>
                        {activePuzzleIdx !== null && (
                          <button
                            type="button"
                            onClick={() => startChessPuzzle((activePuzzleIdx + 1) % CHESS_PUZZLES.length)}
                            className="underline font-bold shrink-0 cursor-pointer"
                          >
                            Thế kế →
                          </button>
                        )}
                      </div>
                    )}
                    {hintThinking && (
                      <p className="text-[11px] font-mono text-sky-600 dark:text-sky-300">
                        Đang tính gợi ý...
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Post-Move Learning Coach (Fair-Play Locked Online) */}
          <BoardMoveCoachPanel
            game="chess"
            enabled={coachEnabled}
            onToggleEnabled={toggleCoachEnabled}
            isOnlineActive={isOnlineMode}
            analyzing={coachAnalyzing}
            reviews={coachReviews}
            firstSideLabel="Trắng"
            secondSideLabel="Đen"
            canRetry={snapshots.length > 1 && activePuzzleIdx === null}
            onRetryMove={handleUndoMove}
          />

          {/* Captured Pieces & SAN Move History */}
          <div className="rounded-2xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-white dark:bg-[#0B1222] p-4 sm:p-5 mobile-ls:p-2.5 space-y-3 mobile-ls:space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-[#070B14] dark:text-[#F1F5F9] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#169C68] dark:text-[#5CE2AE]" />
                Biên Bản Nước Đi
              </h3>
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                {selectedSquare && board[selectedSquare.row][selectedSquare.col]
                  ? `Đang chọn: ${
                      PIECE_DISPLAY_INFO[board[selectedSquare.row][selectedSquare.col]!.side][
                        board[selectedSquare.row][selectedSquare.col]!.type
                      ].viName
                    } (${legalTargets.length} ô đi)`
                  : 'Chọn quân để xem nước hợp lệ'}
              </span>
            </div>

            {(capturedStats.whiteCaptured.length > 0 || capturedStats.blackCaptured.length > 0) && (
              <div className="grid grid-cols-2 gap-2 text-xs p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#111C33]">
                <div>
                  <div className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    Trắng đã ăn ({capturedStats.whiteCaptured.length}):
                  </div>
                  <div className="flex flex-wrap gap-1 items-center">
                    {capturedStats.whiteCaptured.length > 0 ? (
                      capturedStats.whiteCaptured.map((p, idx) => (
                        <span
                          key={`${p.id}-${idx}`}
                          title={PIECE_DISPLAY_INFO[p.side][p.type].viName}
                          className="w-6 h-6 rounded-md bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
                        >
                          <StauntonMiniIcon type={p.type} side={p.side} className="w-4 h-4" />
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-sans text-[#94A3B8]">Chưa có</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-semibold text-[#475569] dark:text-[#94A3B8] mb-1.5">
                    Đen đã ăn ({capturedStats.blackCaptured.length}):
                  </div>
                  <div className="flex flex-wrap gap-1 items-center">
                    {capturedStats.blackCaptured.length > 0 ? (
                      capturedStats.blackCaptured.map((p, idx) => (
                        <span
                          key={`${p.id}-${idx}`}
                          title={PIECE_DISPLAY_INFO[p.side][p.type].viName}
                          className="w-6 h-6 rounded-md bg-white/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 inline-flex items-center justify-center"
                        >
                          <StauntonMiniIcon type={p.type} side={p.side} className="w-4 h-4" />
                        </span>
                      ))
                    ) : (
                      <span className="text-xs font-sans text-[#94A3B8]">Chưa có</span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {!isOnlineMode && reviewPlyIndex !== null && (
              <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/15 border border-amber-400/40 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
                <span>Đang xem nước #{reviewPlyIndex}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setReviewPlyIndex((i) => Math.max(0, (i ?? 0) - 1))}
                    className="px-1.5 py-0.5 rounded bg-white/60 dark:bg-slate-800 cursor-pointer"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReviewPlyIndex((i) =>
                        i === null || i >= snapshots.length - 1 ? null : i + 1
                      )
                    }
                    className="px-1.5 py-0.5 rounded bg-white/60 dark:bg-slate-800 cursor-pointer"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    onClick={() => setReviewPlyIndex(null)}
                    className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 font-bold cursor-pointer"
                  >
                    Hiện tại
                  </button>
                </div>
              </div>
            )}
            <div className="max-h-56 mobile-ls:max-h-28 overflow-y-auto pr-1 space-y-1 text-xs">
              {movePairs.length === 0 ? (
                <p className="py-6 text-center text-[#64748B] dark:text-[#94A3B8]">
                  Chưa có nước đi nào. Quân Trắng luôn đi trước theo luật Cờ Vua.
                </p>
              ) : (
                <div className="space-y-1">
                  {movePairs.map((pair) => {
                    const whitePly = pair.moveNumber * 2 - 1;
                    const blackPly = pair.moveNumber * 2;
                    return (
                      <div
                        key={pair.moveNumber}
                        className="grid grid-cols-[34px_1fr_1fr] items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] dark:bg-[#111C33]"
                      >
                        <span className="font-mono text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                          {pair.moveNumber}.
                        </span>
                        <button
                          type="button"
                          disabled={!pair.white}
                          onClick={() => {
                            if (!isOnlineMode && pair.white && snapshots[whitePly]) {
                              setReviewPlyIndex(whitePly === snapshots.length - 1 ? null : whitePly);
                            }
                          }}
                          className={`text-left font-mono font-semibold truncate rounded px-1 py-0.5 cursor-pointer ${
                            reviewPlyIndex === whitePly
                              ? 'bg-amber-500/30 text-amber-800 dark:text-amber-200'
                              : 'text-[#070B14] dark:text-slate-100 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {pair.white?.notation ?? ''}
                        </button>
                        <button
                          type="button"
                          disabled={!pair.black}
                          onClick={() => {
                            if (!isOnlineMode && pair.black && snapshots[blackPly]) {
                              setReviewPlyIndex(blackPly === snapshots.length - 1 ? null : blackPly);
                            }
                          }}
                          className={`text-left font-mono font-semibold truncate rounded px-1 py-0.5 cursor-pointer ${
                            reviewPlyIndex === blackPly
                              ? 'bg-amber-500/30 text-amber-800 dark:text-amber-200'
                              : 'text-[#334155] dark:text-sky-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                          }`}
                        >
                          {pair.black?.notation ?? ''}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Concise Rules Guide Card */}
          <div className="rounded-2xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-[#F8FAFC] dark:bg-[#0B1222] p-4 text-xs text-[#475569] dark:text-[#94A3B8] space-y-1.5">
            <p className="font-semibold text-[#070B14] dark:text-[#F1F5F9]">
              Luật Chuẩn FIDE &amp; Đa Chế Độ
            </p>
            <p>
              Hỗ trợ đầy đủ <strong>Nhập thành (O-O / O-O-O)</strong>,{' '}
              <strong>Bắt tốt qua đường (En Passant)</strong>,{' '}
              <strong>Phong cấp 4 quân (Hậu/Xe/Tượng/Mã)</strong>, hòa lặp 3 lần &amp; Pat. Chơi{' '}
              <strong>Online WebSocket</strong>, <strong>Đấu AI 10 cấp</strong> hoặc{' '}
              <strong>2 Người Chơi</strong> mượt mà trên mọi thiết bị.
            </p>
          </div>
        </aside>
      </div>
      {showPuzzleModal && (
        <BoardPuzzleModal
          title="Cờ Thế · Chiếu Bí 1 Nước (FIDE)"
          subtitle="Chọn thế cờ kinh điển để rèn phản xạ chiến thuật."
          puzzles={CHESS_PUZZLES}
          solvedIds={solvedPuzzleIds}
          onStartPuzzle={startChessPuzzle}
          onClose={() => setShowPuzzleModal(false)}
        />
      )}
    </section>
  );
}
