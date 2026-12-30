import { type PointerEvent as ReactPointerEvent, useCallback, useEffect, useRef } from 'react';
import {
  LIQUID_POINTER_REST_VARS,
  type LiquidPointerOptions,
  computeLiquidPointerMetrics,
} from '../utils/liquidGlassMath.ts';

interface CachedRectEntry {
  rect: DOMRect;
  scrollX: number;
  scrollY: number;
}

interface PendingPoint {
  clientX: number;
  clientY: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

function applyRestVars(el: HTMLElement): void {
  for (const [key, value] of Object.entries(LIQUID_POINTER_REST_VARS)) {
    el.style.setProperty(key, value);
  }
}

function readFreshRect(
  el: HTMLElement,
  cache: WeakMap<HTMLElement, CachedRectEntry>
): DOMRect {
  const scrollX = typeof window !== 'undefined' ? window.scrollX : 0;
  const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
  const cached = cache.get(el);
  if (cached && cached.scrollX === scrollX && cached.scrollY === scrollY) {
    return cached.rect;
  }
  const rect = el.getBoundingClientRect();
  cache.set(el, { rect, scrollX, scrollY });
  return rect;
}

function applyMetrics(
  el: HTMLElement,
  clientX: number,
  clientY: number,
  cache: WeakMap<HTMLElement, CachedRectEntry>,
  options: LiquidPointerOptions
): void {
  const rect = readFreshRect(el, cache);
  const metrics = computeLiquidPointerMetrics(clientX, clientY, rect, options);
  el.style.setProperty('--lg-x', metrics.xPct);
  el.style.setProperty('--lg-y', metrics.yPct);
  el.style.setProperty('--lg-rx', metrics.rxDeg);
  el.style.setProperty('--lg-ry', metrics.ryDeg);
  el.style.setProperty('--lg-glare-angle', metrics.glareAngleDeg);
  el.style.setProperty('--lg-sx', metrics.sxPx);
  el.style.setProperty('--lg-sy', metrics.syPx);
  el.style.setProperty('--lg-active', '1');
}

/**
 * Updates 3D Liquid Glass CSS custom properties (--lg-x, --lg-y, --lg-rx, --lg-ry,
 * --lg-glare-angle, --lg-sx, --lg-sy, --lg-active) directly on each hovered surface.
 *
 * Uses per-element WeakMap rect caching (invalidated automatically on scroll) and a
 * per-element pending Map flushed in a single requestAnimationFrame so attaching one
 * hook instance across multiple sibling cards never collides or drops frames.
 */
export function useLiquidPointer(options: LiquidPointerOptions = {}) {
  const maxTiltDeg = options.maxTiltDeg;
  const dampenLarge = options.dampenLarge;

  const rectCacheRef = useRef<WeakMap<HTMLElement, CachedRectEntry>>(new WeakMap());
  const pendingRef = useRef<Map<HTMLElement, PendingPoint>>(new Map());
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const pending = pendingRef.current;
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      pending.clear();
    };
  }, []);

  const scheduleFlush = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const pending = pendingRef.current;
      if (pending.size === 0) return;
      const opts: LiquidPointerOptions = { maxTiltDeg, dampenLarge };
      const cache = rectCacheRef.current;
      pending.forEach((point, el) => {
        if (!el.isConnected) return;
        applyMetrics(el, point.clientX, point.clientY, cache, opts);
      });
      pending.clear();
    });
  }, [maxTiltDeg, dampenLarge]);

  const onPointerEnter = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch' || prefersReducedMotion()) return;
      const el = e.currentTarget;
      const scrollX = typeof window !== 'undefined' ? window.scrollX : 0;
      const scrollY = typeof window !== 'undefined' ? window.scrollY : 0;
      rectCacheRef.current.set(el, {
        rect: el.getBoundingClientRect(),
        scrollX,
        scrollY,
      });
      el.dataset.liquidBound = 'true';
      el.dataset.liquidActive = 'true';
      applyMetrics(el, e.clientX, e.clientY, rectCacheRef.current, {
        maxTiltDeg,
        dampenLarge,
      });
    },
    [maxTiltDeg, dampenLarge]
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLElement>) => {
      if (e.pointerType === 'touch' || prefersReducedMotion()) return;
      const el = e.currentTarget;
      if (el.dataset.liquidActive !== 'true') {
        el.dataset.liquidBound = 'true';
        el.dataset.liquidActive = 'true';
      }
      pendingRef.current.set(el, {
        clientX: e.clientX,
        clientY: e.clientY,
      });
      scheduleFlush();
    },
    [scheduleFlush]
  );

  const onPointerLeave = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    // Remove only this element so sibling cards mid-frame still update smoothly.
    pendingRef.current.delete(el);
    rectCacheRef.current.delete(el);
    delete el.dataset.liquidActive;
    applyRestVars(el);
  }, []);

  return { onPointerEnter, onPointerMove, onPointerLeave };
}
