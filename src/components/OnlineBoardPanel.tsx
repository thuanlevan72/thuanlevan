import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  Flag,
  Globe,
  Handshake,
  LogOut,
  MessageSquare,
  PauseCircle,
  Play,
  RefreshCw,
  Send,
  Swords,
  Trophy,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import type {
  OnlineConnectionStatus,
  OnlineErrorMeta,
} from '../hooks/useOnlineBoardMatch.ts';
import {
  buildOnlineInviteUrl,
  DISCONNECT_CLAIM_GRACE_MS,
  extractRoomCodeFromInput,
  getGameLabel,
  getSeatLabel,
  getSeatsForGame,
  getTimeControlConfig,
  ONLINE_TIME_CONTROLS,
  OnlineBoardGameType,
  OnlineRoomSnapshot,
  OnlineRoomSummary,
  OnlineSeatPreference,
  OnlineTimeControlId,
  type ResumableOnlineMatch,
} from '../utils/onlineBoardProtocol.ts';
import type { GoBoardSize } from '../utils/goEngine.ts';

interface OnlineBoardLobbyOverlayProps {
  gameType: OnlineBoardGameType;
  connectionStatus: OnlineConnectionStatus;
  playerName: string;
  onChangePlayerName: (name: string) => void;
  lobbyRooms: OnlineRoomSummary[];
  roomSnapshot: OnlineRoomSnapshot | null;
  resumableMatch?: ResumableOnlineMatch | null;
  errorMessage: string | null;
  errorMeta?: OnlineErrorMeta | null;
  onClearError: () => void;
  onQuickMatch: (timeControl: OnlineTimeControlId) => void;
  onCreateRoom: (options: {
    seatPref: OnlineSeatPreference;
    isPublic: boolean;
    timeControl: OnlineTimeControlId;
    boardSize?: GoBoardSize;
  }) => void;
  defaultBoardSize?: GoBoardSize;
  onJoinRoom: (roomCode: string, options?: { asSpectator?: boolean }) => void;
  onResumeMatch?: (roomCode: string) => void;
  onAbandonResumable?: (roomCode: string) => void;
  onRefreshLobby?: () => void;
  onSwitchGameWithRoom?: (targetGame: OnlineBoardGameType, roomCode: string) => void;
  onLeaveRoom: () => void;
  onBackOffline: () => void;
  onRetryConnection?: () => void;
}

export function OnlineBoardLobbyOverlay({
  gameType,
  connectionStatus,
  playerName,
  onChangePlayerName,
  lobbyRooms,
  roomSnapshot,
  resumableMatch = null,
  errorMessage,
  errorMeta = null,
  onClearError,
  onQuickMatch,
  onCreateRoom,
  defaultBoardSize = 9,
  onJoinRoom,
  onResumeMatch,
  onAbandonResumable,
  onRefreshLobby,
  onSwitchGameWithRoom,
  onLeaveRoom,
  onBackOffline,
  onRetryConnection,
}: OnlineBoardLobbyOverlayProps) {
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [seatPref, setSeatPref] = useState<OnlineSeatPreference>('first');
  const [timeControl, setTimeControl] = useState<OnlineTimeControlId>('untimed');
  const [boardSize, setBoardSize] = useState<GoBoardSize>(defaultBoardSize);
  const [isPublic, setIsPublic] = useState(true);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);
  const [isRefreshingLobby, setIsRefreshingLobby] = useState(false);
  const [confirmAbandon, setConfirmAbandon] = useState(false);

  useEffect(() => {
    if (!confirmAbandon) return;
    const t = window.setTimeout(() => setConfirmAbandon(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmAbandon]);

  const extractedJoinCode = extractRoomCodeFromInput(joinCodeInput);

  useEffect(() => {
    if (!copiedType) return;
    const t = window.setTimeout(() => setCopiedType(null), 1800);
    return () => window.clearTimeout(t);
  }, [copiedType]);

  const copyText = async (text: string, type: 'code' | 'link') => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        document.execCommand('copy');
        document.body.removeChild(area);
      }
      setCopiedType(type);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  const firstSeatShort = gameType === 'chess' ? 'Trắng' : gameType === 'go' ? 'Đen' : 'Đỏ';
  const secondSeatShort = gameType === 'go' ? 'Trắng' : 'Đen';
  const gameTitle = getGameLabel(gameType);

  // Waiting Room View inside overlay
  if (roomSnapshot && roomSnapshot.status === 'waiting') {
    const inviteUrl =
      typeof window !== 'undefined'
        ? buildOnlineInviteUrl(window.location.origin, gameType, roomSnapshot.roomCode)
        : '';
    const [firstSeat, secondSeat] = getSeatsForGame(gameType);
    const p1 = roomSnapshot.players[firstSeat];
    const p2 = roomSnapshot.players[secondSeat];
    const tcCfg = getTimeControlConfig(roomSnapshot.timeControl);

    return (
      <div
        role="region"
        aria-label="Phòng chờ đối thủ trực tuyến"
        data-testid="online-waiting-room"
        data-room-code={roomSnapshot.roomCode}
        className="ux-modal-backdrop absolute inset-0 flex flex-col items-center justify-center p-3 sm:p-5 text-white overflow-y-auto bg-[#060B09]/72 backdrop-blur-md"
      >
        <div className="ux-modal-pop ux-liquid-dark rounded-3xl p-4 sm:p-5 w-full max-w-md space-y-3 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
            Đang chờ đối thủ vào bàn...
          </div>

          <div className="rounded-2xl bg-slate-900/95 border border-slate-700 p-4 space-y-3">
            <div className="space-y-1">
              <p className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                Mã Phòng Thi Đấu · {tcCfg.label}
              </p>
              <div className="flex items-center justify-center gap-2">
                <span
                  data-testid="online-room-code-display"
                  className="font-mono text-2xl sm:text-3xl font-extrabold tracking-[0.22em] text-amber-400"
                >
                  {roomSnapshot.roomCode}
                </span>
                <button
                  type="button"
                  data-testid="online-copy-code-btn"
                  onClick={() => void copyText(roomSnapshot.roomCode, 'code')}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedType === 'code' ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      Đã Chép
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-sky-400" />
                      Chép Mã
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-left text-xs">
              <div className="rounded-xl p-2.5 bg-slate-800/90 border border-slate-700">
                <p className="text-[10px] font-mono uppercase text-slate-400">
                  {getSeatLabel(gameType, firstSeat)}
                </p>
                <p className="font-semibold text-white truncate mt-0.5">
                  {p1 ? `${p1.name}${roomSnapshot.yourSeat === firstSeat ? ' (Bạn)' : ''}` : 'Đang trống...'}
                </p>
              </div>
              <div className="rounded-xl p-2.5 bg-slate-800/90 border border-slate-700">
                <p className="text-[10px] font-mono uppercase text-slate-400">
                  {getSeatLabel(gameType, secondSeat)}
                </p>
                <p className="font-semibold text-white truncate mt-0.5">
                  {p2 ? `${p2.name}${roomSnapshot.yourSeat === secondSeat ? ' (Bạn)' : ''}` : 'Đang chờ người vào...'}
                </p>
              </div>
            </div>

            <button
              type="button"
              data-testid="online-copy-invite-btn"
              onClick={() => void copyText(inviteUrl, 'link')}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              {copiedType === 'link' ? (
                <>
                  <Check className="w-4 h-4" />
                  Đã Sao Chép Link Mời!
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  Sao Chép Link Mời Bạn Bè
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            data-testid="online-leave-waiting-btn"
            onClick={onLeaveRoom}
            className="min-h-[38px] px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Hủy &amp; Quay Lại Sảnh
          </button>
        </div>
      </div>
    );
  }

  // Lobby View (Create / Join / Quick Match / Open Rooms)
  return (
    <div
      role="region"
      aria-label={`Sảnh Chơi Online ${gameTitle}`}
      data-testid="online-lobby-overlay"
      className="ux-modal-backdrop absolute inset-0 flex flex-col items-center p-3 sm:p-4 text-white overflow-y-auto overscroll-contain bg-[#060B09]/72 backdrop-blur-md"
    >
      <div className="ux-modal-pop ux-liquid-dark rounded-3xl p-4 sm:p-5 w-full max-w-md my-auto space-y-2.5 text-left">
        {/* Header + Server Connection Status */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="w-4 h-4 text-sky-400 shrink-0" />
            <h3 className="font-display text-xs sm:text-base font-bold leading-tight">
              Đấu Trường Online · {gameTitle}
            </h3>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              data-testid="online-connection-badge"
              className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-mono font-semibold whitespace-nowrap ${
                connectionStatus === 'connected'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : connectionStatus === 'error'
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}
            >
              {connectionStatus === 'connected' ? (
                <>
                  <Wifi className="w-3 h-3" />
                  Trực Tuyến
                </>
              ) : connectionStatus === 'error' ? (
                <>
                  <WifiOff className="w-3 h-3" />
                  Lỗi kết nối
                </>
              ) : (
                <>
                  <WifiOff className="w-3 h-3" />
                  Đang kết nối...
                </>
              )}
            </span>
            {connectionStatus !== 'connected' && onRetryConnection && (
              <button
                type="button"
                data-testid="online-retry-btn"
                onClick={onRetryConnection}
                title="Thử kết nối lại"
                aria-label="Thử kết nối lại"
                className="min-w-[36px] min-h-[36px] inline-flex items-center justify-center rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-sky-300 cursor-pointer touch-manipulation"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            data-testid="online-error-banner"
            className="rounded-xl bg-rose-950/90 border border-rose-500/60 px-3 py-2 text-xs text-rose-100 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={onClearError}
                className="text-rose-300 hover:text-white font-bold px-1.5 cursor-pointer"
                aria-label="Đóng thông báo lỗi"
              >
                ×
              </button>
            </div>
            {errorMeta?.code === 'GAME_MISMATCH' &&
              errorMeta.targetGameType &&
              errorMeta.attemptedRoomCode &&
              onSwitchGameWithRoom && (
                <button
                  type="button"
                  data-testid="online-switch-game-room-btn"
                  onClick={() => {
                    onClearError();
                    onSwitchGameWithRoom(errorMeta.targetGameType!, errorMeta.attemptedRoomCode!);
                  }}
                  className="w-full min-h-[34px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
                >
                  Chuyển sang {getGameLabel(errorMeta.targetGameType)} &amp; Vào Phòng #{errorMeta.attemptedRoomCode}
                </button>
              )}
          </div>
        )}

        {resumableMatch && (
          <div
            data-testid="online-resumable-banner"
            className="rounded-xl bg-emerald-950/80 border border-emerald-500/60 px-3 py-2.5 text-xs space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  Ván Đấu Đang Dở · Phòng #{resumableMatch.roomCode}
                </p>
                <p className="text-[11px] text-emerald-100/85 truncate mt-0.5">
                  Đối thủ: {resumableMatch.opponentName ?? 'Kỳ thủ'} · {resumableMatch.moveCount} nước ·{' '}
                  {getTimeControlConfig(resumableMatch.timeControl).shortLabel}
                </p>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                data-testid="online-resume-match-btn"
                disabled={connectionStatus !== 'connected'}
                onClick={() =>
                  onResumeMatch
                    ? onResumeMatch(resumableMatch.roomCode)
                    : onJoinRoom(resumableMatch.roomCode)
                }
                className="col-span-2 min-h-[36px] px-3 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Tiếp Tục Đánh Ngay
              </button>
              <button
                type="button"
                data-testid="online-abandon-resumable-btn"
                onClick={() => {
                  if (!confirmAbandon) {
                    setConfirmAbandon(true);
                    return;
                  }
                  setConfirmAbandon(false);
                  onAbandonResumable?.(resumableMatch.roomCode);
                }}
                className={`min-h-[36px] px-2 py-1 rounded-lg border font-semibold text-[11px] cursor-pointer transition-colors ${
                  confirmAbandon
                    ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-400 animate-pulse'
                    : 'bg-slate-800 hover:bg-rose-900/70 text-slate-200 hover:text-rose-200 border-slate-700'
                }`}
              >
                {confirmAbandon ? 'Chắc chắn?' : 'Hủy Ván'}
              </button>
            </div>
          </div>
        )}

        {/* Player Name Input */}
        <div className="space-y-1">
          <label
            htmlFor={`online-name-${gameType}`}
            className="block text-[10px] font-mono uppercase tracking-wider text-amber-300"
          >
            Tên Kỳ Thủ Của Bạn
          </label>
          <input
            id={`online-name-${gameType}`}
            data-testid="online-player-name-input"
            type="text"
            maxLength={24}
            value={playerName}
            onChange={(e) => onChangePlayerName(e.target.value)}
            placeholder="Nhập tên của bạn..."
            className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-sky-400 focus:outline-none text-base sm:text-sm text-white"
          />
        </div>

        {/* Time Control Selector */}
        <div className="space-y-1">
          <span className="block text-[10px] font-mono uppercase tracking-wider text-amber-300">
            Thời Gian Thi Đấu
          </span>
          <div className="grid grid-cols-4 gap-1.5">
            {ONLINE_TIME_CONTROLS.map((tc) => (
              <button
                key={tc.id}
                type="button"
                onClick={() => setTimeControl(tc.id)}
                className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer touch-manipulation ${
                  timeControl === tc.id
                    ? 'bg-sky-500 text-slate-950 border-sky-300 font-bold'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-slate-500'
                }`}
              >
                {tc.shortLabel}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Match + Create Room Controls */}
        <div className="rounded-xl bg-slate-900/90 border border-slate-700/90 p-2.5 space-y-2">
          {gameType === 'go' && (
            <div className="grid grid-cols-3 gap-1.5">
              {([9, 13, 19] as GoBoardSize[]).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setBoardSize(sz)}
                  className={`min-h-[34px] px-1.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                    boardSize === sz
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-slate-800 text-slate-300 border-slate-700'
                  }`}
                >
                  Bàn {sz}×{sz}
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'first', short: firstSeatShort, sub: 'Đi Trước' },
                { id: 'second', short: secondSeatShort, sub: 'Đi Sau' },
                { id: 'random', short: 'Ngẫu Nhiên', sub: '' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSeatPref(opt.id)}
                className={`min-h-[38px] px-1.5 py-1 rounded-lg border text-[11px] font-medium cursor-pointer whitespace-nowrap truncate touch-manipulation ${
                  seatPref === opt.id
                    ? 'bg-amber-500 text-slate-950 border-amber-300 font-bold'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <span>{opt.short}</span>
                {opt.sub && <span className="hidden sm:inline opacity-80"> ({opt.sub})</span>}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 text-xs text-slate-300">
            <label className="inline-flex items-center gap-2 min-h-[32px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="w-4 h-4 rounded border-slate-600 accent-sky-500"
              />
              Hiện phòng công khai
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="online-quick-match-btn"
              disabled={connectionStatus !== 'connected'}
              onClick={() => onQuickMatch(timeControl)}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <Zap className="w-4 h-4 fill-current shrink-0" />
              Ghép Nhanh
            </button>

            <button
              type="button"
              data-testid="online-create-room-btn"
              disabled={connectionStatus !== 'connected'}
              onClick={() =>
                onCreateRoom({
                  seatPref,
                  isPublic,
                  timeControl,
                  ...(gameType === 'go' ? { boardSize } : {}),
                })
              }
              className="min-h-[44px] px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
            >
              <Swords className="w-4 h-4 shrink-0" />
              Tạo Phòng
            </button>
          </div>
        </div>

        {/* Join by Room Code or Invite URL */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (extractedJoinCode.length >= 4) {
              onJoinRoom(extractedJoinCode);
            }
          }}
          className="space-y-1"
        >
          <div className="flex items-end gap-1.5">
            <div className="flex-1 space-y-1">
              <label
                htmlFor={`online-code-${gameType}`}
                className="block text-[10px] font-mono uppercase tracking-wider text-slate-400"
              >
                Hoặc Nhập Mã Phòng / Dán Link Mời
              </label>
              <input
                id={`online-code-${gameType}`}
                data-testid="online-join-code-input"
                type="text"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value)}
                placeholder="VD: K7M9P2 hoặc link ?room=..."
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-400 focus:outline-none font-mono text-base sm:text-sm text-white"
              />
            </div>
            <button
              type="submit"
              data-testid="online-join-code-btn"
              disabled={connectionStatus !== 'connected' || extractedJoinCode.length < 4}
              className="min-h-[42px] px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs sm:text-sm font-bold cursor-pointer shrink-0 touch-manipulation"
            >
              Vào Phòng
            </button>
          </div>
          {joinCodeInput.trim().length > 8 && extractedJoinCode.length >= 4 && (
            <p className="text-[11px] font-mono text-emerald-300">
              Mã phòng nhận diện: #{extractedJoinCode}
            </p>
          )}
        </form>

        {/* Public Open Rooms List */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
            <div className="flex items-center gap-2">
              <span>Phòng Đang Mở ({lobbyRooms.length})</span>
              {onRefreshLobby && (
                <button
                  type="button"
                  data-testid="online-refresh-lobby-btn"
                  onClick={() => {
                    setIsRefreshingLobby(true);
                    onRefreshLobby();
                    window.setTimeout(() => setIsRefreshingLobby(false), 600);
                  }}
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-sans font-semibold normal-case cursor-pointer"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingLobby ? 'animate-spin' : ''}`} />
                  Làm mới
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onBackOffline}
              className="text-sky-400 hover:text-sky-300 font-sans font-semibold normal-case cursor-pointer"
            >
              Về Đấu AI / 2P
            </button>
          </div>
          <div className="max-h-24 overflow-y-auto space-y-1 pr-0.5">
            {lobbyRooms.length === 0 ? (
              <p className="text-[11px] text-slate-400 py-2 text-center rounded-xl bg-slate-900/70 border border-slate-800">
                Chưa có phòng công khai — bấm Tạo Phòng hoặc Ghép Nhanh!
              </p>
            ) : (
              lobbyRooms.map((room) => (
                <div
                  key={room.roomCode}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/95 border border-slate-700 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-bold text-amber-400">#{room.roomCode}</span>
                      <span className="font-semibold text-white truncate">{room.hostName}</span>
                    </div>
                    <p className="text-[10px] text-slate-400">
                      {room.boardSize ? `${room.boardSize}×${room.boardSize} · ` : ''}
                      {getTimeControlConfig(room.timeControl).shortLabel} · {room.playerCount}/2 người
                    </p>
                  </div>
                  {room.status === 'waiting' && room.openSeat ? (
                    <button
                      type="button"
                      onClick={() => onJoinRoom(room.roomCode)}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold shrink-0 cursor-pointer"
                    >
                      Vào Đấu
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onJoinRoom(room.roomCode, { asSpectator: true })}
                      className="min-h-[30px] px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 cursor-pointer"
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
    </div>
  );
}

interface OnlineMatchSidebarPanelProps {
  gameType: OnlineBoardGameType;
  connectionStatus: OnlineConnectionStatus;
  roomSnapshot: OnlineRoomSnapshot;
  clockNowMs?: number;
  errorMessage: string | null;
  onClearError: () => void;
  onResign: () => void;
  onOfferDraw: () => void;
  onRespondDraw: (accept: boolean) => void;
  onRequestRematch: () => void;
  onClaimDisconnectOutcome?: (outcome: 'win' | 'draw') => void;
  onSuspendMatch?: () => void;
  onLeaveRoom: () => void;
  onSendChat: (text: string) => void;
}

const QUICK_CHATS = ['Chào bạn!', 'Nước đi hay!', 'Chúc mừng!', 'Ván nữa nhé!'];

export function OnlineMatchSidebarPanel({
  gameType,
  connectionStatus,
  roomSnapshot,
  clockNowMs,
  errorMessage,
  onClearError,
  onResign,
  onOfferDraw,
  onRespondDraw,
  onRequestRematch,
  onClaimDisconnectOutcome,
  onSuspendMatch,
  onLeaveRoom,
  onSendChat,
}: OnlineMatchSidebarPanelProps) {
  const [chatInput, setChatInput] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmResign, setConfirmResign] = useState(false);
  const [chatFocused, setChatFocused] = useState(false);
  const [lastReadChatCount, setLastReadChatCount] = useState(roomSnapshot.chat.length);
  const chatListRef = useRef<HTMLDivElement | null>(null);

  const isPlayer =
    roomSnapshot.yourSeat !== null && roomSnapshot.yourSeat !== 'spectator';
  const isPlaying = roomSnapshot.status === 'playing';
  const isFinished = roomSnapshot.status === 'finished';
  const incomingDrawOffer =
    isPlaying &&
    isPlayer &&
    roomSnapshot.drawOfferBy !== null &&
    roomSnapshot.drawOfferBy !== roomSnapshot.yourSeat;
  const sentDrawOffer =
    isPlaying &&
    isPlayer &&
    roomSnapshot.drawOfferBy !== null &&
    roomSnapshot.drawOfferBy === roomSnapshot.yourSeat;
  const myRematchRequested =
    isPlayer && roomSnapshot.rematchRequests.includes(roomSnapshot.yourSeat as never);

  const [firstSeat, secondSeat] = getSeatsForGame(gameType);
  const p1 = roomSnapshot.players[firstSeat];
  const p2 = roomSnapshot.players[secondSeat];
  const opponentLeft = Boolean(p1?.left || p2?.left);
  const oppSeat = isPlayer ? (roomSnapshot.yourSeat === firstSeat ? secondSeat : firstSeat) : null;
  const oppPlayer = oppSeat ? roomSnapshot.players[oppSeat] : null;
  const isOpponentDisconnected =
    isPlaying &&
    isPlayer &&
    Boolean(oppPlayer && !oppPlayer.connected && !oppPlayer.left && oppPlayer.disconnectedAt !== null);
  const effectiveNowMs = clockNowMs ?? roomSnapshot.serverNow;
  const oppDisconnectedElapsedMs =
    isOpponentDisconnected && oppPlayer?.disconnectedAt
      ? Math.max(0, effectiveNowMs - oppPlayer.disconnectedAt)
      : 0;
  const oppDisconnectRemainSec = Math.max(
    0,
    Math.ceil((DISCONNECT_CLAIM_GRACE_MS - oppDisconnectedElapsedMs) / 1000)
  );
  const canClaimDisconnect = isOpponentDisconnected && oppDisconnectedElapsedMs >= DISCONNECT_CLAIM_GRACE_MS;

  const seriesScore = roomSnapshot.seriesScore ?? {
    firstSeatWins: 0,
    secondSeatWins: 0,
    draws: 0,
    yourWins: 0,
    opponentWins: 0,
  };
  const showSeriesScore =
    roomSnapshot.matchNumber > 1 ||
    seriesScore.firstSeatWins + seriesScore.secondSeatWins + seriesScore.draws > 0;
  const unreadChatCount = (() => {
    const newer = roomSnapshot.chat.slice(lastReadChatCount);
    return newer.filter((m) => m.senderSeat !== roomSnapshot.yourSeat).length;
  })();

  // Never show an unread badge for messages sent by ourselves
  useEffect(() => {
    const lastMsg = roomSnapshot.chat[roomSnapshot.chat.length - 1];
    if (lastMsg && lastMsg.senderSeat === roomSnapshot.yourSeat && lastReadChatCount < roomSnapshot.chat.length) {
      setLastReadChatCount(roomSnapshot.chat.length);
    }
  }, [lastReadChatCount, roomSnapshot.chat, roomSnapshot.yourSeat]);

  useEffect(() => {
    if (!confirmResign) return;
    const t = window.setTimeout(() => setConfirmResign(false), 4000);
    return () => window.clearTimeout(t);
  }, [confirmResign]);

  useEffect(() => {
    if (!isPlaying && confirmResign) {
      setConfirmResign(false);
    }
  }, [confirmResign, isPlaying]);

  // Auto-scroll chat list to newest message & track unread count
  useEffect(() => {
    const el = chatListRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    if (chatFocused) {
      setLastReadChatCount(roomSnapshot.chat.length);
    }
  }, [chatFocused, roomSnapshot.chat.length]);

  useEffect(() => {
    if (!copiedLink) return;
    const t = window.setTimeout(() => setCopiedLink(false), 1800);
    return () => window.clearTimeout(t);
  }, [copiedLink]);

  const handleCopyInvite = async () => {
    if (typeof window === 'undefined') return;
    const url = buildOnlineInviteUrl(window.location.origin, gameType, roomSnapshot.roomCode);
    try {
      await navigator.clipboard?.writeText(url);
      setCopiedLink(true);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      data-testid="online-match-sidebar"
      className="space-y-3 pt-2.5 border-t border-[#DCE6F2] dark:border-[#1E2E4A]"
    >
      {/* Room Header Strip */}
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              connectionStatus === 'connected' ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
            }`}
          />
          <span className="font-mono font-bold text-[#070B14] dark:text-[#F1F5F9]">
            Phòng #{roomSnapshot.roomCode}
          </span>
          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
            · Ván {roomSnapshot.matchNumber}
          </span>
          {roomSnapshot.spectatorCount > 0 && (
            <span className="inline-flex items-center gap-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              <Users className="w-3 h-3" />
              {roomSnapshot.spectatorCount}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleCopyInvite()}
          className="px-2 py-1 rounded-lg border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F5F9F6] dark:bg-[#11221A] text-[11px] font-semibold text-[#169C68] dark:text-[#5CE2AE] inline-flex items-center gap-1 cursor-pointer shrink-0"
        >
          {copiedLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          {copiedLink ? 'Đã Chép' : 'Link Mời'}
        </button>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
        >
          <span>{errorMessage}</span>
          <button
            type="button"
            onClick={onClearError}
            className="font-bold px-1 cursor-pointer"
            aria-label="Đóng thông báo lỗi"
          >
            ×
          </button>
        </div>
      )}

      {/* Series Scoreboard Strip */}
      {showSeriesScore && (
        <div
          data-testid="online-series-scoreboard"
          className="flex items-center justify-between gap-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 px-2.5 py-1.5 text-[11px] font-semibold text-amber-900 dark:text-amber-200"
        >
          <span className="inline-flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            Tỉ số phiên
          </span>
          <span className="font-mono tabular-nums">
            {isPlayer
              ? `Bạn ${seriesScore.yourWins} – ${seriesScore.opponentWins} Đối thủ${seriesScore.draws > 0 ? ` · ${seriesScore.draws} Hòa` : ''}`
              : `${seriesScore.firstSeatWins} – ${seriesScore.secondSeatWins}${seriesScore.draws > 0 ? ` · ${seriesScore.draws} Hòa` : ''}`}
          </span>
        </div>
      )}

      {/* Opponent Disconnected Banner + Claim Win / Draw after 60s */}
      {isOpponentDisconnected && (
        <div
          role="status"
          data-testid="online-opponent-disconnect-banner"
          className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 p-2.5 space-y-2 text-xs"
        >
          <p className="font-semibold text-amber-900 dark:text-amber-200 flex items-center gap-1.5">
            <WifiOff className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            {canClaimDisconnect
              ? 'Đối thủ mất kết nối quá 60s — bạn có thể xử kết quả:'
              : `Đối thủ mất kết nối — có thể xử thắng sau ${oppDisconnectRemainSec}s`}
          </p>
          {canClaimDisconnect && onClaimDisconnectOutcome && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                data-testid="online-claim-win-btn"
                onClick={() => onClaimDisconnectOutcome('win')}
                className="min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
              >
                Xử Thắng
              </button>
              <button
                type="button"
                data-testid="online-claim-draw-btn"
                onClick={() => onClaimDisconnectOutcome('draw')}
                className="min-h-[34px] rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
              >
                Xử Hòa
              </button>
            </div>
          )}
        </div>
      )}

      {/* Draw Offer Banner */}
      {incomingDrawOffer && (
        <div
          data-testid="online-draw-offer-banner"
          className="rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 p-2.5 space-y-2 text-xs"
        >
          <p className="font-semibold text-amber-900 dark:text-amber-200">
            Đối thủ đề nghị hòa ván cờ này. Bạn đồng ý không?
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="online-accept-draw-btn"
              onClick={() => onRespondDraw(true)}
              className="min-h-[34px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
            >
              Đồng Ý Hòa
            </button>
            <button
              type="button"
              data-testid="online-decline-draw-btn"
              onClick={() => onRespondDraw(false)}
              className="min-h-[34px] rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold cursor-pointer"
            >
              Từ Chối
            </button>
          </div>
        </div>
      )}

      {sentDrawOffer && (
        <p className="text-[11px] font-medium text-amber-600 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 rounded-lg px-2.5 py-1.5">
          Đã gửi lời đề nghị hòa. Đang chờ đối thủ phản hồi...
        </p>
      )}

      {/* Online Match Actions */}
      <div className="grid grid-cols-3 gap-2">
        {isPlaying && isPlayer && (
          <>
            <button
              type="button"
              data-testid="online-offer-draw-btn"
              disabled={sentDrawOffer}
              onClick={onOfferDraw}
              className="min-h-[38px] px-2 py-1.5 rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F5F9F6] dark:bg-[#11221A] hover:border-[#169C68] disabled:opacity-45 text-xs font-semibold text-[#121A15] dark:text-[#F2F5ED] inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Handshake className="w-3.5 h-3.5 text-amber-500" />
              Cầu Hòa
            </button>

            <button
              type="button"
              data-testid="online-resign-btn"
              onClick={() => {
                if (!confirmResign) {
                  setConfirmResign(true);
                  return;
                }
                setConfirmResign(false);
                onResign();
              }}
              className={`min-h-[38px] px-2 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                confirmResign
                  ? 'border-rose-500 bg-rose-600 hover:bg-rose-500 text-white font-bold animate-pulse'
                  : 'border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300'
              }`}
            >
              <Flag className="w-3.5 h-3.5" />
              {confirmResign ? 'Xác Nhận Thua?' : 'Xin Thua'}
            </button>
          </>
        )}

        {isFinished && isPlayer && !opponentLeft && (
          <button
            type="button"
            data-testid="online-rematch-btn"
            disabled={myRematchRequested}
            onClick={onRequestRematch}
            className="col-span-2 min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-65 text-slate-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {myRematchRequested ? 'Chờ Đối Thủ Đấu Lại...' : 'Đấu Lại (Đổi Phe)'}
          </button>
        )}

        {isPlaying && isPlayer && onSuspendMatch ? (
          <button
            type="button"
            data-testid="online-suspend-match-btn"
            title="Tạm rời nhưng vẫn giữ chỗ và bàn cờ để quay lại đánh tiếp"
            onClick={onSuspendMatch}
            className="min-h-[38px] px-2 py-1.5 rounded-xl border border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/70 dark:bg-emerald-950/40 hover:border-emerald-500 text-xs font-semibold text-emerald-700 dark:text-emerald-300 inline-flex items-center justify-center gap-1 cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Tạm Rời
          </button>
        ) : (
          <button
            type="button"
            data-testid="online-leave-room-btn"
            onClick={onLeaveRoom}
            className={`${
              isPlaying && isPlayer ? '' : isFinished && isPlayer && !opponentLeft ? '' : 'col-span-3'
            } min-h-[38px] px-2 py-1.5 rounded-xl border border-[#DCE6F2] dark:border-[#1E2E4A] bg-[#F8FAFC] dark:bg-[#111C33] hover:border-rose-400 text-xs font-semibold text-[#475569] dark:text-[#CBD5E1] inline-flex items-center justify-center gap-1 cursor-pointer`}
          >
            <LogOut className="w-3.5 h-3.5" />
            Rời Phòng
          </button>
        )}
      </div>

        <div
          id={`online-chat-section-${gameType}`}
          onClick={() => setLastReadChatCount(roomSnapshot.chat.length)}
          className="rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F5F9F6] dark:bg-[#11221A] p-2.5 space-y-2"
        >
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#49574E] dark:text-[#A7B8AE] inline-flex items-center gap-1 whitespace-nowrap">
            <MessageSquare className="w-3.5 h-3.5 text-[#169C68] dark:text-[#5CE2AE] shrink-0" />
            Trò Chuyện
            {unreadChatCount > 0 && !chatFocused && (
              <span
                data-testid="online-chat-unread-badge"
                className="ml-1 px-1.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[9.5px] font-mono font-extrabold normal-case leading-none"
              >
                +{unreadChatCount} mới
              </span>
            )}
          </span>
          <div className="flex flex-wrap items-center gap-1">
            {QUICK_CHATS.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  onSendChat(phrase);
                  setLastReadChatCount(roomSnapshot.chat.length + 1);
                }}
                className="min-h-[30px] px-2 py-0.5 rounded bg-white dark:bg-[#162820] border border-[#DCE6D8] dark:border-[#244235] text-[11px] text-[#3B4A40] dark:text-[#D3E0D7] hover:border-[#169C68] whitespace-nowrap cursor-pointer touch-manipulation"
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>

        <div
          ref={chatListRef}
          data-testid="online-chat-list"
          className="max-h-36 min-h-[54px] overflow-y-auto space-y-1 text-xs pr-1 scroll-smooth"
        >
          {roomSnapshot.chat.length === 0 ? (
            <p className="text-[11px] text-[#7A8A80] text-center py-1.5">
              Chưa có tin nhắn. Chúc hai kỳ thủ thi đấu đẹp!
            </p>
          ) : (
            roomSnapshot.chat.map((msg) => (
              <div key={msg.id} className="leading-snug">
                <span className="font-semibold text-[#169C68] dark:text-[#5CE2AE]">
                  {msg.senderName}:{' '}
                </span>
                <span className="text-[#121A15] dark:text-[#E5ECE6]">{msg.text}</span>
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
            setLastReadChatCount(roomSnapshot.chat.length + 1);
          }}
          className="flex items-center gap-1.5"
        >
          <input
            type="text"
            aria-label="Nhập tin nhắn phòng cờ"
            data-testid="online-chat-input"
            maxLength={180}
            value={chatInput}
            onFocus={() => {
              setChatFocused(true);
              setLastReadChatCount(roomSnapshot.chat.length);
            }}
            onBlur={() => setChatFocused(false)}
            onChange={(e) => setChatInput(e.target.value)}
            placeholder="Nhắn tin với đối thủ..."
            className="flex-1 min-h-[40px] px-2.5 py-1 rounded-lg bg-white dark:bg-[#0B1410] border border-[#DCE6D8] dark:border-[#1E3B2E] text-base sm:text-xs text-[#121A15] dark:text-[#F2F5ED] focus:outline-none focus:border-[#169C68]"
          />
          <button
            type="submit"
            aria-label="Gửi tin nhắn"
            disabled={!chatInput.trim()}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg bg-[#169C68] hover:bg-[#117E53] disabled:opacity-45 text-white cursor-pointer touch-manipulation"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
