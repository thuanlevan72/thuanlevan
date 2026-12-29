import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  Flag,
  Globe,
  Lightbulb,
  Palette,
  RefreshCw,
  SkipForward,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useOnlineBoardMatch } from '../hooks/useOnlineBoardMatch.ts';
import {
  computeGoGeometry,
  GO_THEMES,
  type GoRenderParticle,
  type GoShockwave,
  type GoThemeId,
  hitTestGoIntersection,
  renderGoBoard,
} from '../utils/goCanvasRenderer.ts';
import {
  loadGameHubProfile,
  recordBoardMatchResult,
} from '../utils/gameHubProfile.ts';
import {
  createInitialGoState,
  estimateLiveTerritory,
  executeGoMove,
  executeGoPass,
  findAtariGroups,
  findBestGoMove,
  getGroupAndLiberties,
  GO_LEVELS,
  type GoBoardSize,
  type GoCoord,
  type GoDifficulty,
  type GoGameMode,
  type GoGameState,
  type GoSide,
  isLegalGoMove,
  scoreGoBoard,
} from '../utils/goEngine.ts';
import {
  formatClockMs,
  type OnlineBoardGameType,
} from '../utils/onlineBoardProtocol.ts';
import {
  OnlineBoardLobbyOverlay,
  OnlineMatchSidebarPanel,
} from './OnlineBoardPanel.tsx';
import { BoardMoveCoachPanel } from './BoardMoveCoachPanel.tsx';
import {
  analyzeGoMove,
  type MoveCoachReview,
} from '../utils/boardMoveCoach.ts';

const COACH_ENABLED_STORAGE_KEY = 'thuan_board_coach_enabled_v1';

interface GoGameSectionProps {
  onBackHub?: () => void;
  initialOnlineRoomCode?: string | null;
  onSwitchOnlineGame?: (targetGame: OnlineBoardGameType, roomCode: string) => void;
}

let sharedGoAudioCtx: AudioContext | null = null;
function getGoAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedGoAudioCtx || sharedGoAudioCtx.state === 'closed') {
    sharedGoAudioCtx = new AudioCtx();
  }
  if (sharedGoAudioCtx.state === 'suspended') {
    void sharedGoAudioCtx.resume().catch(() => {});
  }
  return sharedGoAudioCtx;
}

function playGoSound(kind: 'stone' | 'capture' | 'pass' | 'win' | 'error', muted: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const ctx = getGoAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'stone') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(160, now + 0.065);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (kind === 'capture') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.11);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.start(now);
      osc.stop(now + 0.17);
    } else if (kind === 'pass') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.12);
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.09);
      osc.frequency.setValueAtTime(659, now + 0.18);
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.start(now);
      osc.stop(now + 0.44);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(160, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } catch {
    // Audio blocked
  }
}

export default function GoGameSection({
  onBackHub,
  initialOnlineRoomCode = null,
  onSwitchOnlineGame,
}: GoGameSectionProps) {
  const [boardSize, setBoardSize] = useState<GoBoardSize>(9);
  const [mode, setMode] = useState<GoGameMode>(initialOnlineRoomCode ? 'online' : 'ai');
  const [difficulty, setDifficulty] = useState<GoDifficulty>(2);
  const [playerSide, setPlayerSide] = useState<GoSide>('black');
  const [themeId, setThemeId] = useState<GoThemeId>('kaya');
  const [muted, setMuted] = useState(false);

  const [state, setState] = useState<GoGameState>(() => createInitialGoState(9, 6.5));
  const [undoStack, setUndoStack] = useState<GoGameState[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [hintCoord, setHintCoord] = useState<GoCoord | null>(null);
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

  const triggerGoCoachAnalysis = useCallback(
    (beforeState: GoGameState, coord: GoCoord | null, plyNumber: number) => {
      if (!coachEnabled || mode === 'online') return;
      if (mode === 'ai' && beforeState.sideToMove !== playerSide) return;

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
          applyReview(analyzeGoMove(beforeState, coord, plyNumber));
        };
        worker.addEventListener('message', onMessage);
        worker.addEventListener('error', onError);
        worker.postMessage({
          id: reqId,
          kind: 'analyze_go',
          beforeState,
          coord,
          plyNumber,
        });
      } catch {
        applyReview(analyzeGoMove(beforeState, coord, plyNumber));
      }
    },
    [coachEnabled, mode, playerSide]
  );
  const [aiThinking, setAiThinking] = useState(false);
  const [hintThinking, setHintThinking] = useState(false);
  const [hoverCoord, setHoverCoord] = useState<GoCoord | null>(null);
  const [scoringMode, setScoringMode] = useState(false);
  const [deadStoneKeys, setDeadStoneKeys] = useState<Set<string>>(() => new Set());
  const [goProfile, setGoProfile] = useState(() => loadGameHubProfile().boards.go);
  const [lastEloDelta, setLastEloDelta] = useState<number | null>(null);

  const workerRef = useRef<Worker | null>(null);
  const aiReqIdRef = useRef(0);
  const recordedResultRef = useRef<object | null>(null);

  const getGoWorker = useCallback(() => {
    if (typeof Worker === 'undefined') return null;
    if (!workerRef.current) {
      try {
        workerRef.current = new Worker(new URL('../utils/boardAiWorker.ts', import.meta.url), {
          type: 'module',
        });
      } catch {
        return null;
      }
    }
    return workerRef.current;
  }, []);

  useEffect(() => {
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const online = useOnlineBoardMatch({
    gameType: 'go',
    enabled: mode === 'online',
    initialRoomCode: initialOnlineRoomCode,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<GoRenderParticle[]>([]);
  const shockwavesRef = useRef<GoShockwave[]>([]);
  const prevMoveCountRef = useRef(0);

  const theme = useMemo(
    () => GO_THEMES.find((t) => t.id === themeId) ?? GO_THEMES[0],
    [themeId]
  );

  // Derive active displayed Go state (offline vs online server-synced)
  const isOnline = mode === 'online';
  const onlineGo = online.roomSnapshot?.go ?? null;
  const activeState: GoGameState = useMemo(() => {
    if (isOnline && onlineGo) {
      return {
        boardSize: onlineGo.boardSize,
        board: onlineGo.board,
        sideToMove: onlineGo.sideToMove,
        komi: onlineGo.komi,
        capturesByBlack: onlineGo.capturesByBlack,
        capturesByWhite: onlineGo.capturesByWhite,
        consecutivePasses: onlineGo.consecutivePasses,
        previousPositionKey: onlineGo.previousPositionKey,
        lastMove: onlineGo.lastMove,
        moveHistory: onlineGo.moveHistory,
        result: onlineGo.result,
      };
    }
    return state;
  }, [isOnline, onlineGo, state]);

  const mySeat: GoSide | 'spectator' | null = isOnline
    ? online.roomSnapshot?.yourSeat === 'black' || online.roomSnapshot?.yourSeat === 'white'
      ? online.roomSnapshot.yourSeat
      : online.roomSnapshot?.yourSeat === 'spectator'
      ? 'spectator'
      : null
    : playerSide;

  const canInteract = useMemo(() => {
    if (scoringMode) return false;
    if (activeState.result.status !== 'ongoing') return false;
    if (isOnline) {
      return (
        online.roomSnapshot?.status === 'playing' &&
        (mySeat === 'black' || mySeat === 'white') &&
        activeState.sideToMove === mySeat
      );
    }
    if (mode === 'pvp') return true;
    return !aiThinking && activeState.sideToMove === playerSide;
  }, [activeState.result.status, activeState.sideToMove, aiThinking, isOnline, mode, mySeat, online.roomSnapshot?.status, playerSide, scoringMode]);

  const atariKeys = useMemo(() => {
    const s = new Set<string>();
    if (scoringMode || activeState.result.status !== 'ongoing') return s;
    for (const pt of findAtariGroups(activeState.board)) {
      s.add(`${pt.row},${pt.col}`);
    }
    return s;
  }, [activeState.board, activeState.result.status, scoringMode]);

  const liveScoreEstimate = useMemo(() => {
    return estimateLiveTerritory(
      activeState.board,
      activeState.komi,
      activeState.capturesByBlack,
      activeState.capturesByWhite
    );
  }, [activeState.board, activeState.capturesByBlack, activeState.capturesByWhite, activeState.komi]);

  const deadScorePreview = useMemo(() => {
    if (!scoringMode) return null;
    return scoreGoBoard(
      state.board,
      state.komi,
      state.capturesByBlack,
      state.capturesByWhite,
      deadStoneKeys
    );
  }, [deadStoneKeys, scoringMode, state.board, state.capturesByBlack, state.capturesByWhite, state.komi]);

  const spawnStoneFx = useCallback((coord: GoCoord, captures: GoCoord[], side: GoSide) => {
    shockwavesRef.current.push({
      row: coord.row,
      col: coord.col,
      life: 0.45,
      maxLife: 0.45,
      color: side === 'black' ? '#38BDF8' : '#F59E0B',
    });
    for (const cap of captures) {
      shockwavesRef.current.push({
        row: cap.row,
        col: cap.col,
        life: 0.5,
        maxLife: 0.5,
        color: '#F43F5E',
      });
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
        const spd = 1.4 + Math.random() * 2.2;
        particlesRef.current.push({
          x: cap.col,
          y: cap.row,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.48,
          maxLife: 0.48,
          color: side === 'black' ? '#F8FAFC' : '#1E293B',
          radius: 2 + Math.random() * 2.5,
        });
      }
    }
  }, []);

  // Trigger FX on new moves (including opponent online moves)
  useEffect(() => {
    const count = activeState.moveHistory.length;
    if (count > prevMoveCountRef.current && activeState.lastMove) {
      const lm = activeState.lastMove;
      if (lm.coord) {
        spawnStoneFx(lm.coord, lm.captures, lm.side);
        playGoSound(lm.captures.length > 0 ? 'capture' : 'stone', muted);
      } else {
        playGoSound('pass', muted);
      }
      if (activeState.result.status !== 'ongoing') {
        playGoSound('win', muted);
      }
    }
    prevMoveCountRef.current = count;
  }, [activeState.lastMove, activeState.moveHistory.length, activeState.result.status, muted, spawnStoneFx]);

  // Reset board cleanly when boardSize or offline mode restarts
  const startNewOfflineGame = useCallback((nextSize: GoBoardSize = boardSize) => {
    setBoardSize(nextSize);
    setState(createInitialGoState(nextSize, 6.5));
    setUndoStack([]);
    setHintCoord(null);
    setCoachReviews([]);
    setCoachAnalyzing(false);
    coachReqIdRef.current += 1;
    setNotice(null);
    setScoringMode(false);
    setDeadStoneKeys(new Set());
    setLastEloDelta(null);
    prevMoveCountRef.current = 0;
  }, [boardSize]);

  // Record ELO when offline AI match concludes
  useEffect(() => {
    if (isOnline || mode !== 'ai' || state.result.status === 'ongoing') return;
    if (recordedResultRef.current === state.result) return;
    recordedResultRef.current = state.result;
    const outcome =
      state.result.winner === null
        ? 'draw'
        : state.result.winner === playerSide
        ? 'win'
        : 'loss';
    const { profile, eloDelta } = recordBoardMatchResult('go', outcome, difficulty);
    setGoProfile(profile.boards.go);
    setLastEloDelta(eloDelta);
  }, [difficulty, isOnline, mode, playerSide, state.result]);

  // Offline AI turn (runs inside boardAiWorker with sync fallback)
  useEffect(() => {
    if (isOnline || mode !== 'ai' || scoringMode) return;
    if (state.result.status !== 'ongoing') return;
    if (state.sideToMove === playerSide) return;

    let cancelled = false;
    setAiThinking(true);
    const reqId = ++aiReqIdRef.current;

    const applyAiChoice = (choice: GoCoord | null) => {
      if (cancelled || reqId !== aiReqIdRef.current) return;
      if (!choice) {
        if (state.consecutivePasses >= 1) {
          setScoringMode(true);
          setDeadStoneKeys(new Set());
          setNotice('Hai bên liên tiếp bỏ lượt — bấm vào các quân chết để đánh dấu rồi xác nhận tính điểm.');
        } else {
          const res = executeGoPass(state);
          setState(res.nextState);
          setNotice(`Máy (${state.sideToMove === 'black' ? 'Đen' : 'Trắng'}) bỏ lượt.`);
        }
      } else {
        const res = executeGoMove(state, choice.row, choice.col);
        if (res) {
          setState(res.nextState);
          setNotice(
            res.move.captures.length > 0
              ? `Máy bắt ${res.move.captures.length} quân tại ${res.move.notation}!`
              : null
          );
        }
      }
      setAiThinking(false);
    };

    const t = window.setTimeout(() => {
      const worker = getGoWorker();
      if (!worker) {
        applyAiChoice(findBestGoMove(state, difficulty));
        return;
      }
      const onMessage = (ev: MessageEvent<{ id: number; move: GoCoord | null }>) => {
        if (ev.data?.id !== reqId) return;
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        applyAiChoice(ev.data.move ?? null);
      };
      const onError = () => {
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        applyAiChoice(findBestGoMove(state, difficulty));
      };
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      worker.postMessage({ id: reqId, kind: 'go', state, difficulty });
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
      setAiThinking(false);
    };
  }, [difficulty, getGoWorker, isOnline, mode, playerSide, scoringMode, state]);

  const canvasSizeRef = useRef<{ width: number; height: number }>({ width: 520, height: 520 });

  // Track canvas size via ResizeObserver (avoids forced layout reflow on every frame)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const syncSize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        canvasSizeRef.current = { width: rect.width, height: rect.height };
      }
    };
    syncSize();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', syncSize);
      return () => window.removeEventListener('resize', syncSize);
    }
    const ro = new ResizeObserver(syncSize);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, []);

  // On-demand Canvas render & animation loop (0% CPU when idle or tab is hidden)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    let rafId = 0;
    let cancelled = false;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      rafId = 0;
      if (cancelled) return;
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const { width, height } = canvasSizeRef.current;
      const targetW = Math.max(240, Math.round(width * dpr));
      const targetH = Math.max(240, Math.round(height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Update FX only when active (zero idle array allocations)
      if (particlesRef.current.length > 0) {
        particlesRef.current = particlesRef.current
          .map((p) => ({
            ...p,
            x: p.x + p.vx * dt,
            y: p.y + p.vy * dt,
            life: p.life - dt,
          }))
          .filter((p) => p.life > 0);
      }
      if (shockwavesRef.current.length > 0) {
        shockwavesRef.current = shockwavesRef.current
          .map((s) => ({ ...s, life: s.life - dt }))
          .filter((s) => s.life > 0);
      }

      const geo = computeGoGeometry(width, height, activeState.boardSize);
      renderGoBoard(ctx, geo, {
        board: activeState.board,
        sideToMove: activeState.sideToMove,
        theme,
        lastMove: activeState.lastMove?.coord ?? null,
        hover: hoverCoord,
        hint: hintCoord,
        canInteract,
        score: scoringMode ? deadScorePreview : activeState.result.score ?? null,
        deadStoneKeys: scoringMode ? deadStoneKeys : undefined,
        atariKeys,
        particles: particlesRef.current,
        shockwaves: shockwavesRef.current,
        timeSec: ts / 1000,
      });

      const needsLoop =
        particlesRef.current.length > 0 ||
        shockwavesRef.current.length > 0 ||
        atariKeys.size > 0;
      if (needsLoop && !document.hidden) {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0) {
        lastTs = performance.now();
        rafId = window.requestAnimationFrame(draw);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    draw(performance.now());
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [activeState, atariKeys, canInteract, deadScorePreview, deadStoneKeys, hintCoord, hoverCoord, scoringMode, theme]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const geo = computeGoGeometry(rect.width, rect.height, activeState.boardSize);
    setHoverCoord(hitTestGoIntersection(geo, e.clientX - rect.left, e.clientY - rect.top));
  };

  const handleCanvasClick = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const geo = computeGoGeometry(rect.width, rect.height, activeState.boardSize);
    const coord = hitTestGoIntersection(geo, e.clientX - rect.left, e.clientY - rect.top);
    if (!coord) return;

    // Dead-stone toggle during offline scoring phase
    if (!isOnline && scoringMode) {
      if (!state.board[coord.row]?.[coord.col]) return;
      const { group } = getGroupAndLiberties(state.board, coord.row, coord.col);
      setDeadStoneKeys((prev) => {
        const next = new Set(prev);
        const firstKey = `${group[0].row},${group[0].col}`;
        const markDead = !next.has(firstKey);
        for (const pt of group) {
          const k = `${pt.row},${pt.col}`;
          if (markDead) next.add(k);
          else next.delete(k);
        }
        return next;
      });
      playGoSound('stone', muted);
      return;
    }

    if (!canInteract) return;

    const check = isLegalGoMove(activeState, coord.row, coord.col);
    if (!check.legal) {
      playGoSound('error', muted);
      setNotice(
        check.reason === 'ko'
          ? 'Nước đi phạm luật Ko (không lặp lại thế cờ ngay).'
          : check.reason === 'suicide'
          ? 'Không được tự sát (quân đặt xuống hết khí và không bắt được quân địch).'
          : 'Giao điểm đã có quân.'
      );
      return;
    }

    setNotice(null);
    setHintCoord(null);
    if (isOnline) {
      online.submitMove(coord, coord);
    } else {
      setUndoStack((prev) => [...prev.slice(-40), state]);
      const res = executeGoMove(state, coord.row, coord.col);
      if (res) {
        setState(res.nextState);
        triggerGoCoachAnalysis(state, coord, res.nextState.moveHistory.length);
      }
    }
  };

  const handlePass = () => {
    if (!canInteract) return;
    setHintCoord(null);
    if (isOnline) {
      online.passTurn();
    } else if (state.consecutivePasses >= 1) {
      // Enter interactive Dead-Stone Marking scoring phase
      setScoringMode(true);
      setDeadStoneKeys(new Set());
      setNotice('Chế độ tính điểm: Bấm vào nhóm quân chết (nếu có) để đánh dấu rồi xác nhận.');
    } else {
      setUndoStack((prev) => [...prev.slice(-40), state]);
      const res = executeGoPass(state);
      setState(res.nextState);
      triggerGoCoachAnalysis(state, null, res.nextState.moveHistory.length);
      setNotice('Đã bỏ lượt. Nếu đối thủ cũng bỏ lượt sẽ vào bước đánh dấu quân chết.');
    }
  };

  const handleConfirmScoring = () => {
    if (isOnline || !scoringMode) return;
    const score = scoreGoBoard(
      state.board,
      state.komi,
      state.capturesByBlack,
      state.capturesByWhite,
      deadStoneKeys
    );
    setScoringMode(false);
    setState((prev) => ({
      ...prev,
      consecutivePasses: 2,
      result: {
        status: score.winner === 'black' ? 'black_win' : score.winner === 'white' ? 'white_win' : 'draw',
        reason: 'score',
        winner: score.winner,
        score,
      },
    }));
    playGoSound('win', muted);
  };

  const handleResumeFromScoring = () => {
    setScoringMode(false);
    setDeadStoneKeys(new Set());
    setState((prev) => ({ ...prev, consecutivePasses: 0 }));
    setNotice('Tiếp tục ván đấu.');
  };

  const handleUndo = () => {
    if (isOnline || undoStack.length === 0) return;
    const stepsBack = mode === 'ai' && undoStack.length >= 2 ? 2 : 1;
    const target = undoStack[undoStack.length - stepsBack];
    if (target) {
      setState(target);
      setUndoStack((prev) => prev.slice(0, prev.length - stepsBack));
      setCoachReviews((prev) => prev.filter((r) => r.plyNumber <= target.moveHistory.length));
      setCoachAnalyzing(false);
      coachReqIdRef.current += 1;
      setHintCoord(null);
      setNotice(null);
    }
  };

  const handleHint = () => {
    if (isOnline || !canInteract || hintThinking) return;
    setHintThinking(true);
    const reqId = ++aiReqIdRef.current;
    const applyHint = (move: GoCoord | null) => {
      setHintThinking(false);
      if (move) {
        setHintCoord({ row: move.row, col: move.col });
        setNotice('Gợi ý nước đi màu xanh lục trên bàn.');
      } else {
        setNotice('AI gợi ý: Nên bỏ lượt để vào giai đoạn tính điểm.');
      }
    };
    const worker = getGoWorker();
    if (!worker) {
      applyHint(findBestGoMove(state, 4));
      return;
    }
    const onMessage = (ev: MessageEvent<{ id: number; move: GoCoord | null }>) => {
      if (ev.data?.id !== reqId) return;
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      applyHint(ev.data.move ?? null);
    };
    const onError = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
      applyHint(findBestGoMove(state, 4));
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage({ id: reqId, kind: 'go', state, difficulty: 4 });
  };

  const handleResignOffline = () => {
    if (isOnline || state.result.status !== 'ongoing') return;
    const loser = mode === 'ai' ? playerSide : state.sideToMove;
    const winner: GoSide = loser === 'black' ? 'white' : 'black';
    setState((prev) => ({
      ...prev,
      result: {
        status: winner === 'black' ? 'black_win' : 'white_win',
        reason: 'resign',
        winner,
      },
    }));
  };

  const blackClock = online.displayClocksMs?.black;
  const whiteClock = online.displayClocksMs?.white;

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          {onBackHub && (
            <button
              type="button"
              onClick={onBackHub}
              className="min-h-[38px] px-3 rounded-xl ux-liquid-glass border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer hover:border-emerald-400"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kho Game
            </button>
          )}
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white leading-tight flex items-center gap-2">
              Cờ Vây (Go / Baduk)
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-300 text-[10px] font-mono font-bold">
                {activeState.boardSize}×{activeState.boardSize} · Komi 6.5
              </span>
            </h2>
          </div>
        </div>

        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-white/10">
          {([
            { id: 'ai', label: 'Đấu AI', icon: Bot },
            { id: 'pvp', label: '2 Người', icon: Users },
            { id: 'online', label: 'Online', icon: Globe },
          ] as const).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`go-mode-${item.id}`}
                onClick={() => setMode(item.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  mode === item.id
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid lg:grid-cols-[1fr_320px] gap-4 items-start">
        {/* Board Card */}
        <div className="relative rounded-2xl ux-liquid-glass p-2.5 sm:p-4 shadow-xl">
          {/* Status Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold ${
                  activeState.sideToMove === 'black'
                    ? 'bg-slate-900 text-white border border-slate-700'
                    : 'bg-white text-slate-900 border border-slate-300'
                }`}
              >
                <span
                  className={`w-2.5 h-2.5 rounded-full ${
                    activeState.sideToMove === 'black' ? 'bg-slate-950 ring-1 ring-white/50' : 'bg-white ring-1 ring-slate-400'
                  }`}
                />
                {activeState.result.status !== 'ongoing'
                  ? 'Đã kết thúc'
                  : aiThinking
                  ? 'Máy đang nghĩ...'
                  : `Lượt: Quân ${activeState.sideToMove === 'black' ? 'Đen' : 'Trắng'}`}
              </span>
              {activeState.consecutivePasses === 1 && activeState.result.status === 'ongoing' && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold">
                  Vừa bỏ lượt 1/2
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
              <span className="px-2 py-0.5 rounded-lg bg-slate-900/90 text-white">
                Đen bắt: {activeState.capturesByBlack}
                {typeof blackClock === 'number' ? ` · ${formatClockMs(blackClock)}` : ''}
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-white text-slate-900 border border-slate-300">
                Trắng bắt: {activeState.capturesByWhite}
                {typeof whiteClock === 'number' ? ` · ${formatClockMs(whiteClock)}` : ''}
              </span>
              {!isOnline && (
                <span
                  data-testid="go-live-estimate"
                  className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                >
                  Ước lượng: Đ {liveScoreEstimate.blackEst} – T {liveScoreEstimate.whiteEst}
                </span>
              )}
            </div>
          </div>

          {!isOnline && scoringMode && deadScorePreview && (
            <div
              data-testid="go-scoring-bar"
              className="mb-2.5 rounded-xl border border-amber-400/60 bg-amber-500/15 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
            >
              <div className="font-mono font-bold text-amber-900 dark:text-amber-200">
                Đánh dấu quân chết ({deadStoneKeys.size}): Đen {deadScorePreview.blackTotal} – Trắng {deadScorePreview.whiteTotal}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleResumeFromScoring}
                  className="min-h-[30px] px-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold cursor-pointer"
                >
                  Tiếp tục đánh
                </button>
                <button
                  type="button"
                  data-testid="go-confirm-score-btn"
                  onClick={handleConfirmScoring}
                  className="min-h-[30px] px-3 rounded-lg bg-emerald-500 text-slate-950 font-extrabold cursor-pointer"
                >
                  Xác nhận tính điểm
                </button>
              </div>
            </div>
          )}

          {/* Canvas Wrapper */}
          <div className="relative w-full max-w-[600px] mx-auto aspect-square rounded-xl overflow-hidden shadow-inner">
            <canvas
              ref={canvasRef}
              data-testid="go-board-canvas"
              onPointerMove={handleCanvasPointerMove}
              onPointerLeave={() => setHoverCoord(null)}
              onPointerDown={handleCanvasClick}
              className={`w-full h-full touch-none block ${canInteract ? 'cursor-crosshair' : 'cursor-default'}`}
            />

            {/* Online Lobby / Waiting Room Overlay */}
            {isOnline && (!online.roomSnapshot || online.roomSnapshot.status === 'waiting') && (
              <OnlineBoardLobbyOverlay
                gameType="go"
                defaultBoardSize={boardSize}
                connectionStatus={online.connectionStatus}
                playerName={online.playerName}
                onChangePlayerName={online.setPlayerName}
                lobbyRooms={online.lobbyRooms}
                roomSnapshot={online.roomSnapshot}
                resumableMatch={online.resumableMatch}
                errorMessage={online.errorMessage}
                errorMeta={online.errorMeta}
                onClearError={online.clearError}
                onQuickMatch={online.quickMatch}
                onCreateRoom={online.createRoom}
                onJoinRoom={online.joinRoom}
                onResumeMatch={online.resumeMatch}
                onAbandonResumable={online.abandonResumableMatch}
                onRefreshLobby={online.refreshLobby}
                onSwitchGameWithRoom={onSwitchOnlineGame}
                onLeaveRoom={online.leaveRoom}
                onBackOffline={() => setMode('ai')}
                onRetryConnection={online.retryConnect}
              />
            )}

            {/* Match Result Modal */}
            {activeState.result.status !== 'ongoing' && (
              <div className="ux-modal-backdrop absolute inset-0 flex items-center justify-center p-4 bg-slate-950/65">
                <div className="ux-modal-pop w-full max-w-xs rounded-2xl bg-slate-900/95 border border-amber-400/50 p-4 text-center text-white space-y-3 shadow-2xl">
                  <Trophy className="w-9 h-9 text-amber-400 mx-auto" />
                  <div>
                    <h3 className="font-display text-lg font-extrabold">
                      {activeState.result.winner === 'black'
                        ? 'Quân Đen Chiến Thắng!'
                        : activeState.result.winner === 'white'
                        ? 'Quân Trắng Chiến Thắng!'
                        : 'Hòa Cờ!'}
                    </h3>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {activeState.result.reason === 'score'
                        ? 'Tính đất kiểu Trung Hoa (+6.5 Komi)'
                        : activeState.result.reason === 'resign'
                        ? 'Đối thủ xin thua'
                        : activeState.result.reason === 'timeout'
                        ? 'Hết giờ thi đấu'
                        : 'Kết thúc ván đấu'}
                    </p>
                    {!isOnline && mode === 'ai' && lastEloDelta !== null && (
                      <p className={`text-xs font-mono font-bold mt-1 ${lastEloDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                        ELO {goProfile.elo} ({lastEloDelta >= 0 ? `+${lastEloDelta}` : lastEloDelta})
                      </p>
                    )}
                  </div>
                  {activeState.result.score && (
                    <div className="rounded-xl bg-slate-800/90 border border-white/10 p-2.5 text-xs space-y-1 font-mono">
                      <div className="flex justify-between">
                        <span className="text-slate-300">Đen (quân + đất):</span>
                        <span className="font-bold text-white">{activeState.result.score.blackTotal}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-300">Trắng (+{activeState.result.score.komi} Komi):</span>
                        <span className="font-bold text-amber-300">{activeState.result.score.whiteTotal}</span>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-white/10 text-emerald-300 font-bold">
                        <span>Cách biệt:</span>
                        <span>{activeState.result.score.margin} điểm</span>
                      </div>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => (isOnline ? online.requestRematch() : startNewOfflineGame(boardSize))}
                    className="w-full min-h-[40px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    {isOnline ? 'Yêu Cầu Đấu Lại' : 'Chơi Ván Mới'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {notice && (
            <p className="mt-2 text-center text-xs font-medium text-amber-700 dark:text-amber-300">
              {notice}
            </p>
          )}
        </div>

        {/* Right Sidebar */}
        <div className="rounded-2xl ux-liquid-glass p-3.5 space-y-3.5 shadow-lg">
          {/* Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="go-pass-btn"
              disabled={!canInteract}
              onClick={handlePass}
              className="min-h-[38px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-45 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <SkipForward className="w-3.5 h-3.5" />
              Bỏ Lượt (Pass)
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              {muted ? 'Đang Tắt Âm' : 'Âm Thanh'}
            </button>
          </div>

          {/* Offline Settings */}
          {!isOnline && (
            <div className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Kích thước bàn cờ
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([9, 13, 19] as GoBoardSize[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => startNewOfflineGame(sz)}
                      className={`min-h-[34px] rounded-lg border font-bold cursor-pointer ${
                        boardSize === sz
                          ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                          : 'bg-white/60 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                </div>
              </div>

              {mode === 'ai' && (
                <>
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Cấp độ AI
                    </span>
                    <div className="grid grid-cols-5 gap-1">
                      {GO_LEVELS.map((lvl) => (
                        <button
                          key={lvl.level}
                          type="button"
                          title={lvl.summary}
                          onClick={() => setDifficulty(lvl.level)}
                          className={`min-h-[32px] rounded-lg border text-[11px] font-bold cursor-pointer ${
                            difficulty === lvl.level
                              ? 'bg-sky-500 text-slate-950 border-sky-300'
                              : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {lvl.level}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Màu quân của bạn
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['black', 'white'] as GoSide[]).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setPlayerSide(s);
                            startNewOfflineGame(boardSize);
                          }}
                          className={`min-h-[34px] rounded-lg border font-bold cursor-pointer ${
                            playerSide === s
                              ? 'bg-amber-500 text-slate-950 border-amber-300'
                              : 'bg-white/60 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                          }`}
                        >
                          {s === 'black' ? 'Đen (Đi Trước)' : 'Trắng (+6.5 Komi)'}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={undoStack.length === 0}
                  onClick={handleUndo}
                  className="min-h-[36px] rounded-xl bg-slate-100 dark:bg-slate-800 disabled:opacity-40 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Undo2 className="w-3.5 h-3.5" />
                  Đi Lại
                </button>
                <button
                  type="button"
                  disabled={!canInteract}
                  onClick={handleHint}
                  className="min-h-[36px] rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 disabled:opacity-40 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Gợi Ý
                </button>
                <button
                  type="button"
                  onClick={() => startNewOfflineGame(boardSize)}
                  className="min-h-[36px] rounded-xl bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Mới
                </button>
              </div>
              {state.result.status === 'ongoing' && (
                <button
                  type="button"
                  onClick={handleResignOffline}
                  className="w-full min-h-[34px] rounded-xl border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300 font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  Xin Thua
                </button>
              )}
            </div>
          )}

          {/* Theme Picker */}
          <div className="space-y-1.5 text-xs">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Palette className="w-3 h-3" />
              Chủ đề bàn cờ
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {GO_THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setThemeId(t.id)}
                  className={`min-h-[32px] rounded-lg border text-[11px] font-semibold cursor-pointer ${
                    themeId === t.id
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {t.name}
                </button>
              ))}
            </div>
          </div>

          {/* Offline ELO Badge */}
          {!isOnline && (
            <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 px-2.5 py-1.5 text-[11px] font-mono">
              <span className="font-bold text-emerald-700 dark:text-emerald-300">ELO {goProfile.elo}</span>
              <span className="text-slate-600 dark:text-slate-300">
                T {goProfile.wins} · H {goProfile.draws} · B {goProfile.losses}
              </span>
            </div>
          )}

          {/* Post-Move Learning Coach (Fair-Play Locked Online) */}
          <BoardMoveCoachPanel
            game="go"
            enabled={coachEnabled}
            onToggleEnabled={toggleCoachEnabled}
            isOnlineActive={isOnline}
            analyzing={coachAnalyzing}
            reviews={coachReviews}
            firstSideLabel="Đen"
            secondSideLabel="Trắng"
            canRetry={undoStack.length > 0}
            onRetryMove={handleUndo}
          />

          {/* Rules Summary */}
          <div className="rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 p-2.5 text-[11px] text-slate-600 dark:text-slate-300 space-y-1">
            <p className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500" />
              Luật Cờ Vây nhanh
            </p>
            <p>• Quân Đen đi trước. Vòng đỏ báo <strong>Atari (1 khí)</strong>.</p>
            <p>• Cấm tự sát và cấm lặp thế cờ Ko ngay lập tức.</p>
            <p>• Hai bên liên tiếp <strong>Bỏ Lượt</strong> → đánh dấu quân chết & tính đất (+6.5 Komi).</p>
          </div>

          {/* Scrollable Move History */}
          {activeState.moveHistory.length > 0 && (
            <div
              data-testid="go-move-history"
              className="rounded-xl bg-slate-100/80 dark:bg-slate-900/60 border border-slate-200/80 dark:border-white/5 p-2 space-y-1.5"
            >
              <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Biên bản ({activeState.moveHistory.length} nước)
              </p>
              <div className="max-h-36 overflow-y-auto grid grid-cols-2 gap-1 text-[11px] font-mono">
                {activeState.moveHistory.map((m) => (
                  <div
                    key={m.moveNumber}
                    className="px-1.5 py-0.5 rounded bg-white/60 dark:bg-slate-800/70 flex items-center justify-between gap-1"
                  >
                    <span className="text-slate-400">{m.moveNumber}.</span>
                    <span className={m.side === 'black' ? 'font-bold text-slate-900 dark:text-white' : 'font-bold text-amber-700 dark:text-amber-300'}>
                      {m.side === 'black' ? 'Đ' : 'T'} {m.notation}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Online Sidebar Panel */}
          {isOnline && online.roomSnapshot && (
            <OnlineMatchSidebarPanel
              gameType="go"
              connectionStatus={online.connectionStatus}
              roomSnapshot={online.roomSnapshot}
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
          )}
        </div>
      </div>
    </div>
  );
}
