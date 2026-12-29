// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
import { Camera, Feather, LayoutGrid, Minimize2, Sparkles, Zap } from 'lucide-react';
import { TemplateOption } from '../utils/portfolioLogic.ts';

interface TemplateSwitcherBarProps<T extends string> {
  id: string;
  label: string;
  ariaLabel: string;
  options: TemplateOption<T>[];
  activeId: T;
  onChange: (nextId: T) => void;
}

function getTemplateIcon(id: string) {
  switch (id) {
    case 'modern':
      return <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'classical':
      return <Feather className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'introvert':
      return <Minimize2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'extrovert':
      return <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'youthful':
      return <Zap className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    case 'retro':
      return <Camera className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
    default:
      return <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />;
  }
}

function getActiveAccentClasses(id: string): string {
  switch (id) {
    case 'classical':
      return 'bg-[#FBF6EC] dark:bg-[#231912] text-[#8B2324] dark:text-[#F4B860] shadow-[0_0_0_1px_#D7C3A1] dark:shadow-[0_0_0_1px_#6B4E2E] font-semibold';
    case 'introvert':
      return 'bg-[var(--ux-surface)] text-[var(--ux-ink)] shadow-[0_0_0_1px_var(--ux-line-2)] font-semibold';
    case 'extrovert':
      return 'bg-[#169C68] text-white shadow-[0_8px_18px_-6px_rgba(22,156,104,0.55)] font-semibold';
    case 'youthful':
      return 'bg-[#0D9488] dark:bg-[#10B981] text-white dark:text-[#07140E] shadow-[0_8px_18px_-6px_rgba(13,148,136,0.45)] font-semibold';
    case 'retro':
      return 'bg-[#F4ECD8] dark:bg-[#261E16] text-[#6B3F1D] dark:text-[#FBBF24] border border-dashed border-[#B45309]/55 dark:border-[#F59E0B]/55 font-semibold';
    default:
      return 'bg-[var(--ux-surface)] text-[var(--ux-ink)] shadow-[0_0_0_1px_var(--ux-line-2),0_4px_12px_-4px_var(--ux-shadow)] font-semibold';
  }
}

export function TemplateSwitcherBar<T extends string>({
  id,
  label,
  ariaLabel,
  options,
  activeId,
  onChange,
}: TemplateSwitcherBarProps<T>) {
  const activeOption = options.find((opt) => opt.id === activeId);

  return (
    <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-xs text-[var(--ux-ink-2)] min-w-0">
        <span className="font-mono uppercase tracking-[0.12em] font-semibold text-[var(--ux-accent)] shrink-0">
          {label}
        </span>
        {activeOption && (
          <>
            <span aria-hidden="true" className="text-[var(--ux-line-2)] shrink-0">
              ·
            </span>
            <span className="truncate font-medium text-[var(--ux-ink)]">
              {activeOption.shortDesc}
            </span>
          </>
        )}
      </div>

      <div
        id={id}
        role="tablist"
        aria-label={ariaLabel}
        className="grid grid-cols-2 min-[380px]:grid-cols-3 sm:inline-flex sm:flex-wrap items-center gap-1 p-1.5 rounded-2xl bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)] w-full sm:w-auto"
      >
        {options.map((option) => {
          const isActive = option.id === activeId;
          return (
            <button
              key={option.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              title={option.shortDesc}
              onClick={() => onChange(option.id)}
              style={{
                transitionTimingFunction: 'var(--ux-spring)',
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-xl text-[11px] sm:text-xs transition-all duration-300 whitespace-nowrap cursor-pointer ${
                isActive
                  ? getActiveAccentClasses(option.id)
                  : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] hover:bg-[var(--ux-surface)]/50 font-medium'
              }`}
            >
              {getTemplateIcon(option.id)}
              <span>{option.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
