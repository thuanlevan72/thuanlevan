import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from 'react';

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/**
 * Updates CSS custom properties (--lg-x, --lg-y, --lg-active) directly on the hovered
 * surface using a cached bounding rect and requestAnimationFrame throttling
 * so Apple Liquid Glass caustic sheen and specular rim follow the pointer smoothly
 * with zero React re-renders and zero layout thrashing.
 */
export function useLiquidPointer() {
  const rectRef = useRef<DOMRect | null>(null);
  const rafRef = useRef<number | null>(null);
  const pendingRef = useRef<{ el: HTMLElement; clientX: number; clientY: number } | null>(null);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pendingRef.current = null;
      rectRef.current = null;
    };
  }, []);

  const onPointerEnter = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || prefersReducedMotion()) return;
    const el = e.currentTarget;
    rectRef.current = el.getBoundingClientRect();
    el.style.setProperty('--lg-active', '1');
  }, []);

  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch' || prefersReducedMotion()) return;
    pendingRef.current = {
      el: e.currentTarget,
      clientX: e.clientX,
      clientY: e.clientY,
    };
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const pending = pendingRef.current;
      if (!pending) return;
      const { el, clientX, clientY } = pending;
      const rect = rectRef.current ?? el.getBoundingClientRect();
      rectRef.current = rect;
      if (rect.width <= 0 || rect.height <= 0) return;
      const x = (((clientX - rect.left) / rect.width) * 100).toFixed(1);
      const y = (((clientY - rect.top) / rect.height) * 100).toFixed(1);
      el.style.setProperty('--lg-x', `${x}%`);
      el.style.setProperty('--lg-y', `${y}%`);
    });
  }, []);

  const onPointerLeave = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    pendingRef.current = null;
    rectRef.current = null;
    const el = e.currentTarget;
    el.style.setProperty('--lg-x', '50%');
    el.style.setProperty('--lg-y', '18%');
    el.style.setProperty('--lg-active', '0');
  }, []);

  return { onPointerEnter, onPointerMove, onPointerLeave };
}
