import { useCallback, useEffect, useState } from 'react';
import { Globe, RefreshCw, Users, X } from 'lucide-react';
import type { OnlineBoardGameType } from '../utils/onlineBoardProtocol.ts';
import type { OnlineCardGameType } from '../utils/onlineCardProtocol.ts';

export type UnifiedOnlineGameType = OnlineBoardGameType | OnlineCardGameType;

interface UnifiedRoomItem {
  id: string;
  roomCode: string;
  gameType: UnifiedOnlineGameType;
  label: string;
  hostName: string;
  playerLabel: string;
  status: string;
  extra: string;
}

interface UnifiedOnlineLobbyModalProps {
  open: boolean;
  onClose: () => void;
  onJoinRoom: (gameType: UnifiedOnlineGameType, roomCode: string) => void;
  onOpenGameOnline: (gameType: UnifiedOnlineGameType) => void;
}

const GAME_FILTERS: readonly { id: 'all' | UnifiedOnlineGameType; label: string }[] = [
  { id: 'all', label: 'Tất Cả' },
  { id: 'xiangqi', label: 'Cờ Tướng' },
  { id: 'chess', label: 'Cờ Vua' },
  { id: 'go', label: 'Cờ Vây' },
  { id: 'tien_len', label: 'Tiến Lên' },
  { id: 'phom', label: 'Phỏm' },
];

function gameLabel(gt: UnifiedOnlineGameType): string {
  switch (gt) {
    case 'xiangqi': return 'Cờ Tướng';
    case 'chess': return 'Cờ Vua';
    case 'go': return 'Cờ Vây';
    case 'tien_len': return 'Tiến Lên';
    case 'phom': return 'Phỏm';
  }
}

export function UnifiedOnlineLobbyModal({
  open,
  onClose,
  onJoinRoom,
  onOpenGameOnline,
}: UnifiedOnlineLobbyModalProps) {
  const [rooms, setRooms] = useState<UnifiedRoomItem[]>([]);
  const [filter, setFilter] = useState<'all' | UnifiedOnlineGameType>('all');
  const [loading, setLoading] = useState(false);

  const loadRooms = useCallback(async () => {
    setLoading(true);
    try {
      const [boardRes, cardRes] = await Promise.all([
        fetch('/api/board-online/rooms').then((r) => (r.ok ? r.json() : { rooms: [] })),
        fetch('/api/card-online/rooms').then((r) => (r.ok ? r.json() : { rooms: [] })),
      ]);
      const merged: UnifiedRoomItem[] = [];
      for (const r of (boardRes.rooms ?? []) as Array<Record<string, unknown>>) {
        const gt = String(r.gameType ?? 'xiangqi') as OnlineBoardGameType;
        const code = String(r.roomCode ?? '');
        if (!code) continue;
        merged.push({
          id: `b-${code}`,
          roomCode: code,
          gameType: gt,
          label: gameLabel(gt),
          hostName: String(r.hostName ?? 'Chủ phòng'),
          playerLabel: `${Number(r.playerCount ?? 1)}/2 người`,
          status: String(r.status ?? 'waiting'),
          extra: r.boardSize ? `${String(r.boardSize)}×${String(r.boardSize)}` : String(r.timeControl ?? 'Chuẩn'),
        });
      }
      for (const r of (cardRes.rooms ?? []) as Array<Record<string, unknown>>) {
        const gt = String(r.gameType ?? 'tien_len') as UnifiedOnlineGameType;
        const code = String(r.roomCode ?? '');
        if (!code) continue;
        merged.push({
          id: `c-${code}`,
          roomCode: code,
          gameType: gt,
          label: gameLabel(gt),
          hostName: String(r.hostName ?? 'Chủ phòng'),
          playerLabel: `${Number(r.playerCount ?? 1)}/4 người`,
          status: String(r.status ?? 'waiting'),
          extra: gt === 'tien_len' ? (r.variant === 'bac' ? 'TLMB' : 'TLMN') : 'Tá Lả',
        });
      }
      setRooms(merged);
    } catch {
      setRooms([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void loadRooms();
  }, [loadRooms, open]);

  if (!open) return null;

  const visible = filter === 'all' ? rooms : rooms.filter((r) => r.gameType === filter);

  return (
    <div
      data-testid="hub-unified-lobby-modal"
      className="ux-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/65"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ux-sheet-up sm:ux-modal-pop ux-liquid-glass-strong w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--ux-line)] p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-5 text-[var(--ux-ink)] shadow-2xl space-y-4">
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[var(--ux-line-2)] mx-auto mb-1 sm:hidden" />
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-500" />
              Sảnh Online Tập Trung (5 Game)
            </h3>
            <p className="text-xs text-[var(--ux-ink-3)] mt-0.5">
              Theo dõi &amp; vào nhanh mọi phòng Cờ Tướng, Cờ Vua, Cờ Vây, Tiến Lên và Phỏm đang mở.
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadRooms()}
              className="min-h-[34px] px-2.5 rounded-xl bg-[var(--ux-surface-2)] border border-[var(--ux-line)] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Làm mới
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng sảnh online"
              className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl bg-[var(--ux-surface-2)] inline-flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Game Filter Tabs */}
        <div className="flex flex-nowrap sm:flex-wrap gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {GAME_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`shrink-0 min-h-[38px] sm:min-h-[32px] px-3 rounded-xl text-xs font-bold border cursor-pointer whitespace-nowrap ${
                filter === f.id
                  ? 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] border-transparent'
                  : 'bg-[var(--ux-surface-2)] border-[var(--ux-line)] text-[var(--ux-ink-2)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Room List */}
        {visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--ux-line-2)] p-6 text-center space-y-3">
            <p className="text-sm text-[var(--ux-ink-2)] font-medium">
              {loading ? 'Đang tải danh sách phòng...' : 'Hiện chưa có phòng công khai nào đang chờ.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(['xiangqi', 'chess', 'go', 'tien_len', 'phom'] as UnifiedOnlineGameType[]).map((gt) => (
                <button
                  key={gt}
                  type="button"
                  onClick={() => {
                    onOpenGameOnline(gt);
                    onClose();
                  }}
                  className="min-h-[34px] px-3 rounded-xl bg-[var(--ux-surface-2)] hover:border-[var(--ux-accent)] border border-[var(--ux-line)] text-xs font-semibold cursor-pointer"
                >
                  + Tạo phòng {gameLabel(gt)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {visible.map((room) => (
              <div
                key={room.id}
                className="rounded-2xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-sm font-bold">
                    <span className="font-mono px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs">
                      #{room.roomCode}
                    </span>
                    <span>{room.label}</span>
                    <span className="text-[11px] font-mono text-[var(--ux-ink-3)]">
                      {room.extra}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ux-ink-3)] mt-0.5 inline-flex items-center gap-2">
                    <span>Chủ phòng: {room.hostName}</span>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {room.playerLabel}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onJoinRoom(room.gameType, room.roomCode);
                    onClose();
                  }}
                  className="min-h-[40px] sm:min-h-[34px] px-4 sm:px-3.5 rounded-xl bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] text-xs font-extrabold cursor-pointer shrink-0"
                >
                  Vào Phòng
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
