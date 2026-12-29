import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Eye,
  Globe,
  LogOut,
  MessageSquare,
  Play,
  Plus,
  RefreshCw,
  Send,
  Swords,
  Trash2,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import type { OnlineConnectionStatus } from '../hooks/useOnlineBoardMatch.ts';
import { extractRoomCodeFromInput } from '../utils/onlineBoardProtocol.ts';
import {
  buildCardInviteUrl,
  getCardGameLabel,
  type OnlineCardGameType,
  type OnlineCardRoomSnapshot,
  type OnlineCardRoomSummary,
} from '../utils/onlineCardProtocol.ts';
import type { TienLenVariant } from '../utils/tienLenEngine.ts';

interface OnlineCardLobbyPanelProps {
  gameType: OnlineCardGameType;
  connectionStatus: OnlineConnectionStatus;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  defaultVariant?: TienLenVariant;
  lobbyRooms: OnlineCardRoomSummary[];
  roomSnapshot: OnlineCardRoomSnapshot | null;
  errorMessage: string | null;
  onClearError: () => void;
  onRetryConnection?: () => void;
  onRefreshLobby: () => void;
  onQuickMatch: (variant?: TienLenVariant) => void;
  onCreateRoom: (opts: {
    variant?: TienLenVariant;
    maxPlayers: number;
    isPublic: boolean;
  }) => void;
  onJoinRoom: (roomCode: string, asSpectator?: boolean) => void;
  onSetVariant?: (variant: TienLenVariant) => void;
  onAddBot: () => void;
  onRemoveBot: (seatIndex?: number) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onBackOffline: () => void;
}

export function OnlineCardLobbyPanel({
  gameType,
  connectionStatus,
  playerName,
  onChangePlayerName,
  defaultVariant = 'nam',
  lobbyRooms,
  roomSnapshot,
  errorMessage,
  onClearError,
  onRetryConnection,
  onRefreshLobby,
  onQuickMatch,
  onCreateRoom,
  onJoinRoom,
  onSetVariant,
  onAddBot,
  onRemoveBot,
  onStartMatch,
  onLeaveRoom,
  onBackOffline,
}: OnlineCardLobbyPanelProps) {
  const [joinInput, setJoinInput] = useState('');
  const [variant, setVariant] = useState<TienLenVariant>(defaultVariant);
  const [maxPlayers, setMaxPlayers] = useState<number>(4);
  const [isPublic, setIsPublic] = useState(true);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const extractedCode = extractRoomCodeFromInput(joinInput);
  const gameTitle = getCardGameLabel(gameType);

  useEffect(() => {
    if (!copiedType) return;
    const t = window.setTimeout(() => setCopiedType(null), 1800);
    return () => window.clearTimeout(t);
  }, [copiedType]);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      await navigator.clipboard?.writeText(text);
      setCopiedType(type);
    } catch {
      // Clipboard blocked
    }
  };

  // Waiting room state
  if (roomSnapshot && roomSnapshot.status === 'waiting') {
    const isHost =
      typeof roomSnapshot.yourSeat === 'number' &&
      roomSnapshot.yourSeat === roomSnapshot.hostSeat;
    const inviteUrl =
      typeof window !== 'undefined'
        ? buildCardInviteUrl(window.location.origin, gameType, roomSnapshot.roomCode)
        : '';
    const emptySeats = Math.max(0, roomSnapshot.maxPlayers - roomSnapshot.players.length);
    const activeVariant = roomSnapshot.variant ?? roomSnapshot.tienLen?.variant ?? variant;

    return (
      <div
        data-testid="online-card-waiting-room"
        data-room-code={roomSnapshot.roomCode}
        className="ux-modal-pop rounded-2xl ux-liquid-dark p-4 sm:p-5 text-white space-y-4 max-w-xl mx-auto shadow-2xl"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Phòng chờ {gameTitle}
          </div>
          <div className="flex items-center gap-1.5">
            <span
              data-testid="online-card-room-code"
              className="font-mono text-xl font-extrabold tracking-[0.2em] text-amber-400"
            >
              {roomSnapshot.roomCode}
            </span>
            <button
              type="button"
              onClick={() => void copyText(roomSnapshot.roomCode, 'code')}
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              {copiedType === 'code' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-sky-400" />}
              {copiedType === 'code' ? 'Đã chép' : 'Mã'}
            </button>
          </div>
        </div>

        {errorMessage && (
          <div className="rounded-xl bg-rose-950/85 border border-rose-500/50 px-3 py-2 text-xs text-rose-100 flex items-center justify-between">
            <span>{errorMessage}</span>
            <button type="button" onClick={onClearError} className="font-bold px-1 cursor-pointer">×</button>
          </div>
        )}

        {gameType === 'tien_len' && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-slate-900/80 border border-white/10 px-3 py-2">
            <span className="text-xs font-semibold text-slate-300">Luật chơi:</span>
            <div className="flex items-center gap-1.5">
              {(['nam', 'bac'] as TienLenVariant[]).map((v) => (
                <button
                  key={v}
                  type="button"
                  disabled={!isHost}
                  onClick={() => {
                    setVariant(v);
                    onSetVariant?.(v);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                    activeVariant === v
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  } ${isHost ? 'cursor-pointer' : 'opacity-70 cursor-default'}`}
                >
                  {v === 'nam' ? 'Miền Nam (TLMN)' : 'Miền Bắc (TLMB)'}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          {roomSnapshot.players.map((p) => (
            <div
              key={p.seatIndex}
              className="rounded-xl bg-slate-900/85 border border-white/10 p-2.5 flex items-center justify-between gap-2 text-xs"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-mono uppercase text-slate-400">
                  Ghế {p.seatIndex + 1} {p.seatIndex === roomSnapshot.hostSeat ? '· Chủ phòng' : ''}
                </p>
                <p className="font-semibold text-white truncate flex items-center gap-1">
                  {p.isBot && <Bot className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                  {p.name}
                  {roomSnapshot.yourSeat === p.seatIndex ? ' (Bạn)' : ''}
                </p>
              </div>
              {isHost && p.isBot && (
                <button
                  type="button"
                  onClick={() => onRemoveBot(p.seatIndex)}
                  aria-label="Gỡ Bot"
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
          {Array.from({ length: emptySeats }).map((_, idx) => (
            <div
              key={`empty-${idx}`}
              className="rounded-xl border border-dashed border-slate-600/80 bg-slate-900/40 p-2.5 flex items-center justify-center text-xs text-slate-400"
            >
              {isHost ? (
                <button
                  type="button"
                  data-testid="online-card-add-bot-btn"
                  onClick={onAddBot}
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 font-semibold cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm Bot AI
                </button>
              ) : (
                'Đang chờ người vào...'
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void copyText(inviteUrl, 'link')}
            className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copiedType === 'link' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copiedType === 'link' ? 'Đã chép link!' : 'Chép Link Mời'}
          </button>

          {isHost ? (
            <button
              type="button"
              data-testid="online-card-start-btn"
              disabled={roomSnapshot.players.length < 2}
              onClick={onStartMatch}
              className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              Bắt Đầu Ván ({roomSnapshot.players.length}/{roomSnapshot.maxPlayers})
            </button>
          ) : (
            <div className="flex-1 min-w-[140px] min-h-[40px] px-3 rounded-xl bg-slate-800 border border-slate-700 text-amber-300 text-xs font-semibold inline-flex items-center justify-center">
              Chờ chủ phòng chia bài...
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onLeaveRoom}
          className="w-full min-h-[36px] rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Rời Phòng Chờ
        </button>
      </div>
    );
  }

  // Lobby view
  return (
    <div
      data-testid="online-card-lobby"
      className="ux-modal-pop rounded-2xl ux-liquid-dark p-4 sm:p-5 text-white space-y-3.5 max-w-xl mx-auto shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-4 h-4 text-sky-400 shrink-0" />
          <h3 className="font-display text-sm sm:text-base font-bold truncate">
            Sảnh Online · {gameTitle}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <span
            data-testid="online-card-conn-badge"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold ${
              connectionStatus === 'connected'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : connectionStatus === 'error'
                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
            }`}
          >
            {connectionStatus === 'connected' ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {connectionStatus === 'connected' ? 'Trực Tuyến' : connectionStatus === 'error' ? 'Lỗi' : 'Đang nối...'}
          </span>
          {connectionStatus !== 'connected' && onRetryConnection && (
            <button
              type="button"
              onClick={onRetryConnection}
              className="p-1.5 rounded-full bg-slate-800 hover:bg-slate-700 text-sky-300 cursor-pointer"
              aria-label="Kết nối lại"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {errorMessage && (
        <div className="rounded-xl bg-rose-950/90 border border-rose-500/50 px-3 py-2 text-xs text-rose-100 flex items-center justify-between gap-2">
          <span>{errorMessage}</span>
          <button type="button" onClick={onClearError} className="font-bold px-1 cursor-pointer">×</button>
        </div>
      )}

      <div className="grid sm:grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <label className="block text-[10px] font-mono uppercase tracking-wider text-amber-300">
            Tên Của Bạn
          </label>
          <input
            type="text"
            maxLength={24}
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder="Nhập tên..."
            className="w-full min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none text-sm text-white"
          />
        </div>
        <div className="space-y-1">
          <span className="block text-[10px] font-mono uppercase tracking-wider text-amber-300">
            Số Ghế Tối Đa
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {[2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setMaxPlayers(n)}
                className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer ${
                  maxPlayers === n
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                {n} Người
              </button>
            ))}
          </div>
        </div>
      </div>

      {gameType === 'tien_len' && (
        <div className="grid grid-cols-2 gap-2">
          {(['nam', 'bac'] as TienLenVariant[]).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVariant(v)}
              className={`min-h-[38px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                variant === v
                  ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                  : 'bg-slate-900 text-slate-300 border-slate-700'
              }`}
            >
              {v === 'nam' ? 'Luật Miền Nam (TLMN)' : 'Luật Miền Bắc (TLMB)'}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-300">
        <label className="inline-flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="w-4 h-4 accent-sky-500"
          />
          Hiện phòng công khai
        </label>
        <button
          type="button"
          onClick={onBackOffline}
          className="text-sky-400 hover:text-sky-300 font-semibold cursor-pointer"
        >
          Về Đấu Bot AI
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-testid="online-card-quick-match-btn"
          disabled={connectionStatus !== 'connected'}
          onClick={() => onQuickMatch(gameType === 'tien_len' ? variant : undefined)}
          className="min-h-[42px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Zap className="w-4 h-4 fill-current" />
          Ghép Nhanh
        </button>
        <button
          type="button"
          data-testid="online-card-create-room-btn"
          disabled={connectionStatus !== 'connected'}
          onClick={() =>
            onCreateRoom({
              variant: gameType === 'tien_len' ? variant : undefined,
              maxPlayers,
              isPublic,
            })
          }
          className="min-h-[42px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Swords className="w-4 h-4" />
          Tạo Phòng
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (extractedCode.length >= 4) onJoinRoom(extractedCode);
        }}
        className="flex gap-1.5"
      >
        <input
          type="text"
          data-testid="online-card-join-input"
          value={joinInput}
          onChange={(e) => setJoinInput(e.target.value)}
          placeholder="Nhập mã phòng hoặc link mời..."
          className="flex-1 min-h-[40px] px-3 rounded-xl bg-slate-900 border border-slate-700 font-mono text-sm text-white focus:outline-none focus:border-emerald-400"
        />
        <button
          type="submit"
          data-testid="online-card-join-btn"
          disabled={connectionStatus !== 'connected' || extractedCode.length < 4}
          className="min-h-[40px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
        >
          Vào
        </button>
      </form>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
          <span>Phòng Đang Mở ({lobbyRooms.length})</span>
          <button
            type="button"
            onClick={onRefreshLobby}
            className="inline-flex items-center gap-1 text-emerald-300 font-sans normal-case font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" />
            Làm mới
          </button>
        </div>
        <div className="max-h-32 overflow-y-auto space-y-1">
          {lobbyRooms.length === 0 ? (
            <p className="text-[11px] text-slate-400 py-2.5 text-center rounded-xl bg-slate-900/60 border border-slate-800">
              Chưa có bàn công khai — bấm Tạo Phòng rồi thêm Bot AI hoặc rủ bạn!
            </p>
          ) : (
            lobbyRooms.map((r) => (
              <div
                key={r.roomCode}
                className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-700 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-amber-400">#{r.roomCode}</span>
                    <span className="font-semibold text-white truncate">{r.hostName}</span>
                    {r.variant && (
                      <span className="px-1.5 py-0.5 rounded bg-slate-800 text-[10px] text-sky-300">
                        {r.variant === 'nam' ? 'Nam' : 'Bắc'}
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400">
                    {r.playerCount}/{r.maxPlayers} ghế{r.botCount > 0 ? ` (${r.botCount} Bot)` : ''}
                  </p>
                </div>
                {r.hasOpenSeat ? (
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.roomCode)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                  >
                    Vào Bàn
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onJoinRoom(r.roomCode, true)}
                    className="px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Xem
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

interface OnlineCardSidebarProps {
  gameType: OnlineCardGameType;
  roomSnapshot: OnlineCardRoomSnapshot;
  connectionStatus: OnlineConnectionStatus;
  onRequestRematch: () => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
}

const CARD_QUICK_CHATS = ['Chào cả bàn!', 'Bài đẹp quá!', 'Chặt đẹp!', 'Ván nữa nhé!'];

export function OnlineCardSidebar({
  gameType,
  roomSnapshot,
  connectionStatus,
  onRequestRematch,
  onLeaveRoom,
  onSendChat,
}: OnlineCardSidebarProps) {
  const [chatInput, setChatInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [chatFocused, setChatFocused] = useState(false);
  const [lastReadCount, setLastReadCount] = useState(roomSnapshot.chat.length);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    if (chatFocused) setLastReadCount(roomSnapshot.chat.length);
  }, [chatFocused, roomSnapshot.chat.length]);

  useEffect(() => {
    const last = roomSnapshot.chat[roomSnapshot.chat.length - 1];
    if (last && last.senderSeat === roomSnapshot.yourSeat && lastReadCount < roomSnapshot.chat.length) {
      setLastReadCount(roomSnapshot.chat.length);
    }
  }, [lastReadCount, roomSnapshot.chat, roomSnapshot.yourSeat]);

  useEffect(() => {
    if (!confirmLeave) return;
    const t = window.setTimeout(() => setConfirmLeave(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmLeave]);

  const unread = roomSnapshot.chat
    .slice(lastReadCount)
    .filter((m) => m.senderSeat !== roomSnapshot.yourSeat).length;

  const isPlayer = typeof roomSnapshot.yourSeat === 'number';
  const myRematch =
    isPlayer && roomSnapshot.rematchRequests.includes(roomSnapshot.yourSeat as number);

  return (
    <div
      data-testid="online-card-sidebar"
      className="rounded-2xl ux-liquid-glass p-3 space-y-3 text-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono font-bold text-slate-900 dark:text-white">
          <span className={`w-2 h-2 rounded-full ${connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-400 animate-pulse'}`} />
          #{roomSnapshot.roomCode}
          <span className="font-sans font-normal text-slate-500 dark:text-slate-400">
            · Ván {roomSnapshot.matchNumber}
          </span>
          {roomSnapshot.spectatorCount > 0 && (
            <span className="inline-flex items-center gap-0.5 text-slate-500">
              <Users className="w-3 h-3" /> {roomSnapshot.spectatorCount}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={async () => {
            if (typeof window === 'undefined') return;
            await navigator.clipboard?.writeText(
              buildCardInviteUrl(window.location.origin, gameType, roomSnapshot.roomCode)
            );
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1600);
          }}
          className="px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold inline-flex items-center gap-1 cursor-pointer"
        >
          {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Đã chép' : 'Mời'}
        </button>
      </div>

      {/* Scoreboard */}
      <div className="space-y-1">
        <p className="text-[10px] font-mono uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
          <Trophy className="w-3 h-3 text-amber-500" />
          Bảng điểm bàn
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {roomSnapshot.players.map((p) => (
            <div
              key={p.seatIndex}
              className={`rounded-lg px-2 py-1 border flex items-center justify-between gap-1 ${
                roomSnapshot.yourSeat === p.seatIndex
                  ? 'border-emerald-400 bg-emerald-500/10'
                  : 'border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-900/50'
              }`}
            >
              <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                {p.name}
              </span>
              <span className={`font-mono font-bold tabular-nums ${p.score >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                {p.score >= 0 ? `+${p.score}` : p.score}
              </span>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2">
        {roomSnapshot.status === 'finished' && isPlayer && (
          <button
            type="button"
            disabled={myRematch}
            onClick={onRequestRematch}
            className="flex-1 min-h-[34px] rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {myRematch ? 'Chờ cả bàn...' : 'Ván Mới'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (roomSnapshot.status === 'playing' && !confirmLeave) {
              setConfirmLeave(true);
              return;
            }
            setConfirmLeave(false);
            onLeaveRoom();
          }}
          className={`flex-1 min-h-[34px] rounded-xl border font-semibold inline-flex items-center justify-center gap-1 cursor-pointer ${
            confirmLeave
              ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
              : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700'
          }`}
        >
          <LogOut className="w-3.5 h-3.5" />
          {confirmLeave ? 'Xác nhận rời?' : 'Rời Bàn'}
        </button>
      </div>

      {/* Chat */}
      <div
        onClick={() => setLastReadCount(roomSnapshot.chat.length)}
        className="space-y-2 pt-2 border-t border-slate-200 dark:border-white/10"
      >
        <div className="flex items-center justify-between gap-1">
          <span className="font-bold text-slate-700 dark:text-slate-300 inline-flex items-center gap-1">
            <MessageSquare className="w-3.5 h-3.5 text-emerald-500" />
            Trò chuyện
            {unread > 0 && !chatFocused && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[9.5px] font-mono font-extrabold">
                +{unread}
              </span>
            )}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {CARD_QUICK_CHATS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onSendChat(p)}
              className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-emerald-500/20 text-[10.5px] text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>
        <div
          ref={listRef}
          data-testid="online-card-chat-list"
          className="max-h-28 min-h-[44px] overflow-y-auto space-y-1 pr-1"
        >
          {roomSnapshot.chat.length === 0 ? (
            <p className="text-[11px] text-slate-400 text-center py-1">Chưa có tin nhắn.</p>
          ) : (
            roomSnapshot.chat.map((m) => (
              <div key={m.id} className="leading-snug">
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {m.senderName}:{' '}
                </span>
                <span className="text-slate-800 dark:text-slate-200">{m.text}</span>
              </div>
            ))
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!chatInput.trim()) return;
            onSendChat(chatInput);
            setChatInput('');
          }}
          className="flex gap-1.5"
        >
          <input
            type="text"
            value={chatInput}
            onFocus={() => {
              setChatFocused(true);
              setLastReadCount(roomSnapshot.chat.length);
            }}
            onBlur={() => setChatFocused(false)}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Nhắn tin..."
            className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
          />
          <button
            type="submit"
            disabled={!chatInput.trim()}
            aria-label="Gửi tin nhắn"
            className="min-w-[34px] min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
