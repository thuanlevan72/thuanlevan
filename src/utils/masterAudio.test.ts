import assert from 'node:assert/strict';
import test from 'node:test';
import { isMasterMuted, MASTER_AUDIO_EVENT } from './masterAudio.ts';

test('masterAudio helpers handle SSR/non-browser environments safely', () => {
  assert.equal(isMasterMuted(), false);
  assert.equal(MASTER_AUDIO_EVENT, 'thuan:master-audio');
});
