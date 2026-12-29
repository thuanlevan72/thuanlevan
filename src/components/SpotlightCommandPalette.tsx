import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Compass, Gamepad2, Search, Sparkles, X } from 'lucide-react';
import { filterSpotlightItems, type SpotlightItem } from '../utils/spotlightSearch.ts';
import type { SiteLocale } from '../utils/i18nLocale.ts';

interface SpotlightCommandPaletteProps {
  open: boolean;
  locale: SiteLocale;
  onClose: () => void;
  onSelect: (item: SpotlightItem) => void;
}

export function SpotlightCommandPalette({
  open,
  locale,
  onClose,
  onSelect,
}: SpotlightCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const results = useMemo(() => filterSpotlightItems(query), [query]);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    const t = window.setTimeout(() => inputRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIdx((i) => (results.length === 0 ? 0 : (i + 1) % results.length));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIdx((i) => (results.length === 0 ? 0 : (i - 1 + results.length) % results.length));
        return;
      }
      if (e.key === 'Enter' && results[activeIdx]) {
        e.preventDefault();
        onSelect(results[activeIdx]);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeIdx, onClose, onSelect, open, results]);

  if (!open) return null;

  return (
    <div
      data-testid="spotlight-palette"
      className="ux-modal-backdrop fixed inset-0 z-[80] flex items-start justify-center pt-3 sm:pt-[10vh] px-2.5 sm:px-4 bg-slate-950/55"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ux-modal-pop ux-liquid-glass-strong w-full max-w-xl rounded-3xl border border-[var(--ux-line)] shadow-2xl overflow-hidden text-[var(--ux-ink)]">
        {/* Search Header */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--ux-line)]">
          <Search className="w-5 h-5 text-[var(--ux-accent)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            data-testid="spotlight-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              locale === 'en'
                ? 'Jump to any page, 14 games, or quick action... (e.g. phom, cv, dark)'
                : 'Tìm nhanh trang, 14 game, hoặc thao tác... (vd: phom, cờ tướng, cv, sáng)'
            }
            className="flex-1 min-w-0 bg-transparent outline-none text-base placeholder:text-[var(--ux-ink-3)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng Spotlight"
            className="w-10 h-10 sm:w-8 sm:h-8 rounded-xl bg-[var(--ux-surface-2)] hover:bg-[var(--ux-surface-3)] inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-1">
          {results.length === 0 ? (
            <div className="py-10 text-center text-sm text-[var(--ux-ink-3)]">
              {locale === 'en' ? 'No matching results.' : 'Không tìm thấy mục phù hợp.'}
            </div>
          ) : (
            results.map((item, idx) => {
              const selected = idx === activeIdx;
              const Icon =
                item.kind === 'game' ? Gamepad2 : item.kind === 'route' ? Compass : Sparkles;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`spotlight-item-${item.id}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className={`w-full min-h-[48px] text-left flex items-center gap-3 px-3 py-2.5 rounded-2xl transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)]'
                      : 'hover:bg-[var(--ux-surface-2)] text-[var(--ux-ink)]'
                  }`}
                >
                  <span
                    className={`w-8 h-8 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      selected
                        ? 'bg-black/15 text-current'
                        : 'bg-[var(--ux-surface-2)] text-[var(--ux-accent)]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold truncate">{item.title}</p>
                    <p
                      className={`text-xs truncate ${
                        selected ? 'opacity-85' : 'text-[var(--ux-ink-3)]'
                      }`}
                    >
                      {item.subtitle}
                    </p>
                  </div>
                  <ArrowRight className={`w-4 h-4 shrink-0 ${selected ? 'opacity-100' : 'opacity-35'}`} />
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between gap-2 px-4 py-2 border-t border-[var(--ux-line)] text-[11px] font-mono text-[var(--ux-ink-3)]">
          <span className="hidden sm:inline">↑↓ di chuyển · Enter chọn · Esc đóng</span>
          <span className="sm:hidden">{results.length} {locale === 'en' ? 'items' : 'mục'}</span>
          <span className="hidden sm:inline">⌘K / Ctrl+K</span>
        </div>
      </div>
    </div>
  );
}
