import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGeminiCandidateModels,
  collectGeminiApiKeys,
  DEFAULT_GEMINI_MODEL_CHAIN,
} from './geminiFallback.ts';

test('buildGeminiCandidateModels prioritizes custom primary and deduplicates fallback chain', () => {
  assert.deepEqual(buildGeminiCandidateModels(undefined), [...DEFAULT_GEMINI_MODEL_CHAIN]);
  assert.deepEqual(buildGeminiCandidateModels('  '), [...DEFAULT_GEMINI_MODEL_CHAIN]);
  assert.deepEqual(buildGeminiCandidateModels('gemini-3-flash-preview'), [
    'gemini-3-flash-preview',
    'gemini-3.5-flash-lite',
    'gemini-3.1-flash-lite',
  ]);
  assert.deepEqual(buildGeminiCandidateModels('gemini-custom'), [
    'gemini-custom',
    'gemini-3.5-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.1-flash-lite',
  ]);
});

test('collectGeminiApiKeys trims, filters empties, and deduplicates keys', () => {
  assert.deepEqual(collectGeminiApiKeys('', '   ', undefined, null), []);
  assert.deepEqual(collectGeminiApiKeys('  k1 ', 'k1', ' k2 '), ['k1', 'k2']);
});
