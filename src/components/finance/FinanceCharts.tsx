import React from 'react';
import { formatCompactVnd, formatVnd } from '../../utils/financeEngine.ts';
import type { CategoryBreakdownItem, SixMonthCashflowPoint } from '../../utils/financeTypes.ts';

interface ExpenseDonutChartProps {
  items: CategoryBreakdownItem[];
  totalAmount: number;
  hidden: boolean;
  activeCategoryId: string;
  onSelectCategory: (categoryId: string) => void;
}

export const ExpenseDonutChart: React.FC<ExpenseDonutChartProps> = ({
  items,
  totalAmount,
  hidden,
  activeCategoryId,
  onSelectCategory,
}) => {
  const size = 168;
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  if (items.length === 0 || totalAmount <= 0) {
    return (
      <div className="flex flex-col items-center justify-center py-8 text-center text-xs text-[var(--ux-ink-3)]">
        Chưa có khoản chi nào trong tháng này.
      </div>
    );
  }

  let cumulative = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-[var(--ux-surface-2)]"
          />
          {items.map((item) => {
            const fraction = item.amount / totalAmount;
            const dash = Math.max(0, fraction * circumference);
            const offset = -cumulative * circumference;
            cumulative += fraction;
            const isSelected = activeCategoryId === item.categoryId;
            return (
              <circle
                key={item.categoryId}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth={isSelected ? stroke + 4 : stroke}
                strokeDasharray={`${dash} ${circumference}`}
                strokeDashoffset={offset}
                className="cursor-pointer transition-all duration-200 hover:opacity-90"
                onClick={() =>
                  onSelectCategory(isSelected ? 'all' : item.categoryId)
                }
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <span className="text-[10px] font-medium uppercase tracking-wide text-[var(--ux-ink-3)]">
            Tổng chi
          </span>
          <span className="font-mono text-sm font-bold tabular-nums text-[var(--ux-ink)] truncate max-w-full">
            {hidden ? '••••••' : formatCompactVnd(totalAmount)}
          </span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5 min-w-0">
        {items.slice(0, 6).map((item) => {
          const isSelected = activeCategoryId === item.categoryId;
          return (
            <button
              key={item.categoryId}
              type="button"
              onClick={() =>
                onSelectCategory(isSelected ? 'all' : item.categoryId)
              }
              className={`w-full flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-[var(--ux-accent-soft)] ring-1 ring-[var(--ux-accent)]'
                  : 'hover:bg-[var(--ux-surface-2)]'
              }`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate font-medium text-[var(--ux-ink)]">
                  {item.name}
                </span>
              </span>
              <span className="shrink-0 font-mono text-[11px] tabular-nums text-[var(--ux-ink-2)]">
                {hidden ? '••••' : formatVnd(item.amount)} · {item.pct}%
              </span>
            </button>
          );
        })}
        {items.length > 6 && (
          <p className="text-[10px] text-[var(--ux-ink-3)] pl-2">
            +{items.length - 6} danh mục khác
          </p>
        )}
      </div>
    </div>
  );
};

interface CashflowSixMonthChartProps {
  points: SixMonthCashflowPoint[];
  hidden: boolean;
  activeMonthKey: string;
  onSelectMonth: (monthKey: string) => void;
}

export const CashflowSixMonthChart: React.FC<CashflowSixMonthChartProps> = ({
  points,
  hidden,
  activeMonthKey,
  onSelectMonth,
}) => {
  const maxVal = Math.max(
    1,
    ...points.flatMap((p) => [p.income, p.expense])
  );

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between text-[11px]">
        <div className="inline-flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--ux-ink-2)]">
            <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" />
            Thu nhập
          </span>
          <span className="inline-flex items-center gap-1.5 text-[var(--ux-ink-2)]">
            <span className="w-2.5 h-2.5 rounded-xs bg-rose-500" />
            Chi tiêu
          </span>
        </div>
        <span className="font-mono text-[10px] text-[var(--ux-ink-3)]">
          Chạm cột để xem tháng
        </span>
      </div>

      <div className="grid grid-cols-6 gap-2 items-end h-[168px] pt-5 px-1">
        {points.map((pt) => {
          const incPct = pt.income > 0 ? Math.max(4, Math.round((pt.income / maxVal) * 100)) : 0;
          const expPct = pt.expense > 0 ? Math.max(4, Math.round((pt.expense / maxVal) * 100)) : 0;
          const isCurrent = pt.monthKey === activeMonthKey;

          return (
            <button
              key={pt.monthKey}
              type="button"
              onClick={() => onSelectMonth(pt.monthKey)}
              className={`group flex flex-col items-center gap-1.5 h-full justify-end rounded-xl p-1 transition-colors cursor-pointer ${
                isCurrent ? 'bg-[var(--ux-accent-soft)]/70' : 'hover:bg-[var(--ux-surface-2)]/70'
              }`}
              title={`${pt.monthKey} · Thu: ${hidden ? '••••' : formatVnd(pt.income)} · Chi: ${hidden ? '••••' : formatVnd(pt.expense)}`}
            >
              <div className="flex items-end justify-center gap-1 w-full flex-1 min-h-0">
                <div className="relative flex-1 max-w-[16px] h-full flex items-end">
                  <div
                    className="w-full rounded-t-md bg-emerald-500/90 group-hover:bg-emerald-500 transition-all duration-300"
                    style={{ height: `${incPct}%` }}
                  />
                </div>
                <div className="relative flex-1 max-w-[16px] h-full flex items-end">
                  <div
                    className="w-full rounded-t-md bg-rose-500/85 group-hover:bg-rose-500 transition-all duration-300"
                    style={{ height: `${expPct}%` }}
                  />
                </div>
              </div>
              <div className="text-center leading-tight">
                <div
                  className={`font-mono text-[11px] font-semibold ${
                    isCurrent ? 'text-[var(--ux-accent)]' : 'text-[var(--ux-ink-2)]'
                  }`}
                >
                  {pt.label}
                </div>
                {!hidden && (
                  <div className="font-mono text-[9px] text-[var(--ux-ink-3)] tabular-nums">
                    {pt.net >= 0 ? '+' : ''}
                    {formatCompactVnd(pt.net)}
                  </div>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
