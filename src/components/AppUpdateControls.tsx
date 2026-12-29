import { CheckCircle2, ChevronDown, ChevronUp, History, RefreshCw, Sparkles, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { APP_RELEASE_NOTES } from '../data/releaseNotes.ts';
import type { WebUpdateCheckStatus } from '../hooks/useAppUpdater.ts';
import {
  AppBuildVersionInfo,
  formatBuildTimestamp,
  formatShortBuildId,
} from '../utils/appUpdater.ts';

interface AppUpdateBannerProps {
  visible: boolean;
  isUpdating: boolean;
  remoteBuild: AppBuildVersionInfo | null;
  onApplyUpdate: () => void;
  onDismiss: () => void;
}

export function AppUpdateBanner({
  visible,
  isUpdating,
  remoteBuild,
  onApplyUpdate,
  onDismiss,
}: AppUpdateBannerProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="web-update-banner"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
      className="ux-modal-pop ux-liquid-glass-strong fixed right-4 left-4 sm:left-auto sm:max-w-sm z-[76] rounded-2xl text-[var(--ux-ink)] p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-xl bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" aria-hidden="true" />
        </div>

        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-semibold text-[var(--ux-ink)] leading-snug">
              Đã có bản build web mới
            </p>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Đóng thông báo cập nhật web"
              className="p-1 -mr-1 -mt-1 rounded-lg text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
          <p className="text-xs text-[var(--ux-ink-2)] leading-relaxed">
            Phiên bản mới{' '}
            {remoteBuild ? (
              <span className="font-mono text-[var(--ux-accent)]">
                ({formatShortBuildId(remoteBuild.buildId)})
              </span>
            ) : null}{' '}
            đã sẵn sàng. Cập nhật để xóa cache cũ và nhận giao diện mới nhất.
          </p>

          <div className="pt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={onApplyUpdate}
              disabled={isUpdating}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--ux-accent)] hover:opacity-90 text-[var(--ux-accent-ink)] text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isUpdating ? 'Đang cập nhật...' : 'Cập Nhật Ngay'}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="px-3 py-2 rounded-xl text-xs font-medium text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
            >
              Để sau
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface AppUpdateModalProps {
  open: boolean;
  currentBuild: AppBuildVersionInfo;
  remoteBuild: AppBuildVersionInfo | null;
  updateAvailable: boolean;
  swPending: boolean;
  status: WebUpdateCheckStatus;
  lastCheckedAt: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onCheckUpdates: () => void;
  onApplyUpdate: () => void;
}

export function AppUpdateModal({
  open,
  currentBuild,
  remoteBuild,
  updateAvailable,
  swPending,
  status,
  lastCheckedAt,
  errorMessage,
  onClose,
  onCheckUpdates,
  onApplyUpdate,
}: AppUpdateModalProps) {
  const [showAllNotes, setShowAllNotes] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const isChecking = status === 'checking';
  const isUpdating = status === 'updating';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kiểm tra và cập nhật phiên bản web"
      data-testid="web-update-modal"
      className="ux-modal-backdrop fixed inset-0 z-[80] bg-[#070C09]/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="ux-sheet-up sm:ux-modal-pop ux-liquid-glass-strong w-full max-w-md max-h-[88dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl text-[var(--ux-ink)] p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div aria-hidden="true" className="w-10 h-1 rounded-full bg-[var(--ux-line-2)] mx-auto -mt-1 sm:hidden" />
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-mono uppercase tracking-[0.14em] text-[var(--ux-accent)] font-semibold">
              CẬP NHẬT PHIÊN BẢN WEB
            </p>
            <h3 className="font-display text-2xl font-semibold leading-tight">
              Đồng Bộ Bản Build Mới Nhất
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ cập nhật web"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)] text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div
          className={`rounded-2xl p-3.5 flex items-start gap-2.5 text-xs leading-relaxed shadow-[0_0_0_1px_var(--ux-line)] ${
            updateAvailable
              ? 'bg-[var(--ux-accent-soft)] text-[var(--ux-ink)]'
              : errorMessage
              ? 'bg-amber-500/10 text-[var(--ux-warn)]'
              : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink)]'
          }`}
        >
          {updateAvailable ? (
            <Sparkles className="w-4 h-4 text-[var(--ux-accent)] shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[var(--ux-mint)] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div>
            {isChecking ? (
              <span>Đang kiểm tra bản build mới nhất trên máy chủ...</span>
            ) : updateAvailable ? (
              <span>
                <strong>Phát hiện bản cập nhật mới</strong>
                {swPending ? ' (Service Worker đang chờ kích hoạt).' : '.'} Nhấn{' '}
                <strong>Cập Nhật &amp; Xóa Cache</strong> để nạp toàn bộ mã nguồn mới ngay.
              </span>
            ) : errorMessage ? (
              <span>{errorMessage}</span>
            ) : (
              <span>
                Trình duyệt đang dùng phiên bản mới nhất được ghi nhận. Nếu vẫn thấy giao diện cũ do
                cache trình duyệt, hãy dùng nút xóa cache bên dưới.
              </span>
            )}
          </div>
        </div>

        <dl className="rounded-2xl bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)] p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[var(--ux-ink-2)] shrink-0">Bản đang mở</dt>
            <dd
              data-testid="current-build-id"
              className="font-mono tabular-nums font-semibold text-[var(--ux-ink)] text-right"
            >
              {formatShortBuildId(currentBuild.buildId)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-[var(--ux-ink-2)] shrink-0">Thời gian build</dt>
            <dd className="font-mono tabular-nums text-[var(--ux-ink-2)] text-right">
              {formatBuildTimestamp(currentBuild.builtAt)}
            </dd>
          </div>
          <div className="border-t border-[var(--ux-line)] pt-2.5 flex items-center justify-between gap-3">
            <dt className="text-[var(--ux-ink-2)] shrink-0">Bản trên máy chủ</dt>
            <dd
              data-testid="remote-build-id"
              className="font-mono tabular-nums font-semibold text-[var(--ux-accent)] text-right"
            >
              {remoteBuild ? formatShortBuildId(remoteBuild.buildId) : 'Chưa kiểm tra'}
            </dd>
          </div>
          {lastCheckedAt && (
            <div className="flex items-center justify-between gap-3">
              <dt className="text-[var(--ux-ink-2)] shrink-0">Kiểm tra lúc</dt>
              <dd className="font-mono tabular-nums text-[var(--ux-ink-2)] text-right">
                {formatBuildTimestamp(lastCheckedAt)}
              </dd>
            </div>
          )}
        </dl>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={onCheckUpdates}
            disabled={isChecking || isUpdating}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)] hover:shadow-[0_0_0_1px_var(--ux-accent)] text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isChecking ? 'Đang kiểm tra...' : 'Kiểm Tra Bản Mới'}</span>
          </button>

          <button
            type="button"
            onClick={onApplyUpdate}
            disabled={isUpdating}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[var(--ux-ink)] hover:bg-[var(--ux-accent)] text-[var(--ux-surface)] hover:text-[var(--ux-accent-ink)] text-xs font-semibold transition-all disabled:opacity-60 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isUpdating
                ? 'Đang làm mới...'
                : updateAvailable
                ? 'Cập Nhật & Làm Mới Ngay'
                : 'Xóa Cache & Tải Lại'}
            </span>
          </button>
        </div>

        {/* In-App Release Notes / Changelog */}
        <section
          data-testid="web-update-changelog"
          className="border-t border-[var(--ux-line)] pt-4 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h4 className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] font-semibold text-[var(--ux-accent)]">
              <History className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tài liệu cập nhật · Có gì mới</span>
            </h4>
            {APP_RELEASE_NOTES.length > 1 && (
              <button
                type="button"
                onClick={() => setShowAllNotes((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ux-ink-2)] hover:text-[var(--ux-accent)] cursor-pointer"
              >
                <span>{showAllNotes ? 'Thu gọn' : `Xem thêm (${APP_RELEASE_NOTES.length - 1})`}</span>
                {showAllNotes ? (
                  <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
            )}
          </div>

          <div className="space-y-2.5">
            {(showAllNotes ? APP_RELEASE_NOTES : APP_RELEASE_NOTES.slice(0, 1)).map((entry, idx) => (
              <article
                key={entry.version}
                className={`rounded-2xl p-3 text-xs space-y-1.5 shadow-[0_0_0_1px_var(--ux-line)] ${
                  idx === 0 ? 'bg-[var(--ux-accent-soft)]' : 'bg-[var(--ux-surface-2)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-[var(--ux-accent)]">{entry.version}</span>
                  <span className="font-mono text-[10px] text-[var(--ux-ink-3)]">{entry.date}</span>
                </div>
                <p className="font-semibold text-[var(--ux-ink)] leading-snug">{entry.title}</p>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--ux-ink-2)] leading-relaxed">
                  {entry.highlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

interface AppUpdateSuccessToastProps {
  visible: boolean;
  buildId: string;
  onDismiss: () => void;
}

export function AppUpdateSuccessToast({
  visible,
  buildId,
  onDismiss,
}: AppUpdateSuccessToastProps) {
  if (!visible) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="web-update-success-toast"
      style={{ bottom: 'max(1rem, env(safe-area-inset-bottom, 0px))' }}
      className="ux-modal-pop ux-liquid-glass-strong fixed right-4 left-4 sm:left-auto sm:max-w-sm z-[77] rounded-2xl text-[var(--ux-ink)] p-3.5 ring-1 ring-[var(--ux-mint)]/60"
    >
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-[var(--ux-mint)] flex items-center justify-center shrink-0">
          <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold text-[var(--ux-ink)]">
            Đã cập nhật phiên bản mới nhất
          </p>
          <p className="text-[11px] font-mono text-[var(--ux-ink-2)] truncate">
            Build: {formatShortBuildId(buildId)}
          </p>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Đóng thông báo đã cập nhật"
          className="p-1 rounded-lg text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
