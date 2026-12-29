import { Terminal } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { TERMINAL_SUGGESTIONS } from '../data/portfolioData.ts';
import { useScrollReveal } from '../hooks/useScrollReveal.ts';
import { executeCliCommand, TerminalEntry } from '../utils/portfolioLogic.ts';

export function InteractiveTerminal() {
  const [inputValue, setInputValue] = useState('');
  const [history, setHistory] = useState<TerminalEntry[]>([]);
  const outputContainerRef = useRef<HTMLDivElement>(null);
  const idCounterRef = useRef(0);
  const reveal = useScrollReveal<HTMLElement>();

  useEffect(() => {
    const el = outputContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [history]);

  const runCommand = (rawCommand: string) => {
    const result = executeCliCommand(rawCommand);
    if (result.action === 'noop') return;

    if (result.action === 'clear') {
      setHistory([]);
      return;
    }

    idCounterRef.current += 1;
    const echoId = `cmd-${idCounterRef.current}`;
    idCounterRef.current += 1;
    const respId = `res-${idCounterRef.current}`;

    setHistory((prev) => [
      ...prev,
      { id: echoId, text: result.commandEcho, toneClass: 'text-[#5CE2AE] font-semibold' },
      { id: respId, text: result.responseText, toneClass: result.responseToneClass },
    ]);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    runCommand(inputValue);
    setInputValue('');
  };

  return (
    <section
      id="terminal"
      ref={reveal.ref}
      className={`scroll-mt-24 space-y-5 pt-4 ux-reveal ${reveal.visible ? 'ux-reveal-visible' : ''}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-1.5">
          <p className="inline-flex items-center gap-1.5 text-xs font-mono uppercase tracking-[0.12em] font-semibold text-[var(--ux-accent)]">
            <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Tra Cứu Nhanh Qua Dòng Lệnh</span>
          </p>
          <h2 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.02em] text-[var(--ux-ink)]">
            Terminal Hồ Sơ Kỹ Thuật &amp; Tác Phẩm
          </h2>
        </div>
        <span className="text-xs text-[var(--ux-ink-2)]">
          Gõ lệnh hoặc chọn nhanh bên dưới
        </span>
      </div>

      <div
        id="terminal-box"
        className="rounded-3xl bg-[#070C09] text-[#F2F5ED] shadow-[0_0_0_1px_rgba(255,255,255,0.12),0_26px_54px_-24px_rgba(7,20,14,0.65)] overflow-hidden font-mono"
      >
        <div className="px-5 py-3.5 bg-[#0F1713] border-b border-white/10 flex items-center justify-between gap-3 text-xs text-white/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="inline-flex items-center gap-1.5" aria-hidden="true">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
            </span>
            <span className="truncate font-medium text-white/80">bash — thuanle@portfolio</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[#5CE2AE] font-medium shrink-0">
            <span aria-hidden="true" className="w-1.5 h-1.5 rounded-full bg-[#5CE2AE] ux-status-pulse" />
            <span>Sẵn Sàng</span>
          </span>
        </div>

        <div
          id="terminal-output"
          ref={outputContainerRef}
          className="p-5 sm:p-7 text-xs sm:text-sm space-y-3 min-h-[200px] max-h-[340px] overflow-y-auto text-[#F2F5ED]/80"
        >
          <p className="text-[#F2F5ED] leading-relaxed">
            Chào mừng bạn đến với CLI của <strong className="text-[#5CE2AE]">Thuận Lê</strong>. Gõ{' '}
            <code className="text-[#5CD1C5] font-semibold">help</code> hoặc chọn một lệnh gợi ý để
            tra cứu nhanh.<span aria-hidden="true" className="ux-terminal-caret" />
          </p>
          <div id="terminal-history" className="space-y-3">
            {history.map((entry) => (
              <pre
                key={entry.id}
                className={`${entry.toneClass} whitespace-pre-wrap font-mono leading-relaxed text-xs sm:text-sm`}
              >
                {entry.text}
              </pre>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-5 py-3.5 bg-[#0F1713] border-t border-white/10 flex items-center gap-2.5 sm:gap-3"
        >
          <label
            htmlFor="terminal-input"
            className="text-[#5CE2AE] font-semibold text-xs shrink-0"
          >
            thuanle:~$
          </label>
          <input
            id="terminal-input"
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Nhập 'ai-agents', 'cv', 'gallery', 'dotnet --info', 'projects', 'clear'..."
            autoComplete="off"
            className="flex-1 min-w-0 bg-transparent border-none text-white placeholder:text-white/35 focus:outline-none focus:ring-0 font-mono text-base sm:text-sm"
          />
          <button
            type="submit"
            className="ux-btn-tactile ux-btn-shimmer min-h-[40px] px-4 py-2 rounded-xl bg-[#169C68] hover:bg-[#117E53] text-white font-sans font-semibold text-xs transition-colors duration-200 cursor-pointer shrink-0"
          >
            Chạy Lệnh
          </button>
        </form>

        <div className="px-3.5 sm:px-5 py-3 bg-[#0A110D] border-t border-white/10 flex flex-nowrap sm:flex-wrap items-center gap-2 overflow-x-auto no-scrollbar text-xs text-white/55">
          <span className="mr-1 shrink-0">Gợi ý:</span>
          {TERMINAL_SUGGESTIONS.map((item) => (
            <button
              key={item.command}
              type="button"
              onClick={() => runCommand(item.command)}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#16201B] hover:bg-[#202D26] text-[#F2F5ED] border border-white/10 hover:border-[#5CE2AE]/55 transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
