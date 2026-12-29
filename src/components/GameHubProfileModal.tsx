import { useRef, useState } from 'react';
import { Award, Coins, Download, Sparkles, Star, Trophy, Upload, X } from 'lucide-react';
import {
  exportAllGameSavesJson,
  formatChips,
  type GameHubProfile,
  importAllGameSavesJson,
  loadGameHubProfile,
} from '../utils/gameHubProfile.ts';

interface GameHubProfileModalProps {
  open: boolean;
  onClose: () => void;
}

export function GameHubProfileModal({ open, onClose }: GameHubProfileModalProps) {
  const [profile, setProfile] = useState<GameHubProfile>(() => loadGameHubProfile());
  const [status, setStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const boardList = [
    { key: 'xiangqi' as const, label: 'Cờ Tướng', data: profile.boards.xiangqi },
    { key: 'chess' as const, label: 'Cờ Vua', data: profile.boards.chess },
    { key: 'go' as const, label: 'Cờ Vây', data: profile.boards.go },
  ];
  const avgElo = Math.round(
    (profile.boards.xiangqi.elo + profile.boards.chess.elo + profile.boards.go.elo) / 3
  );
  const totalChips = profile.cards.tien_len.chips + profile.cards.phom.chips;
  const totalAsmrStars = Object.values(profile.asmr.bestStarsByLevel).reduce((s, n) => s + n, 0);
  const totalWins =
    profile.boards.xiangqi.wins +
    profile.boards.chess.wins +
    profile.boards.go.wins +
    profile.cards.tien_len.wins +
    profile.cards.phom.wins;

  const badges: string[] = [];
  if (avgElo >= 1300) badges.push('Kỳ Thủ Bậc Cao');
  if (totalChips >= 15000) badges.push('Triệu Phú Xu');
  if (totalAsmrStars >= 6) badges.push('Chuẩn OCD');
  if (totalWins >= 5) badges.push('Chiến Thần Game Hub');

  const handleExport = () => {
    const raw = exportAllGameSavesJson(profile);
    const blob = new Blob([raw], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thuan-game-hub-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus('Đã tải xuống file backup JSON toàn bộ tiến trình!');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const res = importAllGameSavesJson(text);
      if (!res.ok) {
        setStatus(res.message);
      } else {
        setProfile(res.profile);
        setStatus(`Đã khôi phục thành công ${res.restoredKeys} mục dữ liệu!`);
      }
    } catch {
      setStatus('Lỗi đọc file backup.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div
      data-testid="hub-profile-modal"
      className="ux-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/65"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ux-sheet-up sm:ux-modal-pop ux-liquid-glass-strong w-full max-w-xl max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-[var(--ux-line)] p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-5 text-[var(--ux-ink)] shadow-2xl space-y-4">
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[var(--ux-line-2)] mx-auto mb-1 sm:hidden" />
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-xl font-bold flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              Hồ Sơ Thành Tích Game Hub
            </h3>
            <p className="text-xs text-[var(--ux-ink-3)] mt-0.5">
              Lưu cục bộ trên trình duyệt — hỗ trợ xuất &amp; nhập file Backup JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ"
            className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl bg-[var(--ux-surface-2)] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
          <div className="rounded-2xl bg-[var(--ux-surface-2)] border border-[var(--ux-line)] p-3">
            <p className="text-[10px] font-mono uppercase text-[var(--ux-ink-3)]">ELO TB Cờ</p>
            <p className="text-lg font-extrabold font-mono text-emerald-600 dark:text-emerald-400 mt-0.5">
              {avgElo}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--ux-surface-2)] border border-[var(--ux-line)] p-3">
            <p className="text-[10px] font-mono uppercase text-[var(--ux-ink-3)]">Tổng Xu Bài</p>
            <p className="text-lg font-extrabold font-mono text-amber-600 dark:text-amber-400 mt-0.5 inline-flex items-center justify-center gap-1">
              <Coins className="w-4 h-4" />
              {formatChips(totalChips)}
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--ux-surface-2)] border border-[var(--ux-line)] p-3">
            <p className="text-[10px] font-mono uppercase text-[var(--ux-ink-3)]">Sao ASMR</p>
            <p className="text-lg font-extrabold font-mono text-sky-600 dark:text-sky-400 mt-0.5 inline-flex items-center justify-center gap-1">
              <Star className="w-4 h-4 fill-current" />
              {totalAsmrStars}/18
            </p>
          </div>
          <div className="rounded-2xl bg-[var(--ux-surface-2)] border border-[var(--ux-line)] p-3">
            <p className="text-[10px] font-mono uppercase text-[var(--ux-ink-3)]">Tổng Thắng</p>
            <p className="text-lg font-extrabold font-mono text-[var(--ux-ink)] mt-0.5">
              {totalWins}
            </p>
          </div>
        </div>

        {/* Badges */}
        <div className="space-y-1.5">
          <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)] flex items-center gap-1">
            <Award className="w-3.5 h-3.5 text-amber-500" />
            Danh Hiệu Đã Mở
          </p>
          <div className="flex flex-wrap gap-1.5">
            {badges.length === 0 ? (
              <span className="text-xs text-[var(--ux-ink-3)]">
                Thắng thêm trận cờ, kiếm Xu bài hoặc xếp chuẩn ASMR để mở danh hiệu!
              </span>
            ) : (
              badges.map((b) => (
                <span
                  key={b}
                  className="px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Sparkles className="w-3 h-3" />
                  {b}
                </span>
              ))
            )}
          </div>
        </div>

        {/* Board Breakdown */}
        <div className="grid sm:grid-cols-3 gap-2 text-xs">
          {boardList.map((b) => (
            <div
              key={b.key}
              className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] p-2.5 space-y-1"
            >
              <p className="font-bold">{b.label}</p>
              <p className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                ELO {b.data.elo}
              </p>
              <p className="text-[11px] text-[var(--ux-ink-3)]">
                T {b.data.wins} · H {b.data.draws} · B {b.data.losses} · Hạ {b.data.clearedAiLevels.length}/10 AI
              </p>
            </div>
          ))}
        </div>

        {/* Card Breakdown */}
        <div className="grid sm:grid-cols-2 gap-2 text-xs">
          <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] p-2.5">
            <p className="font-bold">Tiến Lên Nam &amp; Bắc</p>
            <p className="font-mono text-amber-600 dark:text-amber-400 font-bold mt-0.5">
              {formatChips(profile.cards.tien_len.chips)} Xu · {profile.cards.tien_len.wins} ván thắng
            </p>
          </div>
          <div className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] p-2.5">
            <p className="font-bold">Phỏm (Tá Lả)</p>
            <p className="font-mono text-amber-600 dark:text-amber-400 font-bold mt-0.5">
              {formatChips(profile.cards.phom.chips)} Xu · {profile.cards.phom.wins} ván thắng
            </p>
          </div>
        </div>

        {/* Backup Actions */}
        <div className="pt-2 border-t border-[var(--ux-line)] flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-testid="hub-export-backup-btn"
            onClick={handleExport}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-4 rounded-xl bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Xuất Backup (.json)
          </button>
          <button
            type="button"
            data-testid="hub-import-backup-btn"
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 sm:flex-initial min-h-[42px] sm:min-h-[38px] px-4 rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Nhập Backup (.json)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />
          {status && <p className="w-full text-xs text-emerald-600 dark:text-emerald-400 font-medium">{status}</p>}
        </div>
      </div>
    </div>
  );
}
