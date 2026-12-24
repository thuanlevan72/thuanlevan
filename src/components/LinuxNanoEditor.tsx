import { useEffect, useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { FileEdit, Save, X } from 'lucide-react';

interface LinuxNanoEditorProps {
  filePath: string;
  draft: string;
  dirty: boolean;
  hintText?: string;
  onChange: (next: string) => void;
  onSave: () => void;
  onClose: () => void;
}

export function LinuxNanoEditor({
  filePath,
  draft,
  dirty,
  hintText,
  onChange,
  onSave,
  onClose,
}: LinuxNanoEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (el) {
        el.focus({ preventScroll: true });
        el.setSelectionRange(el.value.length, el.value.length);
      }
    });
    return () => window.cancelAnimationFrame(raf);
  }, [filePath]);

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'o' || e.key.toLowerCase() === 's')) {
      e.preventDefault();
      e.stopPropagation();
      onSave();
      return;
    }

    if ((e.ctrlKey && e.key.toLowerCase() === 'x') || e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const updated = `${draft.slice(0, start)}    ${draft.slice(end)}`;
      onChange(updated);
      window.requestAnimationFrame(() => {
        target.selectionStart = start + 4;
        target.selectionEnd = start + 4;
      });
    }
  };

  const lineCount = draft.split('\n').length;

  return (
    <div
      role="region"
      aria-label={`Trình soạn thảo GNU nano cho ${filePath}`}
      className="flex flex-col flex-1 min-h-[380px] sm:min-h-[450px] mobile-ls:min-h-[220px] bg-[#040B08] border-y border-emerald-700/70 font-mono"
    >
      {/* GNU nano Title Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-emerald-950/75 border-b border-emerald-800/80 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <FileEdit className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
          <span className="font-bold text-white truncate">GNU nano 7.2</span>
          <span className="text-cyan-300 truncate">{filePath}</span>
        </div>
        <div className="flex items-center gap-2 text-[11px] shrink-0">
          <span className="text-emerald-300/80 tabular-nums">{lineCount} dòng</span>
          <span
            className={`px-2 py-0.5 rounded font-bold ${
              dirty
                ? 'bg-amber-500/20 border border-amber-400/60 text-amber-200'
                : 'bg-emerald-500/15 border border-emerald-500/40 text-emerald-300'
            }`}
          >
            {dirty ? 'Chưa lưu' : 'Đã lưu'}
          </span>
        </div>
      </div>

      {/* Optional Contextual Requirement Strip */}
      {hintText && (
        <div className="px-3 py-1.5 bg-[#061510] border-b border-emerald-900/70 text-[11px] text-sky-200">
          <strong className="text-amber-300">Gợi ý sửa file:</strong> {hintText}
        </div>
      )}

      {/* Editable Buffer */}
      <label htmlFor="linux-nano-textarea" className="sr-only">
        Nội dung tệp {filePath}
      </label>
      <textarea
        id="linux-nano-textarea"
        ref={textareaRef}
        rows={14}
        value={draft}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        className="flex-1 min-h-[280px] sm:min-h-[340px] w-full resize-none bg-[#030705] text-[#E2E8F0] p-3 text-xs sm:text-[13px] leading-relaxed focus:outline-none selection:bg-emerald-500/35"
      />

      {/* GNU nano Shortcut Footer Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#07130E] border-t border-emerald-800/80">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSave}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-[#03120B] font-bold text-xs cursor-pointer transition-colors"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>^O Lưu tệp</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-700/80 bg-[#0A1812] hover:border-amber-400 text-emerald-100 text-xs cursor-pointer transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>^X Thoát nano</span>
          </button>
        </div>
        <span className="text-[11px] text-emerald-400/80 hidden sm:inline">
          Ctrl+O Lưu · Ctrl+X / Esc Thoát · Tab Thụt lề
        </span>
      </div>
    </div>
  );
}
