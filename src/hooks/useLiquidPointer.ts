import { type PointerEvent as ReactPointerEvent, useCallback } from 'react';

/**
 * Updates CSS custom properties (--lg-x, --lg-y) directly on the hovered surface
 * so Liquid Glass refraction highlights follow the pointer smoothly with zero re-renders.
 */
export function useLiquidPointer() {
  const onPointerMove = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.pointerType === 'touch') return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = (((e.clientX - rect.left) / rect.width) * 100).toFixed(1);
    const y = (((e.clientY - rect.top) / rect.height) * 100).toFixed(1);
    el.style.setProperty('--lg-x', `${x}%`);
    el.style.setProperty('--lg-y', `${y}%`);
  }, []);

  const onPointerLeave = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    e.currentTarget.style.setProperty('--lg-x', '50%');
    e.currentTarget.style.setProperty('--lg-y', '18%');
  }, []);

  return { onPointerMove, onPointerLeave };
}
