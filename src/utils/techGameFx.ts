export interface MutablePoint2D {
  x: number;
  y: number;
}

/**
 * Zero-allocation cubic Bezier evaluator matching the horizontal-S-curve control points
 * used by Traffic Router optical conduits. Mutates `out` in place so hot 60fps canvas loops
 * never allocate temporary point objects.
 */
export function evalCubicBezierInto(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  tRaw: number,
  out: MutablePoint2D
): void {
  const t = tRaw <= 0 ? 0 : tRaw >= 1 ? 1 : tRaw;
  const u = 1 - t;
  const dx = bx - ax;

  let cp1x: number;
  let cp1y: number;
  let cp2x: number;
  let cp2y: number;

  if (Math.abs(dx) < 18) {
    const bow = Math.max(42, Math.abs(by - ay) * 0.28);
    cp1x = ax + bow;
    cp1y = ay + (by - ay) * 0.25;
    cp2x = bx + bow;
    cp2y = by - (by - ay) * 0.25;
  } else {
    const dir = dx >= 0 ? 1 : -1;
    const offset = Math.max(38, Math.abs(dx) * 0.48) * dir;
    cp1x = ax + offset;
    cp1y = ay;
    cp2x = bx - offset;
    cp2y = by;
  }

  const uu = u * u;
  const tt = t * t;
  const uuu = uu * u;
  const ttt = tt * t;
  const threeUuT = 3 * uu * t;
  const threeUTt = 3 * u * tt;

  out.x = uuu * ax + threeUuT * cp1x + threeUTt * cp2x + ttt * bx;
  out.y = uuu * ay + threeUuT * cp1y + threeUTt * cp2y + ttt * by;
}

/**
 * In-place order-preserving array compaction to eliminate per-frame `.filter()` and `.map()`
 * object/array allocations in 60fps canvas simulation loops.
 */
export function compactInPlace<T>(items: T[], shouldKeep: (item: T) => boolean): number {
  let writeIdx = 0;
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (shouldKeep(item)) {
      items[writeIdx++] = item;
    }
  }
  items.length = writeIdx;
  return writeIdx;
}

// ---------------------------------------------------------------------------
// FeAcademy DOM Sniper Pooled Laser & Impact Spark FX (Zero shadowBlur)
// ---------------------------------------------------------------------------

export interface LaserTargetPoint {
  tx: number;
  ty: number;
  isHostage: boolean;
}

export interface LaserBeamFx {
  ox: number;
  oy: number;
  tx: number;
  ty: number;
  isHostage: boolean;
  age: number;
  duration: number;
}

export interface LaserSparkFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  life: number;
}

export interface LaserBurstState {
  beams: LaserBeamFx[];
  sparks: LaserSparkFx[];
  active: boolean;
}

export function createLaserBurst(
  ox: number,
  oy: number,
  targets: readonly LaserTargetPoint[],
  duration = 0.56
): LaserBurstState {
  const safeDur = Math.max(0.15, duration);
  const beams: LaserBeamFx[] = [];
  const sparks: LaserSparkFx[] = [];
  const maxSparksPerTarget = targets.length > 6 ? 4 : 7;

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i];
    beams.push({
      ox,
      oy,
      tx: t.tx,
      ty: t.ty,
      isHostage: t.isHostage,
      age: 0,
      duration: safeDur,
    });

    const color = t.isHostage ? '#FB7185' : '#34D399';
    for (let s = 0; s < maxSparksPerTarget; s++) {
      const angle = (Math.PI * 2 * s) / maxSparksPerTarget + (i % 3) * 0.35;
      const speed = 75 + ((s * 29 + i * 17) % 95);
      sparks.push({
        x: t.tx,
        y: t.ty,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 1.8 + (s % 2) * 0.9,
        age: 0,
        life: safeDur * (0.55 + (s % 3) * 0.14),
      });
    }
  }

  return {
    beams,
    sparks,
    active: beams.length > 0 || sparks.length > 0,
  };
}

/**
 * Advances a laser burst by `dt` seconds in place. Returns `true` while any beam or spark
 * remains visible so the caller can halt `requestAnimationFrame` as soon as the burst ends.
 */
export function stepLaserBurst(state: LaserBurstState, dt: number): boolean {
  if (!state.active) return false;
  const clampedDt = Math.max(0, Math.min(0.06, dt));

  compactInPlace(state.beams, (beam) => {
    beam.age += clampedDt;
    return beam.age < beam.duration;
  });

  compactInPlace(state.sparks, (sp) => {
    sp.age += clampedDt;
    sp.x += sp.vx * clampedDt;
    sp.y += sp.vy * clampedDt;
    sp.vx *= 0.92;
    sp.vy *= 0.92;
    return sp.age < sp.life;
  });

  state.active = state.beams.length > 0 || state.sparks.length > 0;
  return state.active;
}

/**
 * Draws multi-pass luminous plasma beams, expanding shockwave rings, and crisp sparks
 * without `ctx.shadowBlur` (which causes severe CPU stalls on software/high-DPR canvases).
 */
export function drawLaserBurst(
  ctx: CanvasRenderingContext2D,
  state: LaserBurstState,
  reducedMotion = false
): void {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!state.active) return;

  for (let i = 0; i < state.beams.length; i++) {
    const b = state.beams[i];
    const p = Math.min(1, b.age / b.duration);
    const fade = 1 - p * p;
    // Rapid bolt extend over first 14% of duration unless reducedMotion is enabled
    const travel = reducedMotion ? 1 : Math.min(1, p / 0.14);
    const ex = b.ox + (b.tx - b.ox) * travel;
    const ey = b.oy + (b.ty - b.oy) * travel;

    const outerColor = b.isHostage ? 'rgba(244, 63, 94, 0.28)' : 'rgba(16, 185, 129, 0.28)';
    const midColor = b.isHostage ? '#FB7185' : '#34D399';
    const ringColor = b.isHostage ? '#FDA4AF' : '#A7F3D0';

    // Outer wide glow pass (cheap stroke replacement for shadowBlur)
    ctx.globalAlpha = fade * 0.72;
    ctx.strokeStyle = outerColor;
    ctx.lineWidth = 10 * (1 - p * 0.45);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.ox, b.oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Saturated mid-plasma beam
    ctx.globalAlpha = fade;
    ctx.strokeStyle = midColor;
    ctx.lineWidth = 4 * (1 - p * 0.45);
    ctx.beginPath();
    ctx.moveTo(b.ox, b.oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Hot white core
    ctx.globalAlpha = fade * 0.95;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(b.ox, b.oy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Expanding impact shockwave rings once bolt reaches target
    if (travel >= 0.95) {
      const ringProgress = reducedMotion ? 0.35 : Math.min(1, (p - 0.1) / 0.9);
      const radius = 8 + ringProgress * 22;
      ctx.globalAlpha = fade * 0.85;
      ctx.strokeStyle = ringColor;
      ctx.lineWidth = 2.2 * (1 - ringProgress * 0.5);
      ctx.beginPath();
      ctx.arc(b.tx, b.ty, radius, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = fade * 0.45;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(b.tx, b.ty, Math.max(4, radius * 0.58), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  if (!reducedMotion) {
    for (let i = 0; i < state.sparks.length; i++) {
      const sp = state.sparks[i];
      const alpha = Math.max(0, 1 - sp.age / sp.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalAlpha = 1;
}
