// Lucian UX/UI Prompt #474 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#474
import {
  ChevronDown,
  ChevronUp,
  Disc3,
  Music2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiquidPointer } from '../hooks/useLiquidPointer.ts';
import {
  buildProfilePlaylist,
  createStarterDrafts,
  getDraftStyleLabel,
  resolveMelodyPlaybackMode,
  type SketchpadDraft,
} from '../utils/lyricGrooveEngine.ts';
import {
  isMasterMuted,
  setMasterMuted,
  subscribeMasterAudio,
} from '../utils/masterAudio.ts';
import { type ThemeMode } from '../utils/portfolioLogic.ts';

type LyricGrooveAudioMod = typeof import('../utils/lyricGrooveAudio.ts');

interface ProfileLofiPlayerProps {
  theme: ThemeMode;
  onOpenStudio: () => void;
}

const SESSION_PAUSED_KEY = 'thuanle-profile-lofi-paused';

export function ProfileLofiPlayer({ theme, onOpenStudio }: ProfileLofiPlayerProps) {
  const liquidPointer = useLiquidPointer();
  const [playlist, setPlaylist] = useState<SketchpadDraft[]>(() =>
    buildProfilePlaylist(createStarterDrafts())
  );
  const [trackIndex, setTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  // Start collapsed into a sleek floating glass bar so hero text & portrait captions are never covered
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [volume, setVolume] = useState(0.42);
  const [activeChord, setActiveChord] = useState<string | null>(null);
  const [awaitingGesture, setAwaitingGesture] = useState(true);

  const spectrumCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const userPausedRef = useRef<boolean>(false);
  const isPlayingRef = useRef<boolean>(false);
  const playlistRef = useRef<SketchpadDraft[]>(playlist);
  const audioModRef = useRef<LyricGrooveAudioMod | null>(null);
  const audioLoadPromiseRef = useRef<Promise<LyricGrooveAudioMod> | null>(null);
  const syncedDbRef = useRef<boolean>(false);

  playlistRef.current = playlist;
  isPlayingRef.current = isPlaying;

  useEffect(() => {
    try {
      userPausedRef.current = sessionStorage.getItem(SESSION_PAUSED_KEY) === '1';
      if (userPausedRef.current) setAwaitingGesture(false);
    } catch {
      userPausedRef.current = false;
    }
  }, []);

  const ensureAudioEngine = useCallback(async (): Promise<LyricGrooveAudioMod> => {
    if (audioModRef.current) return audioModRef.current;
    if (!audioLoadPromiseRef.current) {
      audioLoadPromiseRef.current = import('../utils/lyricGrooveAudio.ts').then((mod) => {
        audioModRef.current = mod;
        return mod;
      });
    }
    const mod = await audioLoadPromiseRef.current;

    if (!syncedDbRef.current) {
      syncedDbRef.current = true;
      void import('../utils/lyricGrooveDb.ts')
        .then((db) => db.loadAllSketchpadDrafts())
        .then((loaded) => {
          if (!Array.isArray(loaded) || loaded.length === 0) return;
          const nextPlaylist = buildProfilePlaylist(loaded);
          setPlaylist(nextPlaylist);
          setTrackIndex((prevIdx) => {
            if (!isPlayingRef.current) return 0;
            const current = playlistRef.current[prevIdx % Math.max(1, playlistRef.current.length)];
            if (!current) return 0;
            const matchIdx = nextPlaylist.findIndex((item) => item.id === current.id);
            return matchIdx >= 0 ? matchIdx : 0;
          });
        })
        .catch(() => {
          // Non-critical if IndexedDB unavailable
        });
    }

    return mod;
  }, []);

  const safeIdx = playlist.length > 0 ? trackIndex % playlist.length : 0;
  const currentTrack = playlist[safeIdx];

  const startTrack = useCallback(
    async (track: SketchpadDraft, targetVol: number) => {
      setIsPlaying(true);
      setAwaitingGesture(false);
      const audio = await ensureAudioEngine();
      await audio.startGrooveLoop({
        sections: track.sections,
        melodyNotes: track.melodyNotes,
        bpm: track.bpm,
        backingInstrument: track.backingInstrument,
        backingPattern:
          track.backingPattern ??
          (track.backingInstrument === 'piano-ballad' ? 'auto-song' : 'rich-block'),
        chordArpStyles: track.chordArpStyles,
        songMood: track.mood,
        sustainPedal: track.sustainPedal ?? true,
        metronomeEnabled: false,
        drumPattern: track.drumPattern,
        melodyInstrument: track.melodyInstrument,
        melodyMuted: track.melodyMuted ?? false,
        melodyPlaybackMode: resolveMelodyPlaybackMode(track),
        mutedMelodySectionIds: track.mutedMelodySectionIds ?? [],
        repeatLoop: true,
        volumeGain: targetVol,
        onChordTrigger: (ev) => {
          setActiveChord(ev ? ev.symbol : null);
        },
      });
    },
    [ensureAudioEngine]
  );

  // Stop audio cleanly when leaving Profile tab
  useEffect(() => {
    return () => {
      if (audioModRef.current) {
        audioModRef.current.stopGrooveLoop();
        audioModRef.current.setMasterVolume(0.88);
      }
    };
  }, []);

  // Mini spectrum visualizer (runs rAF only while playing & expanded)
  useEffect(() => {
    const canvas = spectrumCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const renderBars = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const w = canvas.clientWidth || 72;
      const h = canvas.clientHeight || 22;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const frame = isPlaying && audioModRef.current ? audioModRef.current.getLiveAudioFrame() : null;
      const count = 12;
      const gap = 2;
      const bw = Math.max(2, (w - gap * (count - 1)) / count);
      for (let i = 0; i < count; i++) {
        let level = 0.14;
        if (frame && frame.spectrum.length > 0) {
          const bin = Math.min(
            frame.spectrum.length - 1,
            Math.floor((i / count) * (frame.spectrum.length * 0.45))
          );
          level = Math.max(0.14, frame.spectrum[bin] / 255);
        }
        const bh = Math.max(3, level * (h - 2));
        ctx.fillStyle = isPlaying
          ? theme === 'dark'
            ? '#5CE2AE'
            : '#169C68'
          : theme === 'dark'
          ? 'rgba(242, 245, 237, 0.25)'
          : 'rgba(18, 26, 21, 0.2)';
        ctx.beginPath();
        ctx.roundRect(i * (bw + gap), h - bh, bw, bh, 1.5);
        ctx.fill();
      }
      ctx.restore();
      if (isPlaying) {
        rafId = requestAnimationFrame(renderBars);
      }
    };

    renderBars();
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, theme, isCollapsed]);

  const selectAndPlayIndex = async (targetIdx: number) => {
    if (playlist.length === 0) return;
    const normalizedIdx = ((targetIdx % playlist.length) + playlist.length) % playlist.length;
    setTrackIndex(normalizedIdx);
    userPausedRef.current = false;
    try {
      sessionStorage.removeItem(SESSION_PAUSED_KEY);
    } catch {
      // Ignore
    }
    const nextTrack = playlist[normalizedIdx];
    if (nextTrack) {
      await startTrack(nextTrack, volume);
    }
  };

  useEffect(() => {
    return subscribeMasterAudio((muted) => {
      if (muted && isPlayingRef.current) {
        audioModRef.current?.stopGrooveLoop();
        setIsPlaying(false);
        setActiveChord(null);
      }
    });
  }, []);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      audioModRef.current?.stopGrooveLoop();
      setIsPlaying(false);
      setActiveChord(null);
      userPausedRef.current = true;
      try {
        sessionStorage.setItem(SESSION_PAUSED_KEY, '1');
      } catch {
        // Ignore
      }
      return;
    }
    if (isMasterMuted()) {
      setMasterMuted(false);
    }

    userPausedRef.current = false;
    try {
      sessionStorage.removeItem(SESSION_PAUSED_KEY);
    } catch {
      // Ignore
    }
    if (currentTrack) {
      await startTrack(currentTrack, volume);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    audioModRef.current?.setMasterVolume(nextVol);
  };

  if (!currentTrack) return null;

  const styleLabel = getDraftStyleLabel(currentTrack);

  return (
    <aside
      data-testid="profile-lofi-player"
      data-playing={isPlaying ? 'true' : 'false'}
      aria-label="Trình phát nhạc trên Hồ sơ"
      {...liquidPointer}
      className={`ux-liquid-glass-strong ux-liquid-interactive ux-liquid-3d fixed bottom-[calc(4.85rem+env(safe-area-inset-bottom,0px))] md:bottom-4 right-3 sm:right-4 z-40 max-w-[calc(100vw-1.5rem)] transition-[width,opacity] duration-300 ease-out rounded-2xl overflow-hidden ${
        isCollapsed ? 'w-[220px] sm:w-[252px]' : 'w-[300px] sm:w-[332px]'
      }`}
    >
      {/* Subtle Ambient Aura */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full blur-2xl transition-opacity duration-500 ${
          isPlaying ? 'opacity-70 bg-[#169C68]/30' : 'opacity-25 bg-[#0EA5A4]/20'
        }`}
      />

      {/* Compact Header Bar */}
      <div className="relative px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="relative w-7 h-7 rounded-lg bg-[var(--ux-accent-soft)] text-[var(--ux-accent)] flex items-center justify-center shrink-0">
            <Disc3
              className={`w-4 h-4 ${isPlaying ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <div
                data-testid="profile-track-meta"
                className="text-[10px] font-mono tabular-nums uppercase tracking-wider text-[var(--ux-accent)] font-semibold truncate min-w-0"
              >
                {styleLabel} · {currentTrack.bpm} BPM
              </div>
              <div className="inline-flex items-end gap-[2px] h-2.5 shrink-0" aria-hidden="true">
                <span className="ux-eq-bar w-[2.5px] h-full rounded-full bg-[var(--ux-mint)]" />
                <span className="ux-eq-bar w-[2.5px] h-full rounded-full bg-[var(--ux-accent)]" />
                <span className="ux-eq-bar w-[2.5px] h-full rounded-full bg-[var(--ux-accent-2)]" />
              </div>
            </div>
            <div
              data-testid="profile-track-title"
              className="text-xs font-semibold text-[var(--ux-ink)] truncate"
            >
              {currentTrack.title}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            data-testid="lofi-toggle-btn"
            onClick={() => void handleTogglePlay()}
            aria-label={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
            className={`ux-btn-tactile w-9 h-9 sm:w-7 sm:h-7 rounded-lg flex items-center justify-center shadow-xs transition-all cursor-pointer ${
              isPlaying
                ? 'bg-[var(--ux-mint)] text-[#070C09]'
                : 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] hover:opacity-90'
            }`}
          >
            {isPlaying ? (
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsCollapsed((v) => !v)}
            aria-label={isCollapsed ? 'Mở rộng trình phát nhạc' : 'Thu gọn trình phát nhạc'}
            className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] hover:bg-[var(--ux-surface-2)]/70 transition-colors cursor-pointer"
          >
            {isCollapsed ? (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Player Body */}
      {!isCollapsed && (
        <div className="relative px-3.5 pb-3 pt-2.5 space-y-2.5 border-t border-[var(--ux-line)]">
          <div className="flex items-center justify-between gap-2">
            <canvas
              ref={spectrumCanvasRef}
              aria-hidden="true"
              className="w-20 h-6 rounded-md bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)] px-1 py-0.5"
            />
            <div className="flex-1 min-w-0 text-right">
              {isPlaying ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-[var(--ux-mint)]">
                  <span>Hợp âm:</span>
                  <span>{activeChord ?? '…'}</span>
                </span>
              ) : (
                <span className="text-[11px] text-[var(--ux-ink-2)]">
                  {awaitingGesture ? 'Bấm Phát để bật nhạc nền' : 'Đang tạm dừng'}
                </span>
              )}
            </div>
          </div>

          {/* Playlist Track Selector */}
          <div>
            <label htmlFor="profile-track-select" className="sr-only">
              Chọn bài nhạc phát trên hồ sơ
            </label>
            <select
              id="profile-track-select"
              data-testid="profile-track-select"
              value={currentTrack.id}
              onChange={(e) => {
                const nextIdx = playlist.findIndex((item) => item.id === e.target.value);
                if (nextIdx >= 0) {
                  void selectAndPlayIndex(nextIdx);
                }
              }}
              className="w-full px-2.5 py-1.5 rounded-lg bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line)] text-[11px] font-medium text-[var(--ux-ink)] focus:outline-none focus:shadow-[0_0_0_1px_var(--ux-accent)] cursor-pointer truncate"
            >
              {playlist.map((track, idx) => (
                <option key={track.id} value={track.id}>
                  {idx + 1}. {track.title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2 pt-0.5">
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => handleVolumeChange(volume > 0 ? 0 : 0.42)}
                aria-label={volume > 0 ? 'Tắt tiếng' : 'Bật âm lượng'}
                className="text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
              >
                {volume === 0 ? (
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
              </button>
              <input
                type="range"
                aria-label="Âm lượng nhạc nền"
                min={0}
                max={0.85}
                step={0.02}
                value={volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                className="w-20 accent-[var(--ux-accent)] cursor-pointer"
              />
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                data-testid="lofi-prev-btn"
                onClick={() => void selectAndPlayIndex(safeIdx - 1)}
                title="Bài trước"
                aria-label="Bài trước"
                className="p-1.5 rounded-lg bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line)] text-[var(--ux-ink)] hover:shadow-[0_0_0_1px_var(--ux-accent)] cursor-pointer"
              >
                <SkipBack className="w-3 h-3" aria-hidden="true" />
              </button>
              <button
                type="button"
                data-testid="lofi-next-btn"
                onClick={() => void selectAndPlayIndex(safeIdx + 1)}
                title="Đổi bài tiếp theo"
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line)] text-[11px] font-medium text-[var(--ux-ink)] hover:shadow-[0_0_0_1px_var(--ux-accent)] cursor-pointer"
              >
                <SkipForward className="w-3 h-3" aria-hidden="true" />
                <span>Bài sau</span>
              </button>
              <button
                type="button"
                onClick={onOpenStudio}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--ux-accent-soft)] text-[11px] font-semibold text-[var(--ux-accent)] hover:opacity-90 cursor-pointer"
              >
                <Music2 className="w-3 h-3" aria-hidden="true" />
                <span>Studio</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
