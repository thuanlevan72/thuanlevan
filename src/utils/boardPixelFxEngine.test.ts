import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOARD_PIXEL_FX_COUNT,
  BOARD_PIXEL_FX_REGISTRY,
  BoardPixelFxCanvasEngine,
} from './boardPixelFxEngine.ts';
import {
  pickBoardPixelFx,
  type BoardFxEventKind,
  type PixelFxPackPreset,
} from './pixelFxPresets.ts';

test('boardPixelFxEngine contains every effect referenced by pickBoardPixelFx across all presets', () => {
  assert.ok(BOARD_PIXEL_FX_COUNT > 0 && BOARD_PIXEL_FX_COUNT < 160, `Expected compact board bundle, got ${BOARD_PIXEL_FX_COUNT}`);

  const kinds: BoardFxEventKind[] = [
    'move',
    'castle',
    'capture_light',
    'capture_medium',
    'capture_heavy',
    'check',
    'promotion',
    'victory',
    'draw',
  ];
  const presets: PixelFxPackPreset[] = ['all', 'elemental', 'combat', 'arcane_holy', 'scifi_void'];

  const engine = new BoardPixelFxCanvasEngine({ maxConcurrent: 6 });
  for (const kind of kinds) {
    for (const preset of presets) {
      for (let seed = 0; seed < 10; seed++) {
        const id = pickBoardPixelFx(kind, seed, preset);
        assert.ok(
          Object.prototype.hasOwnProperty.call(BOARD_PIXEL_FX_REGISTRY, id),
          `Missing board PixelFX id: ${id} (${kind}/${preset}/${seed})`
        );
      }
    }
  }

  assert.equal(engine.spawn(pickBoardPixelFx('check', 0, 'all'), { x: 100, y: 100 }), true);
  engine.update(0.05);
  assert.ok(engine.prepareFrames() >= 1);
  engine.clear();
  assert.equal(engine.activeCount(), 0);
});
