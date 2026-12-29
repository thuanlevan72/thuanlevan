import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpDown,
  Bot,
  Check,
  Globe,
  Layers,
  Lightbulb,
  RefreshCw,
  Send,
  Trophy,
  Volume2,
  VolumeX,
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
  canDiscardPhomCard,
  canEatPhomDiscard,
  choosePhomAiAction,
  createInitialPhomState,
  discardPhomCard,
  drawPhomFromDeck,
  eatPhomDiscard,
  findSendablePhomCards,
  finishPhomMeldSendPhase,
  phomCardValue,
  type PhomDifficulty,
  type PhomGameMode,
  type PhomGameState,
  type PhomPlayerState,
  sendPhomCardToMeld,
  solveOptimalPhomMelds,
  sortPhomHand,
} from '../utils/phomEngine.ts';
import type { PlayingCard } from '../utils/tienLenEngine.ts';
import { OnlineCardLobbyPanel, OnlineCardSidebar } from './OnlineCardPanel.tsx';
import { PlayingCardView } from './PlayingCardView.tsx';

interface PhomGameSectionProps {
  onBackHub?: () => void;
  initialOnlineRoomCode?: string | null;
}

let sharedPhomAudioCtx: AudioContext | null = null;
function getPhomAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedPhomAudioCtx || sharedPhomAudioCtx.state === 'closed') {
    sharedPhomAudioCtx = new AudioCtx();
  }
  if (sharedPhomAudioCtx.state === 'suspended') {
    void sharedPhomAudioCtx.resume().catch(() => {});
  }
  return sharedPhomAudioCtx;
}

function playPhomSfx(kind: 'card' | 'eat' | 'win' | 'error', muted: boolean): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const ctx = getPhomAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (kind === 'card') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(580, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    } else if (kind === 'eat') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.start(now);
      osc.stop(now + 0.19);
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

export default function PhomGameSection({
  onBackHub,
  initialOnlineRoomCode = null,
}: PhomGameSectionProps) {
  const [mode, setMode] = useState<PhomGameMode>(initialOnlineRoomCode ? 'online' : 'ai');
  const [playerCount, setPlayerCount] = useState<number>(4);
  const [difficulty, setDifficulty] = useState<PhomDifficulty>(2);
  const [stakePerPoint, setStakePerPoint] = useState<number>(100);
  const [chips, setChips] = useState<number>(() => loadGameHubProfile().cards.phom.chips);
  const [lastChipDelta, setLastChipDelta] = useState<number | null>(null);
  const [autoHighlightMelds, setAutoHighlightMelds] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sortBySuit, setSortBySuit] = useState(false);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scoredResultRef = useRef<object | null>(null);

  const [offlineState, setOfflineState] = useState<PhomGameState>(() =>
    createInitialPhomState({
      players: [
        { name: 'Bạn', isBot: false },
        { name: 'Bot Hà', isBot: true },
        { name: 'Bot Dũng', isBot: true },
        { name: 'Bot Mai', isBot: true },
      ],
    })
  );

  const online = useOnlineCardMatch({
    gameType: 'phom',
    enabled: mode === 'online',
    initialRoomCode: initialOnlineRoomCode,
  });

  const isOnline = mode === 'online';
  const prevWinnerRef = useRef<number | null>(null);

  const startOffline = useCallback(
    (nextCount: number = playerCount, keepScores = false) => {
      setPlayerCount(nextCount);
      const botNames = ['Bot Hà', 'Bot Dũng', 'Bot Mai'];
      setOfflineState(
        createInitialPhomState({
          players: Array.from({ length: nextCount }, (_, i) => ({
            name: i === 0 ? 'Bạn' : botNames[i - 1],
            isBot: i > 0,
            score: keepScores ? offlineState.players[i]?.score ?? 0 : 0,
          })),
          previousWinnerSeat: keepScores ? offlineState.result?.winnerSeat ?? null : null,
        })
      );
      setSelectedCardId(null);
      setNotice(null);
      setLastChipDelta(null);
    },
    [offlineState.players, offlineState.result?.winnerSeat, playerCount]
  );

  // Offline AI loop
  useEffect(() => {
    if (isOnline || offlineState.result) return;
    const activePlayer = offlineState.players[offlineState.activeSeat];
    if (!activePlayer || !activePlayer.isBot) return;
    const t = window.setTimeout(() => {
      const action = choosePhomAiAction(offlineState, activePlayer.seatIndex, difficulty);
      if (action.type === 'eat') {
        const r = eatPhomDiscard(offlineState, activePlayer.seatIndex);
        if (r.ok) {
          setOfflineState(r.nextState);
          playPhomSfx('eat', muted);
        }
      } else if (action.type === 'draw') {
        const r = drawPhomFromDeck(offlineState, activePlayer.seatIndex);
        if (r.ok) {
          setOfflineState(r.nextState);
          playPhomSfx('card', muted);
        }
      } else if (action.type === 'send') {
        const r = sendPhomCardToMeld(
          offlineState,
          activePlayer.seatIndex,
          action.cardId,
          action.targetSeat,
          action.targetMeldIndex
        );
        if (r.ok) {
          setOfflineState(r.nextState);
          playPhomSfx('card', muted);
        }
      } else if (action.type === 'finish_send') {
        const r = finishPhomMeldSendPhase(offlineState, activePlayer.seatIndex);
        if (r.ok) setOfflineState(r.nextState);
      } else {
        const r = discardPhomCard(offlineState, activePlayer.seatIndex, action.cardId);
        if (r.ok) {
          setOfflineState(r.nextState);
          playPhomSfx('card', muted);
        }
      }
    }, 680);
    return () => window.clearTimeout(t);
  }, [difficulty, isOnline, muted, offlineState]);

  // Apply Xu/Chip delta on offline match completion
  useEffect(() => {
    if (isOnline || !offlineState.result) return;
    if (scoredResultRef.current === offlineState.result) return;
    scoredResultRef.current = offlineState.result;
    const myRow = offlineState.result.scores.find((r) => r.seatIndex === 0);
    if (!myRow) return;
    const { profile, chipDelta } = applyCardRoundChips(
      'phom',
      myRow.delta,
      stakePerPoint,
      offlineState.result.winnerSeat === 0
    );
    setChips(profile.cards.phom.chips);
    setLastChipDelta(chipDelta);
  }, [isOnline, offlineState.result, stakePerPoint]);

  const mySeat = isOnline
    ? typeof online.roomSnapshot?.yourSeat === 'number'
      ? online.roomSnapshot.yourSeat
      : -1
    : 0;
  const activeSeat = isOnline
    ? online.roomSnapshot?.phom?.activeSeat ?? -1
    : offlineState.activeSeat;
  const phase = isOnline
    ? online.roomSnapshot?.phom?.phase ?? 'draw_or_eat'
    : offlineState.phase;
  const deckCount = isOnline
    ? online.roomSnapshot?.phom?.deckCount ?? 0
    : offlineState.deck.length;
  const roundNumber = isOnline
    ? online.roomSnapshot?.phom?.roundNumber ?? 1
    : offlineState.roundNumber;
  const lastActionText = isOnline
    ? online.roomSnapshot?.phom?.lastActionText ?? ''
    : offlineState.lastActionText;
  const result = isOnline
    ? online.roomSnapshot?.phom?.result ?? null
    : offlineState.result;

  const isMyTurn =
    !result &&
    mySeat >= 0 &&
    activeSeat === mySeat &&
    (!isOnline || online.roomSnapshot?.status === 'playing');

  const rawMyHand: PlayingCard[] = useMemo(() => {
    if (isOnline) return online.roomSnapshot?.yourHand ?? [];
    return offlineState.players[0]?.hand ?? [];
  }, [isOnline, offlineState.players, online.roomSnapshot?.yourHand]);

  const myLockedIds: string[] = useMemo(() => {
    if (isOnline) return online.roomSnapshot?.phom?.yourLockedEatCardIds ?? [];
    return offlineState.players[0]?.lockedEatCardIds ?? [];
  }, [isOnline, offlineState.players, online.roomSnapshot?.phom?.yourLockedEatCardIds]);

  const eatableCard: PlayingCard | null = useMemo(() => {
    if (isOnline) return online.roomSnapshot?.phom?.eatableDiscardCard ?? null;
    return canEatPhomDiscard(offlineState, 0);
  }, [isOnline, offlineState, online.roomSnapshot?.phom?.eatableDiscardCard]);

  const optimalPlan = useMemo(
    () => solveOptimalPhomMelds(rawMyHand, myLockedIds),
    [myLockedIds, rawMyHand]
  );

  const meldCardIds = useMemo(() => {
    const s = new Set<string>();
    for (const m of optimalPlan.melds) {
      for (const c of m.cards) s.add(c.id);
    }
    return s;
  }, [optimalPlan.melds]);

  const myHand = useMemo(() => {
    if (!sortBySuit) return sortPhomHand(rawMyHand);
    return [...rawMyHand].sort((a, b) =>
      a.suit !== b.suit ? a.suit - b.suit : phomCardValue(a) - phomCardValue(b)
    );
  }, [rawMyHand, sortBySuit]);

  const playersView = useMemo(() => {
    if (isOnline && online.roomSnapshot) return online.roomSnapshot.players;
    return offlineState.players.map((p) => ({
      seatIndex: p.seatIndex,
      name: p.name,
      isBot: p.isBot,
      connected: true,
      disconnectedAt: null,
      left: false,
      score: p.score,
      cardCount: p.hand.length,
      discards: p.discards,
      discardCount: p.discardCount,
      eatenCount: p.eatenCards.length,
      melds: p.melds,
      hasLaidMelds: p.hasLaidMelds,
    }));
  }, [isOnline, offlineState.players, online.roomSnapshot]);

  const sendables = useMemo(() => {
    if (!isMyTurn || phase !== 'meld_send') return [];
    const pseudoPlayers: PhomPlayerState[] = playersView.map((p) => ({
      seatIndex: p.seatIndex,
      name: p.name,
      isBot: p.isBot,
      hand: p.seatIndex === mySeat ? rawMyHand : [],
      discards: p.discards ?? [],
      discardCount: p.discardCount ?? 0,
      eatenCards: [],
      lockedEatCardIds: p.seatIndex === mySeat ? myLockedIds : [],
      melds: p.melds ?? [],
      hasLaidMelds: Boolean(p.hasLaidMelds),
      score: p.score,
    }));
    return findSendablePhomCards(rawMyHand, pseudoPlayers, mySeat);
  }, [isMyTurn, myLockedIds, mySeat, phase, playersView, rawMyHand]);

  useEffect(() => {
    const w = result?.winnerSeat ?? null;
    if (w !== null && w !== prevWinnerRef.current) {
      playPhomSfx('win', muted);
    }
    prevWinnerRef.current = w;
  }, [muted, result?.winnerSeat]);

  useEffect(() => {
    if (selectedCardId && !rawMyHand.some((c) => c.id === selectedCardId)) {
      setSelectedCardId(null);
    }
  }, [rawMyHand, selectedCardId]);

  const handleDraw = () => {
    if (!isMyTurn || phase !== 'draw_or_eat') return;
    setNotice(null);
    if (isOnline) {
      online.phomDraw();
      playPhomSfx('card', muted);
    } else {
      const r = drawPhomFromDeck(offlineState, 0);
      if (!r.ok) {
        setNotice(r.message);
        playPhomSfx('error', muted);
        return;
      }
      setOfflineState(r.nextState);
      playPhomSfx('card', muted);
    }
  };

  const handleEat = () => {
    if (!isMyTurn || phase !== 'draw_or_eat' || !eatableCard) return;
    setNotice(null);
    if (isOnline) {
      online.phomEat();
      playPhomSfx('eat', muted);
    } else {
      const r = eatPhomDiscard(offlineState, 0);
      if (!r.ok) {
        setNotice(r.message);
        playPhomSfx('error', muted);
        return;
      }
      setOfflineState(r.nextState);
      playPhomSfx('eat', muted);
    }
  };

  const handleDiscard = () => {
    if (!isMyTurn || phase !== 'discard' || !selectedCardId) return;
    setNotice(null);
    if (isOnline) {
      online.phomDiscard(selectedCardId);
      setSelectedCardId(null);
      playPhomSfx('card', muted);
    } else {
      const r = discardPhomCard(offlineState, 0, selectedCardId);
      if (!r.ok) {
        setNotice(r.message);
        playPhomSfx('error', muted);
        return;
      }
      setOfflineState(r.nextState);
      setSelectedCardId(null);
      playPhomSfx('card', muted);
    }
  };

  const handleSend = (cardId: string, targetSeat: number, targetMeldIndex: number) => {
    if (!isMyTurn || phase !== 'meld_send') return;
    setNotice(null);
    if (isOnline) {
      online.phomSend(cardId, targetSeat, targetMeldIndex);
    } else {
      const r = sendPhomCardToMeld(offlineState, 0, cardId, targetSeat, targetMeldIndex);
      if (!r.ok) {
        setNotice(r.message);
        return;
      }
      setOfflineState(r.nextState);
    }
    playPhomSfx('card', muted);
  };

  const handleFinishSend = () => {
    if (!isMyTurn || phase !== 'meld_send') return;
    if (isOnline) online.phomFinishSend();
    else {
      const r = finishPhomMeldSendPhase(offlineState, 0);
      if (r.ok) setOfflineState(r.nextState);
    }
  };

  const handleHint = () => {
    if (!isMyTurn) return;
    if (phase === 'draw_or_eat') {
      setNotice(eatableCard ? 'Gợi ý: Nên Ăn Bài để ghép Phỏm ngay!' : 'Gợi ý: Bốc 1 lá từ Nọc.');
      return;
    }
    if (phase === 'meld_send') {
      setNotice(
        sendables.length > 0
          ? 'Gợi ý: Bấm Gửi Bài để giảm điểm rác.'
          : 'Bấm "Chuyển Đánh Rác" để đánh lá cuối.'
      );
      return;
    }
    const candidates = optimalPlan.deadwoodCards.filter((c) =>
      isOnline ? !myLockedIds.includes(c.id) : canDiscardPhomCard(offlineState, 0, c.id)
    );
    const best = [...candidates].sort((a, b) => phomCardValue(b) - phomCardValue(a))[0];
    if (best) {
      setSelectedCardId(best.id);
      setNotice(`Gợi ý đánh lá rác điểm cao nhất (${phomCardValue(best)} điểm).`);
    }
  };

  const myPlayerView = playersView.find((p) => p.seatIndex === mySeat);
  const opponents = playersView.filter((p) => p.seatIndex !== mySeat);
  const lastDiscardBy = isOnline
    ? online.roomSnapshot?.phom?.lastDiscardBy ?? null
    : offlineState.lastDiscardBy;
  const latestDiscardInfo = useMemo(() => {
    if (lastDiscardBy === null) return null;
    const p = playersView.find((pl) => pl.seatIndex === lastDiscardBy);
    const list = p?.discards ?? [];
    if (list.length === 0) return null;
    return { name: p?.name ?? '', card: list[list.length - 1] };
  }, [lastDiscardBy, playersView]);

  return (
    <div className="space-y-4">
      {/* Top Bar */}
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
          <h2 className="font-display text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            Phỏm (Tá Lả)
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[10px] font-mono font-bold">
              Vòng {roundNumber}/4
            </span>
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/10">
            <button
              type="button"
              data-testid="phom-mode-ai"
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
              data-testid="phom-mode-online"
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
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Bật âm' : 'Tắt âm'}
            className="min-h-[34px] min-w-[34px] rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-slate-900 inline-flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Offline controls */}
      {!isOnline && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl ux-liquid-glass px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-500 dark:text-slate-400 font-semibold">Bàn:</span>
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => startOffline(n, false)}
                className={`min-h-[30px] px-2.5 rounded-lg font-bold border cursor-pointer ${
                  playerCount === n
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {n}P
              </button>
            ))}
            <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />
            {([1, 2, 3] as PhomDifficulty[]).map((d) => (
              <button
                key={d}
                type="button"
                data-testid={`phom-ai-${d}`}
                onClick={() => setDifficulty(d)}
                title={d === 1 ? 'Tân Thủ' : d === 2 ? 'Thợ Bài (giữ cạ)' : 'Cao Thủ (giữ cạ + né chốt)'}
                className={`min-h-[30px] px-2 rounded-lg font-semibold border cursor-pointer ${
                  difficulty === d
                    ? 'bg-sky-500 text-slate-950 border-sky-300'
                    : 'bg-white/60 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'
                }`}
              >
                {d === 1 ? 'AI Dễ' : d === 2 ? 'AI Vừa' : 'AI Cao'}
              </button>
            ))}
            <span className="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-0.5" />
            {CARD_STAKE_OPTIONS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStakePerPoint(st)}
                className={`min-h-[30px] px-2 rounded-lg font-mono font-bold border cursor-pointer ${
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
              data-testid="phom-chips-badge"
              className="min-h-[30px] px-2.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-800 dark:text-amber-300 font-mono font-extrabold inline-flex items-center"
            >
              💰 {formatChips(chips)} Xu
            </span>
            {chips < CARD_BANKRUPT_THRESHOLD && (
              <button
                type="button"
                onClick={() => {
                  const aid = claimBankruptAid('phom');
                  if (aid.granted > 0) {
                    setChips(aid.profile.cards.phom.chips);
                    setNotice(`Đã nhận +${formatChips(aid.granted)} Xu cứu trợ!`);
                  }
                }}
                className="min-h-[30px] px-2.5 rounded-lg bg-emerald-500 text-slate-950 font-bold cursor-pointer"
              >
                +1.500 Xu
              </button>
            )}
            <button
              type="button"
              onClick={() => startOffline(playerCount, false)}
              className="min-h-[30px] px-3 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Chia Ván Mới
            </button>
          </div>
        </div>
      )}

      {/* Online Lobby / Waiting */}
      {isOnline && (!online.roomSnapshot || online.roomSnapshot.status === 'waiting') ? (
        <OnlineCardLobbyPanel
          gameType="phom"
          connectionStatus={online.connectionStatus}
          playerName={online.playerName}
          onChangePlayerName={online.setPlayerName}
          lobbyRooms={online.lobbyRooms}
          roomSnapshot={online.roomSnapshot}
          errorMessage={online.errorMessage}
          onClearError={online.clearError}
          onRetryConnection={online.retryConnect}
          onRefreshLobby={online.refreshLobby}
          onQuickMatch={() => online.quickMatch()}
          onCreateRoom={online.createRoom}
          onJoinRoom={online.joinRoom}
          onAddBot={online.addBot}
          onRemoveBot={online.removeBot}
          onStartMatch={online.startMatch}
          onLeaveRoom={online.leaveRoom}
          onBackOffline={() => setMode('ai')}
        />
      ) : (
        <div className={`grid ${isOnline ? 'lg:grid-cols-[1fr_290px]' : 'grid-cols-1'} gap-4 items-start`}>
          {/* Felt Table */}
          <div className="relative rounded-3xl bg-gradient-to-br from-[#0F3F38] via-[#0B2E29] to-[#061C19] border-4 border-amber-900/60 shadow-2xl p-3 sm:p-5 text-white space-y-4 overflow-hidden min-h-[500px] flex flex-col justify-between">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(255,255,255,0.08),transparent_62%)]" />

            {/* Opponents */}
            <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {opponents.map((op) => {
                const active = op.seatIndex === activeSeat && !result;
                return (
                  <div
                    key={op.seatIndex}
                    className={`rounded-2xl p-2.5 border backdrop-blur-sm space-y-1.5 ${
                      active
                        ? 'bg-amber-500/20 border-amber-300 shadow-[0_0_18px_rgba(251,191,36,0.3)]'
                        : 'bg-black/30 border-white/15'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold truncate">{op.name}</span>
                      <span className="font-mono text-[10.5px]">
                        {op.cardCount} lá ·{' '}
                        <span className={op.score >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                          {op.score >= 0 ? `+${op.score}` : op.score}
                        </span>
                      </span>
                    </div>
                    {op.discards && op.discards.length > 0 && (
                      <div className="flex items-center gap-1 flex-wrap">
                        <span className="text-[9.5px] uppercase font-mono text-white/55">Rác:</span>
                        {op.discards.map((d) => (
                          <PlayingCardView key={d.id} card={d} size="xs" />
                        ))}
                      </div>
                    )}
                    {op.melds && op.melds.length > 0 && (
                      <div className="space-y-1">
                        {op.melds.map((m, mi) => (
                          <div key={mi} className="flex items-center gap-1 flex-wrap">
                            <span className="text-[9.5px] text-emerald-300 font-bold">{m.label}:</span>
                            {m.cards.map((c) => (
                              <PlayingCardView key={c.id} card={c} size="xs" highlighted />
                            ))}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Center Deck (Nọc) + Eat Prompt */}
            <div className="relative z-10 flex flex-col items-center justify-center gap-2.5 py-2">
              <div className="flex items-center gap-6">
                {/* Clickable Nọc Pile */}
                <button
                  type="button"
                  data-testid="phom-draw-btn"
                  disabled={!isMyTurn || phase !== 'draw_or_eat'}
                  onClick={handleDraw}
                  className="group flex flex-col items-center gap-1 disabled:opacity-60 cursor-pointer"
                >
                  <div className="relative">
                    <PlayingCardView faceDown size="md" className="group-hover:scale-105 transition-transform" />
                    <span className="absolute inset-0 flex items-center justify-center font-mono font-extrabold text-lg text-amber-300 drop-shadow">
                      {deckCount}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-amber-200">
                    Bốc Nọc
                  </span>
                </button>

                {/* Eatable Discard Highlight */}
                {eatableCard && isMyTurn && phase === 'draw_or_eat' ? (
                  <button
                    type="button"
                    data-testid="phom-eat-btn"
                    onClick={handleEat}
                    className="ux-modal-pop flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <PlayingCardView card={eatableCard} size="md" highlighted badge="Ăn được!" />
                    <span className="text-[11px] font-extrabold text-emerald-300">
                      Bấm Ăn Bài!
                    </span>
                  </button>
                ) : latestDiscardInfo ? (
                  <div className="flex flex-col items-center gap-1 opacity-95">
                    <PlayingCardView card={latestDiscardInfo.card} size="md" />
                    <span className="text-[10.5px] font-semibold text-white/75">
                      Rác mới: {latestDiscardInfo.name}
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Sendable melds banner on Round 4 */}
              {sendables.length > 0 && isMyTurn && phase === 'meld_send' && (
                <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-emerald-950/80 border border-emerald-400/50 px-3 py-2 text-xs">
                  <span className="font-bold text-emerald-300">Có thể gửi bài:</span>
                  {sendables.map((s, idx) => (
                    <button
                      key={`${s.card.id}-${idx}`}
                      type="button"
                      onClick={() => handleSend(s.card.id, s.targetSeat, s.targetMeldIndex)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Gửi vào {s.targetMeldLabel}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleFinishSend}
                    className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-white font-semibold cursor-pointer"
                  >
                    Chuyển Đánh Rác
                  </button>
                </div>
              )}

              <p className="text-xs text-emerald-100/90 text-center max-w-md">
                {notice ?? online.errorMessage ?? lastActionText}
              </p>
            </div>

            {/* Player Hand & Laid Melds */}
            <div className="relative z-10 space-y-2.5">
              {/* My Discards + Laid Melds */}
              {(myPlayerView?.discards?.length || myPlayerView?.melds?.length) ? (
                <div className="flex flex-wrap items-center justify-center gap-4 text-[11px]">
                  {myPlayerView?.discards && myPlayerView.discards.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span className="text-white/60 font-mono uppercase">Rác của bạn:</span>
                      {myPlayerView.discards.map((d) => (
                        <PlayingCardView key={d.id} card={d} size="xs" />
                      ))}
                    </div>
                  )}
                  {myPlayerView?.melds && myPlayerView.melds.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-emerald-300 font-bold">Phỏm đã hạ:</span>
                      {myPlayerView.melds.map((m, i) => (
                        <div key={i} className="flex items-center gap-0.5">
                          {m.cards.map((c) => (
                            <PlayingCardView key={c.id} card={c} size="xs" highlighted />
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : null}

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-center gap-2">
                {autoHighlightMelds && (
                  <span className="px-2.5 py-1 rounded-full bg-black/40 border border-white/15 text-[11px] font-mono inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-emerald-300" />
                    {optimalPlan.melds.length} Phỏm · Rác {optimalPlan.deadwoodPoints}đ
                  </span>
                )}

                <button
                  type="button"
                  data-testid="phom-auto-highlight-btn"
                  onClick={() => setAutoHighlightMelds((v) => !v)}
                  className={`min-h-[36px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${
                    autoHighlightMelds
                      ? 'bg-emerald-500/25 border-emerald-300/60 text-emerald-200'
                      : 'bg-white/10 border-white/15 text-white/80'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  {autoHighlightMelds ? 'Đang soi Phỏm' : 'Tự xếp gợi ý'}
                </button>

                {isMyTurn && phase === 'meld_send' && (
                  <button
                    type="button"
                    onClick={handleFinishSend}
                    className="min-h-[36px] px-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-extrabold cursor-pointer"
                  >
                    Xong Gửi → Đánh Rác
                  </button>
                )}

                <button
                  type="button"
                  data-testid="phom-discard-btn"
                  disabled={!isMyTurn || phase !== 'discard' || !selectedCardId}
                  onClick={handleDiscard}
                  className="min-h-[36px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 text-slate-950 font-extrabold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  Đánh Lá Rác
                </button>

                <button
                  type="button"
                  disabled={!isMyTurn}
                  onClick={handleHint}
                  className="min-h-[36px] px-3 rounded-xl bg-amber-500/25 border border-amber-300/40 text-amber-200 disabled:opacity-40 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Gợi Ý
                </button>

                <button
                  type="button"
                  onClick={() => setSortBySuit((s) => !s)}
                  className="min-h-[36px] px-3 rounded-xl bg-white/10 border border-white/15 text-white font-semibold text-xs inline-flex items-center gap-1 cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5" />
                  {sortBySuit ? 'Xếp Số' : 'Xếp Chất'}
                </button>
              </div>

              {/* Hand Cards */}
              <div className="flex items-end justify-center pt-4 pb-1 overflow-x-auto px-2">
                <div className="flex items-end -space-x-3 sm:-space-x-2">
                  {myHand.map((card) => {
                    const inMeld = meldCardIds.has(card.id);
                    const locked = myLockedIds.includes(card.id);
                    return (
                      <PlayingCardView
                        key={card.id}
                        card={card}
                        size="md"
                        selected={selectedCardId === card.id}
                        highlighted={autoHighlightMelds && inMeld && selectedCardId !== card.id}
                        locked={locked}
                        badge={locked ? 'Đã ăn' : autoHighlightMelds && inMeld ? 'Phỏm' : undefined}
                        onClick={() => {
                          if (!isMyTurn || phase !== 'discard') return;
                          setSelectedCardId((prev) => (prev === card.id ? null : card.id));
                          setNotice(null);
                        }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Result Modal */}
            {result && (
              <div className="ux-modal-backdrop absolute inset-0 z-30 flex items-center justify-center p-4 bg-slate-950/75">
                <div className="ux-modal-pop w-full max-w-sm rounded-2xl bg-slate-900/95 border border-amber-400/50 p-4 text-center space-y-3 shadow-2xl">
                  <Trophy className="w-9 h-9 text-amber-400 mx-auto" />
                  <div>
                    <h3 className="font-display text-lg font-extrabold text-white">
                      {result.reason === 'u_tron'
                        ? `${playersView[result.winnerSeat]?.name} Ù TRÒN!`
                        : result.reason === 'u'
                        ? `${playersView[result.winnerSeat]?.name} Ù!`
                        : `${playersView[result.winnerSeat]?.name} Về Nhất!`}
                    </h3>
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
                      <div key={row.seatIndex} className="flex items-center justify-between px-3 py-2">
                        <div>
                          <p className="font-bold text-white">{row.name}</p>
                          <p className="text-[10.5px] text-slate-400">
                            {row.rankLabel} · {row.deadwoodPoints} điểm rác
                          </p>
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
                      isOnline ? online.requestRematch() : startOffline(playerCount, true)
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
              gameType="phom"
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
