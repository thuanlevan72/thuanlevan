import { effects } from '../vendor/pixelfx/fx/index.js';
import { categories as PIXEL_FX_CATEGORIES_RAW } from '../vendor/pixelfx/fx/categories.js';
import {
  PixelFxCanvasEngine as CorePixelFxCanvasEngine,
  type ActivePixelFxInstance,
  type PixelFxRegistryMap,
  type PixelFxRenderProfile,
  type SpawnPixelFxOptions,
} from './pixelFxCore.ts';

export type {
  ActivePixelFxInstance,
  PixelFxRegistryMap,
  PixelFxRenderProfile,
  SpawnPixelFxOptions,
};

const REGISTRY = effects as unknown as PixelFxRegistryMap;

export const PIXEL_FX_IDS: readonly string[] = Object.keys(REGISTRY);
export const PIXEL_FX_COUNT: number = PIXEL_FX_IDS.length;
export const PIXEL_FX_CATEGORIES = PIXEL_FX_CATEGORIES_RAW as ReadonlyArray<{
  id: string;
  name: string;
  blurb: string;
}>;

export {
  PIXEL_FX_PACK_LABELS,
  pickTdTowerFx,
  pickTdOverheatFx,
  pickTdMilestoneFx,
  pickBoardPixelFx,
  type PixelFxPackPreset,
  type BoardFxEventKind,
} from './pixelFxPresets.ts';

export function getPixelFxByCategory(categoryId: string): string[] {
  const prefix = `${categoryId}/`;
  return PIXEL_FX_IDS.filter((id) => id.startsWith(prefix));
}

export function isValidPixelFxId(id: string): boolean {
  return Boolean(id && Object.prototype.hasOwnProperty.call(REGISTRY, id));
}

export function getPixelFxMeta(id: string) {
  return REGISTRY[id]?.meta;
}

export class PixelFxCanvasEngine extends CorePixelFxCanvasEngine {
  constructor(options?: PixelFxRenderProfile) {
    super({ ...options, registry: options?.registry ?? REGISTRY });
  }
}
