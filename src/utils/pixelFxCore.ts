import { composite, clearFrame, createFrame, createFx } from '../vendor/pixelfx/core/fx.js';

export type PixelFxRegistryMap = Record<string, {
  meta?: {
    name?: string;
    desc?: string;
    tags?: string[];
    size?: number[];
    origin?: number[];
    duration?: number;
    loop?: boolean;
    fps?: number;
    actor?: number | boolean;
    options?: Record<string, unknown>;
  };
  create?: (o: Record<string, unknown>) => unknown;
  draw?: (p: unknown, t: number, o: Record<string, unknown>) => void;
}>;

interface SpriteSlot {
  key: string;
  w: number;
  h: number;
  frame: ReturnType<typeof createFrame>;
  rgba: Uint8ClampedArray;
  imageData: ImageData | null;
  canvas: HTMLCanvasElement | null;
  ctx: CanvasRenderingContext2D | null;
}

export interface ActivePixelFxInstance {
  id: string;
  effectId: string;
  fx: ReturnType<typeof createFx>;
  x: number;
  y: number;
  fw: number;
  fh: number;
  fox: number;
  foy: number;
  scale: number;
  alpha: number;
  playbackRate: number;
  elapsed: number;
  autoStopAfter: number;
  stopped: boolean;
  priority: number;
  lastRasterElapsed: number;
  hasRenderedFrame: boolean;
  sprite: SpriteSlot | null;
}

export interface SpawnPixelFxOptions {
  x: number;
  y: number;
  scale?: number;
  alpha?: number;
  playbackRate?: number;
  autoStopAfter?: number;
  flip?: boolean;
  angle?: number;
  light?: number;
  seed?: number;
  palette?: string[];
  priority?: number;
}

export interface PixelFxRenderProfile {
  maxConcurrent?: number;
  targetFps?: number;
  maxRasterPerFrame?: number;
  lowPowerMode?: boolean;
  registry?: PixelFxRegistryMap;
}

const MAX_POOLED_SLOTS_TOTAL = 26;

export class PixelFxCanvasEngine {
  private registry: PixelFxRegistryMap;
  private active: ActivePixelFxInstance[] = [];
  private freeSlots = new Map<string, SpriteSlot[]>();
  private freeSlotCount = 0;
  private nextSeq = 1;
  private maxConcurrent: number;
  private targetFps: number;
  private maxRasterPerFrame: number;
  private lowPowerMode: boolean;
  private lastRasterCount = 0;

  constructor(options?: PixelFxRenderProfile) {
    this.registry = options?.registry ?? {};
    this.maxConcurrent = Math.max(3, options?.maxConcurrent ?? 12);
    this.targetFps = Math.max(12, Math.min(30, options?.targetFps ?? 24));
    this.maxRasterPerFrame = Math.max(1, Math.min(8, options?.maxRasterPerFrame ?? 4));
    this.lowPowerMode = Boolean(options?.lowPowerMode);
  }

  setRenderProfile(options: PixelFxRenderProfile): void {
    if (options.registry !== undefined) {
      this.registry = options.registry;
    }
    if (options.maxConcurrent !== undefined) {
      this.maxConcurrent = Math.max(3, options.maxConcurrent);
    }
    if (options.targetFps !== undefined) {
      this.targetFps = Math.max(12, Math.min(30, options.targetFps));
    }
    if (options.maxRasterPerFrame !== undefined) {
      this.maxRasterPerFrame = Math.max(1, Math.min(8, options.maxRasterPerFrame));
    }
    if (options.lowPowerMode !== undefined) {
      this.lowPowerMode = Boolean(options.lowPowerMode);
    }
  }

  private acquireSlot(fw: number, fh: number, fox: number, foy: number): SpriteSlot {
    const key = `${fw}x${fh}`;
    const bucket = this.freeSlots.get(key);
    if (bucket && bucket.length > 0) {
      const slot = bucket.pop()!;
      this.freeSlotCount = Math.max(0, this.freeSlotCount - 1);
      slot.frame.ox = -fox;
      slot.frame.oy = -foy;
      return slot;
    }

    const frame = createFrame(fw, fh, -fox, -foy);
    const rgba = new Uint8ClampedArray(fw * fh * 4);
    let canvas: HTMLCanvasElement | null = null;
    let ctx: CanvasRenderingContext2D | null = null;
    let imageData: ImageData | null = null;
    if (typeof document !== 'undefined') {
      canvas = document.createElement('canvas');
      canvas.width = fw;
      canvas.height = fh;
      ctx = canvas.getContext('2d');
      if (ctx) {
        imageData = ctx.createImageData(fw, fh);
      }
    }
    return { key, w: fw, h: fh, frame, rgba, imageData, canvas, ctx };
  }

  private releaseSlot(slot: SpriteSlot | null): void {
    if (!slot) return;
    if (this.freeSlotCount >= MAX_POOLED_SLOTS_TOTAL) {
      const oldestKey = this.freeSlots.keys().next().value;
      if (oldestKey) {
        const list = this.freeSlots.get(oldestKey);
        if (list && list.length > 0) {
          list.pop();
          this.freeSlotCount = Math.max(0, this.freeSlotCount - 1);
          if (list.length === 0) this.freeSlots.delete(oldestKey);
        } else {
          this.freeSlots.delete(oldestKey);
        }
      }
    }
    let bucket = this.freeSlots.get(slot.key);
    if (!bucket) {
      bucket = [];
      this.freeSlots.set(slot.key, bucket);
    }
    bucket.push(slot);
    this.freeSlotCount += 1;
  }

  spawn(effectId: string, opts: SpawnPixelFxOptions): boolean {
    const mod = this.registry[effectId];
    if (!mod) return false;

    const meta = mod.meta ?? {};
    const [rawW, rawH] = meta.size ?? [128, 128];
    const [rawOx, rawOy] = meta.origin ?? [Math.floor(rawW / 2), Math.floor(rawH / 2)];
    const fw = Math.max(8, Math.min(480, Math.round(rawW)));
    const fh = Math.max(8, Math.min(480, Math.round(rawH)));
    const fox = Math.round(rawOx);
    const foy = Math.round(rawOy);

    const priority = opts.priority ?? 1;
    if (this.active.length >= this.maxConcurrent) {
      let evictIdx = 0;
      for (let i = 1; i < this.active.length; i++) {
        if (this.active[i].priority < this.active[evictIdx].priority) {
          evictIdx = i;
        }
      }
      if (this.active[evictIdx].priority > priority) {
        return false;
      }
      const [evicted] = this.active.splice(evictIdx, 1);
      this.releaseSlot(evicted.sprite);
      evicted.sprite = null;
    }

    const seed =
      opts.seed ??
      ((this.nextSeq * 2654435761) ^ Math.floor(opts.x * 13 + opts.y * 7)) >>> 0;

    const fxOptions: Record<string, unknown> = {
      x: 0,
      y: 0,
      flip: Boolean(opts.flip),
      angle: opts.angle ?? 0,
      light: opts.light ?? 1.05,
      seed: (seed % 99991) + 1,
    };
    if (opts.palette && opts.palette.length > 0) {
      fxOptions.palette = opts.palette;
    }

    let fxInstance: ReturnType<typeof createFx>;
    try {
      fxInstance = createFx(mod, fxOptions);
    } catch {
      return false;
    }

    const playbackRate = Math.max(0.4, Math.min(3.5, opts.playbackRate ?? 1.35));
    const defaultLoopStop = meta.loop ? 1.45 : Infinity;
    const autoStopAfter = opts.autoStopAfter ?? defaultLoopStop;

    this.nextSeq += 1;
    this.active.push({
      id: `pfx-${this.nextSeq}`,
      effectId,
      fx: fxInstance,
      x: opts.x,
      y: opts.y,
      fw,
      fh,
      fox,
      foy,
      scale: Math.max(0.2, Math.min(4.5, opts.scale ?? 1)),
      alpha: Math.max(0.05, Math.min(1, opts.alpha ?? 1)),
      playbackRate,
      elapsed: 0,
      autoStopAfter,
      stopped: false,
      priority,
      lastRasterElapsed: -1,
      hasRenderedFrame: false,
      sprite: null,
    });
    return true;
  }

  update(dtSec: number): void {
    if (this.active.length === 0) return;
    const clampedDt = Math.max(0.001, Math.min(0.05, dtSec));
    const survivors: ActivePixelFxInstance[] = [];

    for (const item of this.active) {
      const stepDt = clampedDt * item.playbackRate;
      item.elapsed += stepDt;
      if (!item.stopped && item.elapsed >= item.autoStopAfter) {
        item.stopped = true;
        item.fx.stop();
      }
      try {
        item.fx.update(stepDt);
      } catch {
        this.releaseSlot(item.sprite);
        item.sprite = null;
        continue;
      }
      if (!item.fx.done() && item.elapsed < 12) {
        survivors.push(item);
      } else {
        this.releaseSlot(item.sprite);
        item.sprite = null;
      }
    }
    this.active = survivors;
  }

  private rasterizeInstance(item: ActivePixelFxInstance): boolean {
    if (!item.sprite) {
      item.sprite = this.acquireSlot(item.fw, item.fh, item.fox, item.foy);
    }
    const slot = item.sprite;
    clearFrame(slot.frame);
    try {
      item.fx.draw(slot.frame);
    } catch {
      return false;
    }
    if (!slot.canvas || !slot.ctx || !slot.imageData) {
      composite(slot.frame, slot.rgba, null, 1.05);
    } else {
      composite(slot.frame, slot.imageData.data, null, 1.05);
      slot.ctx.putImageData(slot.imageData, 0, 0);
    }
    item.lastRasterElapsed = item.elapsed;
    item.hasRenderedFrame = true;
    return true;
  }

  prepareFrames(): number {
    if (this.active.length === 0) {
      this.lastRasterCount = 0;
      return 0;
    }

    const crowded = this.lowPowerMode || this.active.length >= 6;
    const effectiveFps = crowded ? Math.min(this.targetFps, 18) : this.targetFps;
    const minInterval = 1 / effectiveFps;
    const maxRaster = crowded ? Math.max(2, this.maxRasterPerFrame - 1) : this.maxRasterPerFrame;

    let rasterCount = 0;

    for (const item of this.active) {
      if (rasterCount >= maxRaster) break;
      if (!item.hasRenderedFrame) {
        if (this.rasterizeInstance(item)) {
          rasterCount += 1;
        }
      }
    }

    if (rasterCount < maxRaster) {
      for (const item of this.active) {
        if (rasterCount >= maxRaster) break;
        if (item.hasRenderedFrame && item.elapsed - item.lastRasterElapsed >= minInterval) {
          if (this.rasterizeInstance(item)) {
            rasterCount += 1;
          }
        }
      }
    }

    this.lastRasterCount = rasterCount;
    return rasterCount;
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.active.length === 0) return;

    this.prepareFrames();

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    const baseAlpha = ctx.globalAlpha;

    for (const item of this.active) {
      const slot = item.sprite;
      if (!slot || !slot.canvas || !item.hasRenderedFrame) continue;
      if (item.alpha < 1) {
        ctx.globalAlpha = baseAlpha * item.alpha;
      } else {
        ctx.globalAlpha = baseAlpha;
      }
      ctx.drawImage(
        slot.canvas,
        item.x - item.fox * item.scale,
        item.y - item.foy * item.scale,
        item.fw * item.scale,
        item.fh * item.scale
      );
    }

    ctx.restore();
  }

  clear(): void {
    for (const item of this.active) {
      this.releaseSlot(item.sprite);
      item.sprite = null;
    }
    this.active = [];
    this.lastRasterCount = 0;
  }

  activeCount(): number {
    return this.active.length;
  }

  getLastRasterCount(): number {
    return this.lastRasterCount;
  }
}
