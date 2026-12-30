export interface LiquidPointerRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LiquidPointerOptions {
  /** Maximum 3D tilt angle in degrees on standard cards (automatically dampened on larger surfaces). */
  maxTiltDeg?: number;
  /** Disable automatic damping on wide/tall containers if explicitly desired. */
  dampenLarge?: boolean;
}

export interface LiquidPointerMetrics {
  xPct: string;
  yPct: string;
  rxDeg: string;
  ryDeg: string;
  glareAngleDeg: string;
  sxPx: string;
  syPx: string;
  effectiveMaxTilt: number;
}

export const LIQUID_POINTER_REST_VARS: Readonly<Record<string, string>> = {
  '--lg-x': '50%',
  '--lg-y': '18%',
  '--lg-rx': '0deg',
  '--lg-ry': '0deg',
  '--lg-glare-angle': '118deg',
  '--lg-sx': '0px',
  '--lg-sy': '20px',
  '--lg-active': '0',
};

const DEFAULT_MAX_TILT_DEG = 3.6;

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function computeLiquidPointerMetrics(
  clientX: number,
  clientY: number,
  rect: LiquidPointerRect,
  options: LiquidPointerOptions = {}
): LiquidPointerMetrics {
  const baseTilt =
    typeof options.maxTiltDeg === 'number' && Number.isFinite(options.maxTiltDeg)
      ? clamp(options.maxTiltDeg, 0, 12)
      : DEFAULT_MAX_TILT_DEG;

  if (!rect || rect.width <= 0 || rect.height <= 0) {
    return {
      xPct: '50.0%',
      yPct: '18.0%',
      rxDeg: '0.00deg',
      ryDeg: '0.00deg',
      glareAngleDeg: '118.0deg',
      sxPx: '0.0px',
      syPx: '20.0px',
      effectiveMaxTilt: 0,
    };
  }

  let scale = 1;
  if (options.dampenLarge !== false) {
    if (rect.width > 820 || rect.height > 520) {
      scale = 0.42;
    } else if (rect.width > 560 || rect.height > 360) {
      scale = 0.72;
    }
  }
  const effectiveMaxTilt = Number((baseTilt * scale).toFixed(3));

  const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
  const ny = clamp((clientY - rect.top) / rect.height, 0, 1);
  const cx = nx * 2 - 1;
  const cy = ny * 2 - 1;

  // Tactile press-in tilt: hovering top tips top away (+rx), hovering right tips right away (+ry)
  const rx = -cy * effectiveMaxTilt;
  const ry = cx * effectiveMaxTilt;
  const glareAngle = 118 + cx * 24;
  const sx = -cx * 10;
  const sy = -cy * 8 + 20;

  return {
    xPct: `${(nx * 100).toFixed(1)}%`,
    yPct: `${(ny * 100).toFixed(1)}%`,
    rxDeg: `${(Object.is(rx, -0) ? 0 : rx).toFixed(2)}deg`,
    ryDeg: `${(Object.is(ry, -0) ? 0 : ry).toFixed(2)}deg`,
    glareAngleDeg: `${glareAngle.toFixed(1)}deg`,
    sxPx: `${(Object.is(sx, -0) ? 0 : sx).toFixed(1)}px`,
    syPx: `${(Object.is(sy, -0) ? 0 : sy).toFixed(1)}px`,
    effectiveMaxTilt,
  };
}
