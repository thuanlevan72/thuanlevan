import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bot,
  Globe,
  Info,
  Lightbulb,
  Play,
  RefreshCw,
  SkipForward,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useOnlineCardMatch } from '../hooks/useOnlineCardMatch.ts';
import {
  applyCardRoundChips,
  CARD_BANKRUPT_THRESHOLD,
  CARD_STAKE_OPTIONS,
  claimBankruptAid,
  formatChips,
  loadGameHubProfile,
} from '../utils/gameHubProfile.ts';
import {
  canBeatTienLenCombo,
  chooseTienLenAiMove,
  classifyTienLenCombo,
  createInitialTienLenState,
  findLegalTienLenPlays,
  passTienLenTurn,
  playTienLenCards,
  type PlayingCard,
  sortTienLenHand,
  type TienLenDifficulty,
  type TienLenGameMode,
  type TienLenGameState,
  type TienLenVariant,
} from '../utils/tienLenEngine.ts';
import { OnlineCardLobbyPanel, OnlineCardSidebar } from './OnlineCardPanel.tsx';
import { PlayingCardView } from './PlayingCardView.tsx';

interface TienLenGameSectionProps {
  onBackHub?: () => void;
  defaultVariant?: TienLenVariant;
  initialOnlineRoomCode?: string | null;
}

type FeltTheme = 'emerald' | 'royal' | 'crimson';

const FELT_BG: Record<FeltTheme, string> = {
  emerald: 'from-[#0E4A36] via-[#0A3828] to-[#06241B]',
  royal: 'from-[#163761] via-[#0F2647] to-[#08172D]',
  crimson: 'from-[#5A1E24] via-[#40151A] to-[#260C0F]',
};

let sharedTienLenAudioCtx: AudioContext | null = null;
function getTienLenAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedTienLenAudioCtx || sharedTienLenAudioCtx.state === 'closed') {
    sharedTienLenAudioCtx = new AudioCtx();
  }
  if (sharedTienLenAudioCtx.state === 'suspended') {
    void sharedTienLenAudioCtx.resume().catch(() => {});
  }
  return sharedTienLenAudioCtx;
}

function playCardSfx(kind: 'play' | 'pass' | 'chop' | 'win' | 'error', muted: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const ctx = getTienLenAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'play') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.05);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.start(now);
      osc.stop(now + 0.07);
    } else if (kind === 'chop') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.22);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (kind === 'pass') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(300, now);
      osc.frequency.exponentialRampToValueAtTime(200, now + 0.08);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (kind === 'win') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.setValueAtTime(659, now + 0.1);
      osc.frequency.setValueAtTime(784, now + 0.2);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    }
  } catch {
    // Audio blocked
  }
}

export default function TienLenGameSection({
  onBackHub,
  defaultVariant = 'nam',
  initialOnlineRoomCode = null,
}: TienLenGameSectionProps) {
  const [mode, setMode] = useState<TienLenGameMode>(initialOnlineRoomCode ? 'online' : 'ai');
  const [variant, setVariant] = useState<TienLenVariant>(defaultVariant);
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [difficulty, setDifficulty] = useState<TienLenDifficulty>(2);
  const [felt, setFelt] = useState<FeltTheme>('emerald');
  const [muted, setMuted] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [sortBySuit, setSortBySuit] = useState(false);
  const [autoPass, setAutoPass] = useState(true);
  const [stakePerPoint, setStakePerPoint] = useState<number>(100);
  const [chips, setChips] = useState<number>(() => loadGameHubProfile().cards.tien_len.chips);
  const [lastChipDelta, setLastChipDelta] = useState<number | null>(null);
  const [delayResultModal, setDelayResultModal] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [hintIdx, setHintIdx] = useState(0);
  const swipeStateRef = useRef<{ active: boolean; mode: 'select' | 'deselect'; touched: Set<string> }>({
    active: false,
    mode: 'select',
    touched: new Set(),
  });
  const scoredResultRef = useRef<object | null>(null);

  const [offlineState, setOfflineState] = useState<TienLenGameState>(() =>
    createInitialTienLenState({
      variant: defaultVariant,
      players: [
        { name: 'Bạn', isBot: false },
        { name: 'Bot Minh', isBot: true },
        { name: 'Bot Lan', isBot: true },
        { name: 'Bot Quân', isBot: true },
      ],
    })
  );

  const online = useOnlineCardMatch({
    gameType: 'tien_len',
    enabled: mode === 'online',
    initialRoomCode: initialOnlineRoomCode,
  });

  const isOnline = mode === 'online';
  const prevChopRef = useRef<string | null>(null);
  const prevWinnerRef = useRef<number | null>(null);

  const startOfflineMatch = useCallback(
    (nextVariant: TienLenVariant = variant, nextCount: number = playerCount, keepScores = false) => {
      setVariant(nextVariant);
      setPlayerCount(nextCount);
      const botNames = ['Bot Minh', 'Bot Lan', 'Bot Quân'];
      const players = Array.from({ length: nextCount }, (_, i) => ({
        name: i === 0 ? 'Bạn' : botNames[i - 1],
        isBot: i > 0,
        score: keepScores ? offlineState.players[i]?.score ?? 0 : 0,
      }));
      setOfflineState(
        createInitialTienLenState({
          variant: nextVariant,
          players,
          roundNumber: keepScores ? offlineState.roundNumber + 1 : 1,
          previousWinnerSeat: keepScores ? offlineState.result?.winnerSeat ?? null : null,
        })
      );
      setSelectedIds([]);
      setNotice(null);
      setHintIdx(0);
      setLastChipDelta(null);
      setDelayResultModal(false);
    },
    [offlineState.players, offlineState.result?.winnerSeat, offlineState.roundNumber, playerCount, variant]
  );

  // Release pointer swipe globally
  useEffect(() => {
    const endSwipe = () => {
      swipeStateRef.current.active = false;
      swipeStateRef.current.touched.clear();
    };
    window.addEventListener('pointerup', endSwipe);
    window.addEventListener('pointercancel', endSwipe);
    return () => {
      window.removeEventListener('pointerup', endSwipe);
      window.removeEventListener('pointercancel', endSwipe);
    };
  }, []);

  // Offline AI turn scheduler
  useEffect(() => {
    if (isOnline || offlineState.result) return;
    const activePlayer = offlineState.players[offlineState.activeSeat];
    if (!activePlayer || !activePlayer.isBot) return;
    const t = window.setTimeout(() => {
      const move = chooseTienLenAiMove(offlineState, activePlayer.seatIndex, difficulty);
      if (move.type === 'play') {
        const res = playTienLenCards(offlineState, activePlayer.seatIndex, move.cardIds);
        if (res.ok) {
          setOfflineState(res.nextState);
          playCardSfx(res.isChop ? 'chop' : 'play', muted);
          return;
        }
      }
      const passed = passTienLenTurn(offlineState, activePlayer.seatIndex);
      if (passed.ok) {
        setOfflineState(passed.nextState);
        playCardSfx('pass', muted);
      }
    }, 680);
    return () => window.clearTimeout(t);
  }, [difficulty, isOnline, muted, offlineState]);

  // Derived view model for offline OR online
  const activeVariant: TienLenVariant = isOnline
    ? online.roomSnapshot?.tienLen?.variant ?? variant
    : offlineState.variant;
  const activeSeat = isOnline
    ? online.roomSnapshot?.tienLen?.activeSeat ?? -1
    : offlineState.activeSeat;
  const mySeat: number = isOnline
    ? typeof online.roomSnapshot?.yourSeat === 'number'
      ? online.roomSnapshot.yourSeat
      : -1
    : 0;
  const tableCombo = isOnline
    ? online.roomSnapshot?.tienLen?.tableCombo ?? null
    : offlineState.tableCombo;
  const lastActionText = isOnline
    ? online.roomSnapshot?.tienLen?.lastActionText ?? ''
    : offlineState.lastActionText;
  const chopFlash = isOnline
    ? online.roomSnapshot?.tienLen?.chopFlash ?? null
    : offlineState.chopFlash;
  const result = isOnline
    ? online.roomSnapshot?.tienLen?.result ?? null
    : offlineState.result;
  const lastPlayedBy = isOnline
    ? online.roomSnapshot?.tienLen?.lastPlayedBy ?? null
    : offlineState.lastPlayedBy;

  const playersPublic = useMemo(() => {
    if (isOnline && online.roomSnapshot) {
      return online.roomSnapshot.players;
    }
    return offlineState.players.map((p) => ({
      seatIndex: p.seatIndex,
      name: p.name,
      isBot: p.isBot,
      connected: true,
      disconnectedAt: null,
      left: false,
      score: p.score,
      cardCount: p.hand.length,
      hasPassed: p.hasPassed,
    }));
  }, [isOnline, offlineState.players, online.roomSnapshot]);

  const rawMyHand: PlayingCard[] = useMemo(() => {
    if (isOnline) return online.roomSnapshot?.yourHand ?? [];
    return offlineState.players[0]?.hand ?? [];
  }, [isOnline, offlineState.players, online.roomSnapshot?.yourHand]);

  const myHand = useMemo(() => {
    if (!sortBySuit) return sortTienLenHand(rawMyHand);
    return [...rawMyHand].sort((a, b) => (a.suit !== b.suit ? a.suit - b.suit : a.rank - b.rank));
  }, [rawMyHand, sortBySuit]);

  const isMyTurn =
    !result &&
    mySeat >= 0 &&
    activeSeat === mySeat &&
    (!isOnline || online.roomSnapshot?.status === 'playing');

  // Sound cues for online chop / win
  useEffect(() => {
    if (chopFlash && chopFlash !== prevChopRef.current) {
      playCardSfx('chop', muted);
    }
    prevChopRef.current = chopFlash;
  }, [chopFlash, muted]);

  useEffect(() => {
    const w = result?.winnerSeat ?? null;
    if (w !== null && w !== prevWinnerRef.current) {
      playCardSfx('win', muted);
    }
    prevWinnerRef.current = w;
  }, [muted, result?.winnerSeat]);

  // Clear invalid selected IDs when hand changes
  useEffect(() => {
    const valid = new Set(rawMyHand.map((c) => c.id));
    setSelectedIds((prev) => {
      const next = prev.filter((id) => valid.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [rawMyHand]);

  const selectedComboPreview = useMemo(() => {
    if (selectedIds.length === 0) return null;
    const cards = myHand.filter((c) => selectedIds.includes(c.id));
    return classifyTienLenCombo(cards, activeVariant);
  }, [activeVariant, myHand, selectedIds]);

  const canPlaySelected = useMemo(() => {
    if (!isMyTurn || !selectedComboPreview) return false;
    return canBeatTienLenCombo(
      selectedComboPreview,
      tableCombo,
      activeVariant,
      myHand.length - selectedComboPreview.cards.length
    ).ok;
  }, [activeVariant, isMyTurn, myHand.length, selectedComboPreview, tableCombo]);

  // Apply Xu/Chip delta on offline round finish + dramatic 1.8s reveal on instantWin
  useEffect(() => {
    if (isOnline || !offlineState.result) {
      setDelayResultModal(false);
      return;
    }
    if (scoredResultRef.current !== offlineState.result) {
      scoredResultRef.current = offlineState.result;
      const myRow = offlineState.result.scores.find((r) => r.seatIndex === 0);
      if (myRow) {
        const { profile, chipDelta } = applyCardRoundChips(
          'tien_len',
          myRow.delta,
          stakePerPoint,
          offlineState.result.winnerSeat === 0
        );
        setChips(profile.cards.tien_len.chips);
        setLastChipDelta(chipDelta);
      }
      if (offlineState.result.reason === 'instant_win') {
        setDelayResultModal(true);
        const t = window.setTimeout(() => setDelayResultModal(false), 1800);
        return () => window.clearTimeout(t);
      }
    }
  }, [isOnline, offlineState.result, stakePerPoint]);

  // Auto-pass when player has zero legal plays
  useEffect(() => {
    if (!autoPass || !isMyTurn || !tableCombo || result) return;
    const legal = findLegalTienLenPlays(myHand, tableCombo, activeVariant);
    if (legal.length > 0) return;
    const t = window.setTimeout(() => {
      setNotice('Không có bài chặn — tự động bỏ lượt.');
      setSelectedIds([]);
      if (isOnline) {
        online.tienLenPass();
        playCardSfx('pass', muted);
      } else {
        const res = passTienLenTurn(offlineState, 0);
        if (res.ok) {
          setOfflineState(res.nextState);
          playCardSfx('pass', muted);
        }
      }
    }, 650);
    return () => window.clearTimeout(t);
  }, [activeVariant, autoPass, isMyTurn, isOnline, muted, myHand, offlineState, online, result, tableCombo]);

  const applySwipeCard = (cardId: string, modeAction: 'select' | 'deselect') => {
    setSelectedIds((prev) => {
      const has = prev.includes(cardId);
      if (modeAction === 'select') return has ? prev : [...prev, cardId];
      return has ? prev.filter((id) => id !== cardId) : prev;
    });
  };

  const handleCardPointerDown = (cardId: string) => {
    if (!isMyTurn) return;
    setNotice(null);
    const already = selectedIds.includes(cardId);
    const modeAction: 'select' | 'deselect' = already ? 'deselect' : 'select';
    swipeStateRef.current = { active: true, mode: modeAction, touched: new Set([cardId]) };
    applySwipeCard(cardId, modeAction);
  };

  const handleCardPointerEnter = (cardId: string) => {
    if (!isMyTurn || !swipeStateRef.current.active) return;
    if (swipeStateRef.current.touched.has(cardId)) return;
    swipeStateRef.current.touched.add(cardId);
    applySwipeCard(cardId, swipeStateRef.current.mode);
  };

  const toggleSelect = (cardId: string) => {
    if (!isMyTurn) return;
    if (swipeStateRef.current.touched.has(cardId)) return;
    setNotice(null);
    setSelectedIds((prev) =>
      prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId]
    );
  };

  const handlePlay = () => {
    if (!isMyTurn || selectedIds.length === 0) return;
    setNotice(null);
    if (isOnline) {
      online.tienLenPlay(selectedIds);
      setSelectedIds([]);
      playCardSfx('play', muted);
    } else {
      const res = playTienLenCards(offlineState, 0, selectedIds);
      if (!res.ok) {
        playCardSfx('error', muted);
        setNotice(res.message);
        return;
      }
      setOfflineState(res.nextState);
      setSelectedIds([]);
      playCardSfx(res.isChop ? 'chop' : 'play', muted);
    }
  };

  const handlePass = () => {
    if (!isMyTurn || !tableCombo) return;
    setNotice(null);
    setSelectedIds([]);
    if (isOnline) {
      online.tienLenPass();
      playCardSfx('pass', muted);
    } else {
      const res = passTienLenTurn(offlineState, 0);
      if (!res.ok) {
        playCardSfx('error', muted);
        setNotice(res.message);
        return;
      }
      setOfflineState(res.nextState);
      playCardSfx('pass', muted);
    }
  };

  const handleHint = () => {
    if (!isMyTurn) return;
    const mustInclude =
      (isOnline
        ? online.roomSnapshot?.tienLen?.firstTurnRequiresLowestCard
        : offlineState.firstTurnRequiresLowestCard) &&
      !tableCombo
        ? sortTienLenHand(myHand)[0]?.id
        : undefined;
    const legal = findLegalTienLenPlays(myHand, tableCombo, activeVariant, mustInclude);
    if (legal.length === 0) {
      setNotice('Không có bộ bài nào chặn được — hãy bấm Bỏ Lượt.');
      return;
    }
    const pick = legal[hintIdx % legal.length];
    setHintIdx((n) => n + 1);
    setSelectedIds(pick.cards.map((c) => c.id));
    setNotice(`Gợi ý: ${pick.label}`);
  };

  const otherSeats = playersPublic.filter((p) => p.seatIndex !== mySeat);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          {onBackHub && (
            <button
              type="button"
              onClick={onBackHub}
              className="min-h-[38px] px-3 rounded-xl ux-liquid-glass border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kho Game
            </button>
          )}
          <div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
              Tiến Lên {activeVariant === 'nam' ? 'Miền Nam' : 'Miền Bắc'}
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono font-bold">
                {activeVariant === 'nam' ? 'TLMN' : 'TLMB'}
              </span>
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mode Toggle */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <button
              type="button"
              data-testid="tienlen-mode-ai"
              onClick={() => setMode('ai')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                !isOnline ? 'bg-emerald-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              Đấu Bot AI
            </button>
            <button
              type="button"
              data-testid="tienlen-mode-online"
              onClick={() => setMode('online')}
              className={`min-h-[32px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer ${
                isOnline ? 'bg-emerald-500 text-slate-950' : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Online
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowRules((v) => !v)}
            className="min-h-[34px] px-2.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
          >
            <Info className="w-3.5 h-3.5 text-sky-500" />
            Luật Nam/Bắc
          </button>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Bật âm' : 'Tắt âm'}
            className="min-h-[34px] min-w-[34px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-slate-900 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Nam / Bac Rule Comparison Panel */}
      {showRules && (
        <div className="ux-modal-pop rounded-2xl ux-liquid-glass ring-1 ring-sky-400/35 p-3.5 grid sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <h4 className="font-bold text-emerald-700 dark:text-emerald-300">Luật Miền Nam (TLMN)</h4>
            <p>• Đánh tự do không bắt buộc đồng chất / đồng màu.</p>
            <p>• Sảnh nối liên tiếp không chứa 2 (J-Q-K-A OK).</p>
            <p>• <strong>3 đôi thông</strong> chặt 1 heo · <strong>Tứ quý</strong> chặt 1 heo / đôi 2 / 3 đôi thông · <strong>4 đôi thông</strong> chặt bất kỳ heo/tứ quý.</p>
            <p>• Tới trắng: Tứ quý 2, Sảnh rồng 3→A, 6 đôi, 5 đôi thông.</p>
          </div>
          <div className="space-y-1">
            <h4 className="font-bold text-amber-700 dark:text-amber-300">Luật Miền Bắc (TLMB)</h4>
            <p>• Đánh <strong>đồng chất</strong> cho lá lẻ & sảnh; <strong>đồng màu</strong> (Đen/Đỏ) cho đôi & bộ ba.</p>
            <p>• <strong>Tứ quý</strong> chặt 1 heo (không có đôi thông chặt).</p>
            <p>• <strong>Cấm về nhất bằng lá 2</strong> (heo) — phải đánh lá khác trước.</p>
            <p>• Chặt 2 / thối 2 vẫn tính điểm phạt công bằng.</p>
          </div>
        </div>
      )}

      {/* Offline Variant & Setup Bar */}
      {!isOnline && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl ux-liquid-glass px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['nam', 'bac'] as TienLenVariant[]).map((v) => (
              <button
                key={v}
                type="button"
                data-testid={`tienlen-variant-${v}`}
                onClick={() => startOfflineMatch(v, playerCount, false)}
                className={`min-h-[32px] px-3 rounded-lg font-bold border cursor-pointer transition-colors ${
                  variant === v
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {v === 'nam' ? 'Miền Nam (TLMN)' : 'Miền Bắc (TLMB)'}
              </button>
            ))}
            <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => startOfflineMatch(variant, n, false)}
                className={`min-h-[32px] px-2.5 rounded-lg font-bold border cursor-pointer ${
                  playerCount === n
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {n}P
              </button>
            ))}
            <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
            {([1, 2, 3] as TienLenDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => setDifficulty(d)}
                className={`min-h-[32px] px-2 rounded-lg font-semibold border cursor-pointer ${
                  difficulty === d
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                AI {d}
              </button>
            ))}
            <span className="h-5 w-px bg-slate-300 dark:bg-slate-700 mx-1" />
            {CARD_STAKE_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStakePerPoint(st)}
                className={`min-h-[32px] px-2 rounded-lg font-mono font-bold border cursor-pointer ${
                  stakePerPoint === st
                    ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {st}/đ
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span
              data-testid="tienlen-chips-badge"
              className="min-h-[32px] px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-mono font-extrabold inline-flex items-center"
            >
              💰 {formatChips(chips)} Xu
            </span>
            {chips < CARD_BANKRUPT_THRESHOLD && (
              <button
                type="button"
                onClick={() => {
                  const aid = claimBankruptAid('tien_len');
                  if (aid.granted > 0) {
                    setChips(aid.profile.cards.tien_len.chips);
                    setNotice(`Đã nhận +${formatChips(aid.granted)} Xu cứu trợ!`);
                  }
                }}
                className="min-h-[32px] px-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
              >
                +1.500 Xu
              </button>
            )}
            {(['emerald', 'royal', 'crimson'] as FeltTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                aria-label={`Màu bàn ${t}`}
                onClick={() => setFelt(t)}
                className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
                  t === 'emerald' ? 'bg-emerald-700' : t === 'royal' ? 'bg-blue-800' : 'bg-rose-900'
                } ${felt === t ? 'border-amber-300 scale-110' : 'border-white/40'}`}
              />
            ))}
            <button
              type="button"
              onClick={() => startOfflineMatch(variant, playerCount, false)}
              className="ml-1 min-h-[32px] px-2.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Chia Mới
            </button>
          </div>
        </div>
      )}

      {/* Online Lobby / Waiting Room */}
      {isOnline && (!online.roomSnapshot || online.roomSnapshot.status === 'waiting') ? (
        <OnlineCardLobbyPanel
          gameType="tien_len"
          connectionStatus={online.connectionStatus}
          playerName={online.playerName}
          onChangePlayerName={online.setPlayerName}
          defaultVariant={variant}
          lobbyRooms={online.lobbyRooms}
          roomSnapshot={online.roomSnapshot}
          errorMessage={online.errorMessage}
          onClearError={online.clearError}
          onRetryConnection={online.retryConnect}
          onRefreshLobby={online.refreshLobby}
          onQuickMatch={online.quickMatch}
          onCreateRoom={online.createRoom}
          onJoinRoom={online.joinRoom}
          onSetVariant={online.setVariant}
          onAddBot={online.addBot}
          onRemoveBot={online.removeBot}
          onStartMatch={online.startMatch}
          onLeaveRoom={online.leaveRoom}
          onBackOffline={() => setMode('ai')}
        />
      ) : (
        <div className={`grid ${isOnline ? 'lg:grid-cols-[1fr_290px]' : 'grid-cols-1'} gap-4 items-start`}>
          {/* Felt Card Table */}
          <div
            className={`relative rounded-3xl bg-gradient-to-br ${FELT_BG[felt]} border-4 border-amber-900/60 shadow-2xl p-3 sm:p-5 text-white space-y-4 overflow-hidden min-h-[460px] flex flex-col justify-between`}
          >
            {/* Subtle radial table glow */}
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.09),transparent_62%)]" />

            {/* Opponents Strip */}
            <div className="relative z-10 flex flex-wrap items-start justify-center gap-3 sm:gap-5">
              {otherSeats.map((op) => {
                const active = op.seatIndex === activeSeat && !result;
                return (
                  <div
                    key={op.seatIndex}
                    className={`rounded-2xl px-3 py-2 border backdrop-blur-sm transition-all min-w-[125px] text-center ${
                      active
                        ? 'bg-amber-500/20 border-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.35)]'
                        : 'bg-black/30 border-white/15'
                    }`}
                  >
                    <p className="font-bold text-xs truncate">
                      {op.name} {op.hasPassed ? '· Bỏ lượt' : ''}
                    </p>
                    <div className="flex items-center justify-center gap-2 mt-1 text-[11px] font-mono">
                      <span
                        className={`px-1.5 py-0.5 rounded font-bold ${
                          op.cardCount === 1 && !result
                            ? 'bg-rose-500 text-white animate-pulse'
                            : 'bg-white/15'
                        }`}
                      >
                        {op.cardCount === 1 && !result ? 'Báo 1 lá!' : `${op.cardCount} lá`}
                      </span>
                      <span className={op.score >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                        {op.score >= 0 ? `+${op.score}` : op.score}
                      </span>
                    </div>
                    <div className="flex items-center justify-center -space-x-5 mt-2">
                      {Array.from({ length: Math.min(5, op.cardCount) }).map((_, i) => (
                        <PlayingCardView key={i} faceDown size="xs" />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Center Played Combo Area */}
            <div className="relative z-10 flex flex-col items-center justify-center min-h-[130px] gap-2">
              {chopFlash && (
                <div className="ux-modal-pop inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-rose-600 text-white font-extrabold text-sm shadow-lg animate-bounce">
                  <Zap className="w-4 h-4 fill-current" />
                  {chopFlash}
                </div>
              )}

              {tableCombo ? (
                <div className="flex flex-col items-center gap-1.5">
                  <div className="flex items-center justify-center -space-x-4 sm:-space-x-3 flex-wrap">
                    {tableCombo.cards.map((c) => (
                      <PlayingCardView key={c.id} card={c} size="md" />
                    ))}
                  </div>
                  <p className="text-[11px] font-semibold px-3 py-0.5 rounded-full bg-black/40 border border-white/15 text-amber-200">
                    {lastPlayedBy !== null ? `${playersPublic[lastPlayedBy]?.name ?? ''}: ` : ''}
                    {tableCombo.label}
                  </p>
                </div>
              ) : (
                <div className="px-4 py-2 rounded-2xl border border-dashed border-white/25 bg-black/20 text-xs text-white/75">
                  Vòng mới — hãy đánh bộ bài mở đầu!
                </div>
              )}

              <p className="text-xs text-emerald-100/90 text-center max-w-md">
                {notice ?? online.errorMessage ?? lastActionText}
              </p>
            </div>

            {/* Player Hand + Action Bar */}
            <div className="relative z-10 space-y-2.5">
              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    isMyTurn
                      ? 'bg-amber-400 text-slate-950 border-amber-200 shadow-lg'
                      : 'bg-black/35 text-white/75 border-white/15'
                  }`}
                >
                  {isMyTurn
                    ? 'Đến lượt BẠN!'
                    : result
                    ? 'Ván đã kết thúc'
                    : `Lượt: ${playersPublic[activeSeat]?.name ?? '...'}`}
                </span>

                <button
                  type="button"
                  data-testid="tienlen-play-btn"
                  disabled={!canPlaySelected}
                  onClick={handlePlay}
                  className="min-h-[38px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1.5 cursor-pointer shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Đánh Bài{selectedComboPreview ? ` (${selectedComboPreview.label})` : ''}
                </button>

                <button
                  type="button"
                  data-testid="tienlen-pass-btn"
                  disabled={!isMyTurn || !tableCombo}
                  onClick={handlePass}
                  className="min-h-[38px] px-3.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 disabled:opacity-40 border border-white/15 text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                  Bỏ Lượt
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleHint}
                  className="min-h-[38px] px-3 rounded-xl bg-amber-500/25 hover:bg-amber-500/35 disabled:opacity-40 border border-amber-300/40 text-amber-200 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Gợi Ý
                </button>

                <button
                  type="button"
                  onClick={() => setSortBySuit((s) => !s)}
                  className="min-h-[38px] px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  {sortBySuit ? 'Xếp Số' : 'Xếp Chất'}
                </button>

                <button
                  type="button"
                  data-testid="tienlen-autopass-btn"
                  onClick={() => setAutoPass((v) => !v)}
                  className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
                    autoPass
                      ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-200'
                      : 'bg-white/10 border-white/15 text-white/75'
                  }`}
                >
                  {autoPass ? 'Tự bỏ lượt: Bật' : 'Tự bỏ lượt: Tắt'}
                </button>
              </div>

              {/* Fanned Hand (supports pointer swipe-to-select) */}
              <div className="flex items-end justify-center pt-4 pb-1 overflow-x-auto px-2 touch-pan-x">
                <div className="flex items-end -space-x-4 sm:-space-x-3 md:-space-x-2">
                  {myHand.map((card) => (
                    <PlayingCardView
                      key={card.id}
                      card={card}
                      size="md"
                      selected={selectedIds.includes(card.id)}
                      onPointerDown={() => handleCardPointerDown(card.id)}
                      onPointerEnter={() => handleCardPointerEnter(card.id)}
                      onClick={() => toggleSelect(card.id)}
                    />
                  ))}
                </div>
              </div>
              {isMyTurn && (
                <p className="text-center text-[10px] text-white/55">
                  Mẹo: Kéo lướt ngang qua các lá để chọn nhanh cả sảnh / đôi thông.
                </p>
              )}
            </div>

            {/* Instant Win Dramatic Reveal Banner */}
            {result && delayResultModal && (
              <div className="pointer-events-none absolute inset-x-0 top-1/2 -translate-y-1/2 z-30 flex justify-center px-4">
                <div className="ux-modal-pop rounded-2xl bg-gradient-to-r from-amber-500 via-yellow-400 to-amber-500 text-slate-950 px-6 py-3 font-display font-black text-lg shadow-2xl border-2 border-white">
                  ✨ TỚI TRẮNG: {result.instantWinLabel} — {playersPublic[result.winnerSeat]?.name}!
                </div>
              </div>
            )}

            {/* Result Modal */}
            {result && !delayResultModal && (
              <div className="ux-modal-backdrop absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/70">
                <div className="ux-modal-pop w-full max-w-sm rounded-2xl bg-slate-900/95 border border-amber-400/50 p-4 text-center space-y-3 shadow-2xl">
                  <Trophy className="w-9 h-9 text-amber-400 mx-auto" />
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-white">
                      {playersPublic[result.winnerSeat]?.name ?? 'Người thắng'} Về Nhất!
                    </h3>
                    <p className="text-xs text-amber-300 mt-0.5">
                      {result.reason === 'instant_win'
                        ? `Tới trắng: ${result.instantWinLabel}`
                        : `Luật ${activeVariant === 'nam' ? 'Miền Nam' : 'Miền Bắc'}`}
                    </p>
                    {!isOnline && lastChipDelta !== null && (
                      <p
                        className={`text-xs font-mono font-bold mt-1 ${
                          lastChipDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {lastChipDelta >= 0 ? `+${formatChips(lastChipDelta)}` : formatChips(lastChipDelta)} Xu
                        {' · '}Còn {formatChips(chips)} Xu
                      </p>
                    )}
                  </div>
                  <div className="rounded-xl bg-slate-800/90 border border-white/10 divide-y divide-white/10 text-xs text-left">
                    {result.scores.map((row) => (
                      <div key={row.seatIndex} className="flex items-center justify-between px-3 py-2 gap-2">
                        <div className="min-w-0">
                          <p className="font-bold text-white truncate">{row.name}</p>
                          <p className="text-[10.5px] text-slate-400">{row.note}</p>
                        </div>
                        <span
                          className={`font-mono font-extrabold ${
                            row.delta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {row.delta >= 0 ? `+${row.delta}` : row.delta}
                        </span>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      isOnline
                        ? online.requestRematch()
                        : startOfflineMatch(variant, playerCount, true)
                    }
                    className="w-full min-h-[40px] rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer"
                  >
                    {isOnline ? 'Sẵn Sàng Ván Tiếp' : 'Chia Ván Tiếp Theo'}
                  </button>
                </div>
              </div>
            )}
          </div>

          {isOnline && online.roomSnapshot && (
            <OnlineCardSidebar
              gameType="tien_len"
              roomSnapshot={online.roomSnapshot}
              connectionStatus={online.connectionStatus}
              onRequestRematch={online.requestRematch}
              onLeaveRoom={online.leaveRoom}
              onSendChat={online.sendChat}
            />
          )}
        </div>
      )}
    </div>
  );
}
