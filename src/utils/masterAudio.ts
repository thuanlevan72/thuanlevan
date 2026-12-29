const MASTER_AUDIO_KEY = 'thuan_master_muted_v1';
export const MASTER_AUDIO_EVENT = 'thuan:master-audio';

export function isMasterMuted(): boolean {
  if (typeof window === 'undefined' || !window.localStorage) return false;
  try {
    return window.localStorage.getItem(MASTER_AUDIO_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMasterMuted(muted: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.setItem(MASTER_AUDIO_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new CustomEvent(MASTER_AUDIO_EVENT, { detail: { muted } }));
}

export function toggleMasterMuted(): boolean {
  const next = !isMasterMuted();
  setMasterMuted(next);
  return next;
}

export function subscribeMasterAudio(listener: (muted: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (ev: Event) => {
    const detail = (ev as CustomEvent<{ muted?: boolean }>).detail;
    listener(typeof detail?.muted === 'boolean' ? detail.muted : isMasterMuted());
  };
  window.addEventListener(MASTER_AUDIO_EVENT, handler);
  return () => window.removeEventListener(MASTER_AUDIO_EVENT, handler);
}
