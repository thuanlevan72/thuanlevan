import assert from 'node:assert/strict';
import test from 'node:test';
import { filterSpotlightItems, normalizeSearchText, SPOTLIGHT_ITEMS } from './spotlightSearch.ts';

test('normalizeSearchText strips Vietnamese accents and đ cleanly', () => {
  assert.equal(normalizeSearchText('Tiến Lên Miền Nam'), 'tien len mien nam');
  assert.equal(normalizeSearchText('Đánh Bài Phỏm'), 'danh bai phom');
});

test('filterSpotlightItems matches accent-insensitive games, routes, and actions', () => {
  assert.equal(SPOTLIGHT_ITEMS.filter((i) => i.kind === 'game').length, 14);
  const phomHits = filterSpotlightItems('phom');
  assert.ok(phomHits.some((i) => i.id === 'gm-phom'));
  const cvHits = filterSpotlightItems('cv song ngu');
  assert.ok(cvHits.some((i) => i.id === 'rt-cv'));
  const emptyHits = filterSpotlightItems('khongtontaixyz123');
  assert.equal(emptyHits.length, 0);
});
