import React, { useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import {
  type BoardCoachGame,
  computeWinProbabilityPct,
  MOVE_GRADE_META,
  type MoveCoachReview,
  type MoveQualityGrade,
  summarizeCoachReviews,
} from '../utils/boardMoveCoach.ts';

interface BoardMoveCoachPanelProps {
  game: BoardCoachGame;
  enabled: boolean;
  onToggleEnabled: () => void;
  isOnlineActive: boolean;
  analyzing: boolean;
  reviews: MoveCoachReview[];
  firstSideLabel: string;
  secondSideLabel: string;
  canRetry: boolean;
  onRetryMove: () => void;
}

const GRADE_ORDER: MoveQualityGrade[] = [
  'brilliant',
  'best',
  'good',
  'inaccuracy',
  'mistake',
  'blunder',
];

function formatEvalText(cp: number, firstLabel: string, secondLabel: string): string {
  if (Math.abs(cp) >= 8000) {
    return cp > 0 ? `${firstLabel} ưu thế thắng` : `${secondLabel} ưu thế thắng`;
  }
  const pawns = cp / 100;
  if (Math.abs(pawns) < 0.25) return 'Cân bằng';
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`;
}

export const BoardMoveCoachPanel: React.FC<BoardMoveCoachPanelProps> = ({
  enabled,
  onToggleEnabled,
  isOnlineActive,
  analyzing,
  reviews,
  firstSideLabel,
  secondSideLabel,
  canRetry,
  onRetryMove,
}) => {
  const [selectedReviewId, setSelectedReviewId] = useState<string | null>(null);
  const [revealBetter, setRevealBetter] = useState(false);

  const summary = useMemo(() => summarizeCoachReviews(reviews), [reviews]);

  // Follow the latest reviewed move automatically when a new move lands
  useEffect(() => {
    if (reviews.length === 0) {
      setSelectedReviewId(null);
      setRevealBetter(false);
      return;
    }
    setSelectedReviewId(reviews[reviews.length - 1].id);
    setRevealBetter(false);
  }, [reviews.length]);

  const activeReview = useMemo(() => {
    if (reviews.length === 0) return null;
    if (selectedReviewId) {
      const found = reviews.find((r) => r.id === selectedReviewId);
      if (found) return found;
    }
    return reviews[reviews.length - 1];
  }, [reviews, selectedReviewId]);

  const firstPct = Math.round(computeWinProbabilityPct(summary.latestEvalCp));
  const isWeakMove =
    activeReview !== null &&
    (activeReview.grade === 'inaccuracy' ||
      activeReview.grade === 'mistake' ||
      activeReview.grade === 'blunder');

  return (
    <div
      data-testid="board-move-coach-panel"
      className="rounded-xl border border-[#DCE6D8] dark:border-[#1E3B2E] bg-[#F8FAFC]/90 dark:bg-[#101B2D]/85 p-2.5 space-y-2 text-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 font-bold text-[#0F172A] dark:text-[#F1F5F9]">
          <GraduationCap className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>HLV Học Cờ</span>
          <span className="text-[10px] font-mono font-normal text-slate-500 dark:text-slate-400">
            (Sau nước đi)
          </span>
        </div>
        {!isOnlineActive && (
          <button
            type="button"
            data-testid="coach-toggle-btn"
            onClick={onToggleEnabled}
            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
              enabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-slate-200/70 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400'
            }`}
          >
            {enabled ? 'ĐANG BẬT' : 'ĐANG TẮT'}
          </button>
        )}
      </div>

      {/* Fair-play lock in Online mode */}
      {isOnlineActive ? (
        <div className="flex items-start gap-2 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-2 text-[11px] text-amber-800 dark:text-amber-200">
          <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>
            Đấu Online: HLV Học Cờ tự động tắt để đảm bảo công bằng (chỉ dùng khi luyện tập Offline).
          </span>
        </div>
      ) : !enabled ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Bật HLV Học Cờ để nhận đánh giá nước đi hay/dở (<code>!! ! ✓ ?! ? ??</code>) sau mỗi nước bạn đi — không nhắc nước trước.
        </p>
      ) : (
        <>
          {/* Eval Bar */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-600 dark:text-slate-300">
              <span>{firstSideLabel} {firstPct}%</span>
              <span className="font-bold text-[#0F172A] dark:text-white">
                {analyzing ? 'Đang chấm...' : formatEvalText(summary.latestEvalCp, firstSideLabel, secondSideLabel)}
              </span>
              <span>{100 - firstPct}% {secondSideLabel}</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 dark:bg-slate-700 overflow-hidden border border-slate-300/60 dark:border-white/10">
              <div
                className="h-full bg-gradient-to-r from-emerald-400 to-teal-300 transition-all duration-300"
                style={{ width: `${Math.max(4, Math.min(96, firstPct))}%` }}
              />
            </div>
          </div>

          {/* Active Move Review Card */}
          {activeReview ? (
            (() => {
              const meta = MOVE_GRADE_META[activeReview.grade];
              return (
                <div
                  data-testid="coach-active-review"
                  className={`rounded-lg border p-2.5 space-y-1.5 ${meta.bgClass} ${meta.borderClass}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 min-w-0">
                      <span
                        data-testid="coach-grade-badge"
                        className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[11px] font-extrabold bg-white/75 dark:bg-slate-950/60 ${meta.textClass}`}
                      >
                        {meta.symbol} {meta.label}
                      </span>
                      <span className="font-mono font-bold text-[11px] text-[#0F172A] dark:text-white truncate">
                        #{activeReview.plyNumber} {activeReview.playedNotation}
                      </span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                      {activeReview.moveAccuracy}%
                    </span>
                  </div>

                  <p className="text-[11px] font-medium text-[#0F172A] dark:text-slate-100 leading-snug">
                    {activeReview.summary}
                  </p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 inline-flex items-start gap-1 leading-snug">
                    <Sparkles className="w-3 h-3 shrink-0 mt-0.5 text-amber-500" />
                    <span>{activeReview.conceptTip}</span>
                  </p>

                  {isWeakMove && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {canRetry && (
                        <button
                          type="button"
                          data-testid="coach-retry-btn"
                          onClick={onRetryMove}
                          className="inline-flex items-center gap-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 px-2 py-1 text-[10px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Thử đi lại
                        </button>
                      )}
                      {activeReview.betterMoveNotation && (
                        <button
                          type="button"
                          data-testid="coach-reveal-better-btn"
                          onClick={() => setRevealBetter((v) => !v)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-400/40 bg-white/70 dark:bg-slate-900/70 px-2 py-1 text-[10px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                        >
                          {revealBetter ? (
                            <>
                              <EyeOff className="w-3 h-3" />
                              Ẩn hướng tối ưu
                            </>
                          ) : (
                            <>
                              <Eye className="w-3 h-3" />
                              Xem hướng tối ưu hơn
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  )}

                  {revealBetter && activeReview.betterMoveNotation && (
                    <div
                      data-testid="coach-better-move-box"
                      className="rounded-md bg-white/75 dark:bg-slate-950/60 border border-emerald-500/35 px-2 py-1.5 text-[10px] space-y-0.5"
                    >
                      <div className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                        Hướng tối ưu: {activeReview.betterMoveNotation}
                      </div>
                      {activeReview.betterMoveReason && (
                        <div className="text-slate-600 dark:text-slate-300">
                          {activeReview.betterMoveReason}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 py-1">
              Đi một nước để HLV chấm điểm và giải thích (chỉ phân tích sau nước đi, không nhắc trước).
            </p>
          )}

          {/* Accuracy & Grade Summary + Clickable History Chips */}
          {reviews.length > 0 && (
            <div className="space-y-1.5 pt-1 border-t border-[#DCE6D8]/70 dark:border-[#1E3B2E]/70">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono">
                <span
                  data-testid="coach-accuracy-badge"
                  className="font-bold text-emerald-700 dark:text-emerald-300"
                >
                  Độ chính xác: {summary.accuracyPct}% ({summary.totalMoves} nước)
                </span>
                <div className="flex items-center gap-1.5">
                  {GRADE_ORDER.map((g) => {
                    const cnt = summary.counts[g];
                    if (cnt === 0) return null;
                    const meta = MOVE_GRADE_META[g];
                    return (
                      <span key={g} className={`font-bold ${meta.textClass}`} title={meta.label}>
                        {meta.symbol}{cnt}
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-1 max-h-[56px] overflow-y-auto">
                {reviews.slice(-16).map((r) => {
                  const meta = MOVE_GRADE_META[r.grade];
                  const selected = activeReview?.id === r.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setSelectedReviewId(r.id);
                        setRevealBetter(false);
                      }}
                      className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold border transition-colors cursor-pointer ${
                        selected
                          ? 'ring-1 ring-emerald-500 ' + meta.bgClass + ' ' + meta.textClass + ' ' + meta.borderClass
                          : 'bg-white/50 dark:bg-slate-900/50 border-slate-200 dark:border-white/10 ' + meta.textClass
                      }`}
                      title={`#${r.plyNumber} ${r.playedNotation} · ${meta.label}`}
                    >
                      {r.plyNumber}.{meta.symbol}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
