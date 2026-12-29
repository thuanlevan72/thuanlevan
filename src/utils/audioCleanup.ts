/**
 * Ensures scheduled WebAudio sources and their auxiliary Gain/Filter nodes
 * are disconnected from the audio graph immediately after playback finishes
 * so long play sessions do not leak audio nodes or degrade frame pacing.
 */
export function bindAutoDisconnect(
  source: AudioScheduledSourceNode,
  ...nodes: AudioNode[]
): void {
  const prevEnded = source.onended;
  source.onended = function onEndedCleanup(this: AudioScheduledSourceNode, ev: Event) {
    if (typeof prevEnded === 'function') {
      prevEnded.call(this, ev);
    }
    try {
      source.disconnect();
    } catch {
      // Already disconnected
    }
    for (const node of nodes) {
      try {
        node.disconnect();
      } catch {
        // Already disconnected
      }
    }
  };
}
