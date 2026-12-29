import { memo, useEffect, useState, type MutableRefObject } from 'react';

interface BoardElapsedClockProps {
  running: boolean;
  resetEpoch: number;
  elapsedRef?: MutableRefObject<number>;
  className?: string;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/**
 * Isolated memoized elapsed-match clock so 1-second ticks never re-render
 * the entire 3,000+ line Chess / Xiangqi board component tree.
 */
export const BoardElapsedClock = memo(function BoardElapsedClock({
  running,
  resetEpoch,
  elapsedRef,
  className,
}: BoardElapsedClockProps) {
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    setSeconds(0);
    if (elapsedRef) elapsedRef.current = 0;
  }, [resetEpoch, elapsedRef]);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setSeconds((prev) => {
        const next = prev + 1;
        if (elapsedRef) elapsedRef.current = next;
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, elapsedRef]);

  return (
    <span data-testid="board-elapsed-clock" className={className}>
      {formatClock(seconds)}
    </span>
  );
});
