import { useState } from 'react';
import { CheckCircle2, ChevronRight, Lightbulb, RotateCcw, Sparkles, X } from 'lucide-react';

export interface SimplePuzzleItem {
  id: string;
  title: string;
  hint: string;
  labelFromTo: string;
  onLoadToBoard?: () => void;
}

interface BoardPuzzleModalProps {
  title: string;
  subtitle: string;
  puzzles: readonly {
    id: string;
    title: string;
    hint: string;
    solutionFrom: { row: number; col: number };
    solutionTo: { row: number; col: number };
  }[];
  solvedIds: string[];
  onStartPuzzle: (index: number) => void;
  onClose: () => void;
}

export function BoardPuzzleModal({
  title,
  subtitle,
  puzzles,
  solvedIds,
  onStartPuzzle,
  onClose,
}: BoardPuzzleModalProps) {
  const [selectedHintId, setSelectedHintId] = useState<string | null>(null);

  return (
    <div
      data-testid="board-puzzle-modal"
      className="ux-modal-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/75"
    >
      <div className="ux-modal-pop w-full max-w-lg rounded-2xl border border-amber-400/40 bg-slate-900/95 text-white shadow-2xl p-4 sm:p-5 space-y-3.5 max-h-[85vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-extrabold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-amber-400" />
              {title}
            </h3>
            <p className="text-xs text-slate-300 mt-0.5">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ cờ thế"
            className="min-h-[34px] min-w-[34px] rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-2">
          {puzzles.map((pz, idx) => {
            const solved = solvedIds.includes(pz.id);
            const showHint = selectedHintId === pz.id;
            return (
              <div
                key={pz.id}
                className={`rounded-xl border p-3 flex flex-col gap-2 ${
                  solved
                    ? 'border-emerald-400/50 bg-emerald-950/35'
                    : 'border-white/10 bg-slate-800/75'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm flex items-center gap-1.5">
                      <span className="font-mono text-xs px-1.5 py-0.5 rounded bg-white/10">
                        #{idx + 1}
                      </span>
                      <span className="truncate">{pz.title}</span>
                      {solved && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setSelectedHintId(showHint ? null : pz.id)}
                      className="min-h-[30px] px-2 rounded-lg bg-amber-500/20 text-amber-200 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Lightbulb className="w-3 h-3" />
                      Gợi ý
                    </button>
                    <button
                      type="button"
                      data-testid={`puzzle-start-${idx}`}
                      onClick={() => onStartPuzzle(idx)}
                      className="min-h-[30px] px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                    >
                      {solved ? <RotateCcw className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                      {solved ? 'Giải lại' : 'Giải thế'}
                    </button>
                  </div>
                </div>
                {showHint && (
                  <p className="text-[11px] text-amber-200/95 bg-amber-500/10 border border-amber-400/25 rounded-lg px-2.5 py-1.5">
                    {pz.hint}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
