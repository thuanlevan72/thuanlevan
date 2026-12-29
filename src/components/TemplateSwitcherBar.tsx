// Lucian UX/UI Prompt #039 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#039
import { Camera, Feather, LayoutGrid, Minimize2, Sparkles, Zap } from 'lucide-react';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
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

function getActiveTextClasses(id: string): string {
  switch (id) {
    case 'classical':
      return 'text-[#8B2324] dark:text-[#F4B860] font-semibold';
    case 'introvert':
      return 'text-[var(--ux-ink)] font-semibold';
    case 'extrovert':
      return 'text-white font-semibold';
    case 'youthful':
      return 'text-white dark:text-[#07140E] font-semibold';
    case 'retro':
      return 'text-[#6B3F1D] dark:text-[#FBBF24] font-semibold';
    default:
      return 'text-[var(--ux-ink)] font-semibold';
  }
}

function getActiveThumbTintClasses(id: string): string {
  switch (id) {
    case 'classical':
      return '!bg-[#FBF6EC]/90 dark:!bg-[#231912]/90 !border-[#D7C3A1] dark:!border-[#6B4E2E]';
    case 'extrovert':
      return '!bg-[#169C68] !border-[#169C68]/40 !shadow-[0_8px_18px_-6px_rgba(22,156,104,0.55)]';
    case 'youthful':
      return '!bg-[#0D9488] dark:!bg-[#10B981] !border-[#0D9488]/40 !shadow-[0_8px_18px_-6px_rgba(13,148,136,0.45)]';
    case 'retro':
      return '!bg-[#F4ECD8]/92 dark:!bg-[#261E16]/92 !border-dashed !border-[#B45309]/60 dark:!border-[#F59E0B]/60';
    default:
      return '';
  }
}

interface ThumbRect {
  x: number;
  y: number;
  width: number;
  height: number;
  ready: boolean;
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
  const tablistRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [thumb, setThumb] = useState<ThumbRect>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    ready: false,
  });

  const measureThumb = useCallback(() => {
    const container = tablistRef.current;
    const activeBtn = tabRefs.current[activeId];
    if (!container || !activeBtn) return;
    setThumb({
      x: activeBtn.offsetLeft,
      y: activeBtn.offsetTop,
      width: activeBtn.offsetWidth,
      height: activeBtn.offsetHeight,
      ready: true,
    });
  }, [activeId]);

  useLayoutEffect(() => {
    measureThumb();
    const container = tablistRef.current;
    if (!container || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measureThumb);
    observer.observe(container);
    return () => observer.disconnect();
  }, [measureThumb, options.length]);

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
        ref={tablistRef}
        role="tablist"
        aria-label={ariaLabel}
        className="ux-liquid-pill relative grid grid-cols-2 min-[380px]:grid-cols-3 sm:inline-flex sm:flex-wrap items-center gap-1 p-1.5 rounded-2xl w-full sm:w-auto"
      >
        <span
          aria-hidden="true"
          style={{
            width: thumb.width,
            height: thumb.height,
            transform: `translate3d(${thumb.x}px, ${thumb.y}px, 0)`,
            opacity: thumb.ready ? 1 : 0,
          }}
          className={`ux-liquid-thumb rounded-xl ${getActiveThumbTintClasses(activeId)}`}
        />
        {options.map((option) => {
          const isActive = option.id === activeId;
          return (
            <button
              key={option.id}
              ref={(el) => {
                tabRefs.current[option.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              title={option.shortDesc}
              onClick={() => onChange(option.id)}
              className={`relative z-10 ux-btn-tactile inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 min-h-[38px] rounded-xl text-[11px] sm:text-xs transition-colors duration-200 whitespace-nowrap cursor-pointer ${
                isActive
                  ? getActiveTextClasses(option.id)
                  : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] font-medium'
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
