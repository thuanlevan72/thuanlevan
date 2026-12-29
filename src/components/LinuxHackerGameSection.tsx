import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  Activity,
  ArrowRight,
  Award,
  BookOpen,
  Box,
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Cpu,
  Eraser,
  EyeOff,
  FileEdit,
  FolderOpen,
  HardDrive,
  Lightbulb,
  Network,
  Pause,
  Play,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Snowflake,
  Terminal,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import {
  computeDomainProgressSummary,
  computeMissionRank,
  computeServerTelemetrySnapshot,
  computeTraceRatePerSec,
  createInitialMissionState,
  executeHackerCommand,
  getAutocompleteSuggestion,
  getMissionObjectives,
  getSmartNextHint,
  HackerMode,
  KNOWLEDGE_DOMAINS,
  KnowledgeDomainId,
  LINUX_MISSIONS,
  MissionRuntimeState,
  renderAsciiPatchDiagram,
  saveNanoFile,
  tickMissionTrace,
  toggleAsciiBridgeNode,
  UBUNTU_CODEX,
  useHackerPowerup,
} from '../utils/linuxHackerEngine.ts';
import { LinuxNanoEditor } from './LinuxNanoEditor.tsx';
import { ThemeMode } from '../utils/portfolioLogic.ts';

type ScreenState = 'title' | 'playing' | 'paused' | 'mission_clear' | 'gameover';
type SideTab = 'mission' | 'codex';

interface LinuxHackerGameSectionProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const SAVE_BEST_KEY = 'thuanle-linux-hacker-best-v1';
const SAVE_STAGE_KEY = 'thuanle-linux-hacker-stage-v2';
const SAVE_CODEX_KEY = 'thuanle-linux-codex-v1';

function loadNumber(key: string, fallback: number): number {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    const val = raw ? Number(raw) : fallback;
    return Number.isFinite(val) ? val : fallback;
  } catch {
    return fallback;
  }
}

function saveNumber(key: string, val: number) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, String(val));
  } catch {
    // Ignore storage errors
  }
}

function loadCodex(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVE_CODEX_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function saveCodex(items: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVE_CODEX_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

function formatElapsed(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function playTerminalFx(
  kind: 'key' | 'tick' | 'hit' | 'kill' | 'link' | 'error' | 'clear_mission' | 'gameover' | 'alarm',
  enabled: boolean,
  audioCtxRef: { current: AudioContext | null }
) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    const now = ctx.currentTime;

    const tone = (
      startFreq: number,
      endFreq: number,
      duration: number,
      gainVal: number,
      wave: OscillatorType = 'square',
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      const jitter = 0.96 + Math.random() * 0.08;
      osc.frequency.setValueAtTime(startFreq * jitter, now + delay);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * jitter), now + delay + duration);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(gainVal, now + delay + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + duration + 0.02);
    };

    if (kind === 'key') {
      tone(920, 480, 0.02, 0.032, 'triangle');
    } else if (kind === 'tick') {
      tone(640, 420, 0.04, 0.065, 'triangle');
    } else if (kind === 'hit') {
      tone(540, 880, 0.07, 0.085, 'square');
    } else if (kind === 'kill') {
      tone(420, 95, 0.16, 0.15, 'sawtooth');
      tone(880, 1200, 0.08, 0.1, 'square', 0.07);
    } else if (kind === 'link') {
      tone(587.33, 880, 0.1, 0.12, 'triangle', 0);
      tone(880, 1174.66, 0.12, 0.11, 'triangle', 0.08);
    } else if (kind === 'error') {
      tone(190, 125, 0.14, 0.12, 'sawtooth');
    } else if (kind === 'alarm') {
      tone(760, 760, 0.06, 0.055, 'square');
    } else if (kind === 'clear_mission') {
      tone(523.25, 523.25, 0.09, 0.12, 'triangle', 0);
      tone(659.25, 659.25, 0.09, 0.12, 'triangle', 0.09);
      tone(783.99, 783.99, 0.1, 0.13, 'triangle', 0.18);
      tone(1046.5, 1046.5, 0.24, 0.16, 'triangle', 0.28);
    } else if (kind === 'gameover') {
      tone(320, 72, 0.42, 0.18, 'sawtooth');
    }
  } catch {
    // Ignore blocked audio context
  }
}

// ---------------------------------------------------------------------------
// Memoized Terminal Log Feed & Animated Server Topology Deck (Zero Keystroke Lag)
// ---------------------------------------------------------------------------

interface TerminalLogFeedProps {
  logs: MissionRuntimeState['logs'];
  logViewportRef: { current: HTMLDivElement | null };
  onFocusInput: () => void;
}

const TerminalLogFeed = memo(function TerminalLogFeed({
  logs,
  logViewportRef,
  onFocusInput,
}: TerminalLogFeedProps) {
  const visibleLogs = logs.length > 90 ? logs.slice(-90) : logs;
  return (
    <div
      ref={logViewportRef}
      onClick={onFocusInput}
      className="relative h-[300px] sm:h-[345px] mobile-ls:h-[155px] overflow-y-auto p-3 sm:p-4 mobile-ls:p-2 font-mono text-xs sm:text-[13px] leading-relaxed space-y-1.5 cursor-text"
    >
      {visibleLogs.map((line) => {
        const rowTone =
          line.kind === 'cmd'
            ? 'text-white font-semibold bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-1 rounded-md'
            : line.kind === 'success'
              ? 'text-emerald-300 bg-emerald-950/25 px-2.5 py-0.5 rounded-md'
              : line.kind === 'error'
                ? 'text-rose-300 bg-rose-950/30 border border-rose-500/30 px-2.5 py-1 rounded-md'
                : line.kind === 'warn'
                  ? 'text-amber-300 bg-amber-950/20 px-2.5 py-0.5 rounded-md'
                  : line.kind === 'ascii'
                    ? 'text-cyan-300 font-semibold'
                    : line.kind === 'hint'
                      ? 'text-sky-300 bg-sky-950/25 border border-sky-500/25 px-2.5 py-1 rounded-md'
                      : line.kind === 'noise'
                        ? 'text-emerald-300/95 bg-emerald-950/35 border border-emerald-800/60 rounded-lg px-2.5 py-2'
                        : 'text-emerald-200/90 px-1';

        const prefixGlyph =
          line.kind === 'cmd'
            ? '›'
            : line.kind === 'success'
              ? '✓'
              : line.kind === 'error'
                ? '✕'
                : line.kind === 'warn'
                  ? '!'
                  : line.kind === 'hint'
                    ? 'i'
                    : null;

        return (
          <pre
            key={line.id}
            className={`whitespace-pre-wrap break-words font-mono flex items-start gap-2 ${rowTone}`}
          >
            {prefixGlyph && (
              <span aria-hidden="true" className="opacity-75 select-none shrink-0 font-bold">
                {prefixGlyph}
              </span>
            )}
            <span className="min-w-0 flex-1">{line.text}</span>
          </pre>
        );
      })}
    </div>
  );
});

interface ServerTopologyDeckProps {
  telemetry: ReturnType<typeof computeServerTelemetrySnapshot>;
  onSelectNodeCmd: (cmd: string) => void;
}

const ServerTopologyDeck = memo(function ServerTopologyDeck({
  telemetry,
  onSelectNodeCmd,
}: ServerTopologyDeckProps) {
  return (
    <div className="px-3 sm:px-4 mobile-ls:px-2 pt-3 mobile-ls:pt-1.5 space-y-2">
      <div className="rounded-xl border border-emerald-900/80 bg-[#040B08] p-2.5 sm:p-3 mobile-ls:p-1.5 space-y-2 mobile-ls:space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
          <div className="flex items-center gap-2">
            <span
              className={`px-2 py-0.5 rounded border font-bold tracking-wider ${
                telemetry.overallHealth === 'CRITICAL'
                  ? 'border-rose-500/70 bg-rose-950/50 text-rose-300'
                  : telemetry.overallHealth === 'DEGRADED'
                    ? 'border-amber-500/70 bg-amber-950/50 text-amber-300'
                    : 'border-emerald-500/70 bg-emerald-950/50 text-emerald-300'
              }`}
            >
              NODE STATUS: {telemetry.overallHealth}
            </span>
            <span className="text-emerald-400/85 hidden sm:inline mobile-ls:hidden">
              Nhấp từng lớp hạ tầng để kiểm tra trạng thái qua CLI
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums">
            <span className={telemetry.cpuPct >= 75 ? 'text-rose-300 font-bold' : 'text-emerald-300'}>
              CPU {telemetry.cpuPct}%
            </span>
            <span className={telemetry.ramPct >= 80 ? 'text-amber-300 font-bold' : 'text-sky-300'}>
              RAM {telemetry.ramPct}%
            </span>
            <span className={telemetry.diskPct >= 85 ? 'text-rose-400 font-bold' : 'text-violet-300'}>
              DISK {telemetry.diskPct}%
            </span>
            <span className={telemetry.securityScore >= 80 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
              SEC {telemetry.securityScore}/100
            </span>
          </div>
        </div>

        {/* Compact Optical Interconnect Signal Bus */}
        <svg
          viewBox="0 0 500 16"
          className="w-full h-3.5 block mobile-ls:hidden"
          aria-hidden="true"
        >
          <path id="linuxBusTrack" d="M 48 8 L 452 8" fill="none" stroke="#113325" strokeWidth="1.5" strokeDasharray="4 4" />
          {telemetry.nodes.map((node, idx) => {
            const cx = 48 + idx * 101;
            const col =
              node.status === 'critical'
                ? '#F43F5E'
                : node.status === 'degraded'
                  ? '#F59E0B'
                  : '#34D399';
            return (
              <g key={node.id}>
                {idx < telemetry.nodes.length - 1 && (
                  <line
                    x1={cx + 8}
                    y1={8}
                    x2={cx + 93}
                    y2={8}
                    stroke={col}
                    strokeOpacity={0.45}
                    strokeWidth={1.6}
                  />
                )}
                <circle cx={cx} cy={8} r={4} fill="#040B08" stroke={col} strokeWidth={1.5} />
                <circle cx={cx} cy={8} r={1.8} fill={col} />
              </g>
            );
          })}
          <circle cx="98" cy="8" r="2.2" fill="#22D3EE" opacity="0.85" />
          <circle cx="199" cy="8" r="2.2" fill="#22D3EE" opacity="0.85" />
          <circle cx="300" cy="8" r="2.2" fill="#22D3EE" opacity="0.85" />
          <circle cx="401" cy="8" r="2.2" fill="#22D3EE" opacity="0.85" />
        </svg>

        <div className="grid grid-cols-2 sm:grid-cols-5 mobile-ls:grid-cols-5 gap-1.5 font-mono">
          {telemetry.nodes.map((node) => {
            const tone =
              node.status === 'critical'
                ? 'border-rose-500/70 bg-rose-950/35 hover:border-rose-400 text-rose-100'
                : node.status === 'degraded'
                  ? 'border-amber-500/65 bg-amber-950/30 hover:border-amber-400 text-amber-100'
                  : 'border-emerald-600/50 bg-[#071610] hover:border-emerald-400 text-emerald-100';
            const dot =
              node.status === 'critical'
                ? 'bg-rose-400'
                : node.status === 'degraded'
                  ? 'bg-amber-400'
                  : 'bg-emerald-400';

            return (
              <button
                key={node.id}
                type="button"
                tabIndex={-1}
                onClick={() => onSelectNodeCmd(node.inspectCmd)}
                title={`Kiểm tra bằng lệnh "${node.inspectCmd}"`}
                className={`rounded-lg border px-2.5 py-2 mobile-ls:px-1.5 mobile-ls:py-1 text-left transition-colors cursor-pointer ${tone}`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold">
                  <span className="truncate">{node.label}</span>
                  <span className={`w-2 h-2 rounded-sm shrink-0 ${dot}`} aria-hidden="true" />
                </div>
                <div className="text-[10px] opacity-85 truncate mt-0.5 mobile-ls:hidden">{node.sublabel}</div>
                <div className="flex items-center justify-between gap-1 mt-1 pt-1 border-t border-white/10 text-[10px]">
                  <span className="text-cyan-300 font-semibold">{node.metricText}</span>
                  <span className="opacity-70 mobile-ls:hidden">{node.inspectCmd}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
});

export function LinuxHackerGameSection({ theme: _theme }: LinuxHackerGameSectionProps) {
  const [screenState, setScreenState] = useState<ScreenState>(() => {
    if (typeof window !== 'undefined') {
      const autostart = new URLSearchParams(window.location.search).get('autostart');
      if (autostart === '1') return 'playing';
    }
    return 'title';
  });

  const [hackerMode, setHackerMode] = useState<HackerMode>('speed');
  const [showMentorHintCmd, setShowMentorHintCmd] = useState<boolean>(false);
  const [selectedStartMission, setSelectedStartMission] = useState<number>(0);
  const [activeDomainFilter, setActiveDomainFilter] = useState<KnowledgeDomainId | 0>(0);
  const [highestReachedMission, setHighestReachedMission] = useState<number>(() =>
    Math.min(LINUX_MISSIONS.length - 1, Math.max(0, loadNumber(SAVE_STAGE_KEY, 0)))
  );
  const [bestScore, setBestScore] = useState<number>(() => loadNumber(SAVE_BEST_KEY, 0));
  const [codexUnlocked, setCodexUnlocked] = useState<string[]>(() => loadCodex());
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [sideTab, setSideTab] = useState<SideTab>('mission');
  const [codexDomainFilter, setCodexDomainFilter] = useState<KnowledgeDomainId | 0>(0);
  const [revealedHintOnMission, setRevealedHintOnMission] = useState<boolean>(false);

  const [runtime, setRuntime] = useState<MissionRuntimeState>(() => createInitialMissionState(0));
  const [nanoState, setNanoState] = useState<{ path: string; draft: string; dirty: boolean } | null>(null);
  const [commandInput, setCommandInput] = useState<string>('');
  const [cmdHistory, setCmdHistory] = useState<string[]>([]);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [endResultKind, setEndResultKind] = useState<'victory' | 'traced'>('traced');
  const [runSnapshot, setRunSnapshot] = useState<{
    score: number;
    best: number;
    missionNum: number;
    learnedCount: number;
    traceAtEnd: number;
  }>({ score: 0, best: 0, missionNum: 1, learnedCount: 0, traceAtEnd: 0 });

  const audioCtxRef = useRef<AudioContext | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const logViewportRef = useRef<HTMLDivElement | null>(null);
  const lastAlarmBucketRef = useRef<number>(0);

  // Live trace refs decouple 10Hz timer ticks from React full-tree reconciliation
  const runtimeRef = useRef<MissionRuntimeState>(runtime);
  const traceBarRef = useRef<HTMLDivElement | null>(null);
  const tracePctRef = useRef<HTMLSpanElement | null>(null);
  const traceLabelRef = useRef<HTMLSpanElement | null>(null);
  const lastReactCommitMsRef = useRef<number>(0);
  const lastCommittedIntTraceRef = useRef<number>(Math.floor(runtime.tracePercent));
  const [cmdPulse, setCmdPulse] = useState<'idle' | 'ok' | 'err'>('idle');
  const cmdPulseTimerRef = useRef<number | null>(null);

  const triggerCmdPulse = useCallback((kind: 'ok' | 'err') => {
    if (cmdPulseTimerRef.current !== null) {
      window.clearTimeout(cmdPulseTimerRef.current);
    }
    setCmdPulse(kind);
    cmdPulseTimerRef.current = window.setTimeout(() => {
      setCmdPulse('idle');
      cmdPulseTimerRef.current = null;
    }, 320);
  }, []);

  useEffect(() => {
    return () => {
      if (cmdPulseTimerRef.current !== null) {
        window.clearTimeout(cmdPulseTimerRef.current);
      }
    };
  }, []);

  const currentMission = LINUX_MISSIONS[runtime.missionIndex];
  const currentDomain = useMemo(
    () => KNOWLEDGE_DOMAINS.find((d) => d.id === currentMission.domainId) ?? KNOWLEDGE_DOMAINS[0],
    [currentMission.domainId]
  );
  const objectives = useMemo(() => getMissionObjectives(runtime), [runtime]);
  const traceRate = useMemo(() => computeTraceRatePerSec(runtime, hackerMode), [runtime, hackerMode]);
  const smartNextHint = useMemo(() => getSmartNextHint(runtime), [runtime]);
  const telemetry = useMemo(() => computeServerTelemetrySnapshot(runtime), [runtime]);
  const domainProgress = useMemo(() => computeDomainProgressSummary(codexUnlocked), [codexUnlocked]);
  const completedStepsCount = useMemo(
    () => objectives.steps.filter((s) => s.done).length,
    [objectives.steps]
  );
  const objectivePct = objectives.steps.length > 0
    ? Math.round((completedStepsCount / objectives.steps.length) * 100)
    : 0;
  const autocompleteHint = useMemo(() => {
    const raw = getAutocompleteSuggestion(commandInput, runtime);
    if (!raw) return null;
    if (
      hackerMode === 'speed' &&
      !revealedHintOnMission &&
      currentMission.requireTokenVerify &&
      raw.toUpperCase().includes(currentMission.targetToken)
    ) {
      return null;
    }
    return raw;
  }, [commandInput, currentMission.requireTokenVerify, currentMission.targetToken, hackerMode, revealedHintOnMission, runtime]);

  const ghostSuffix = useMemo(() => {
    if (!autocompleteHint || !commandInput) return '';
    if (autocompleteHint.toLowerCase().startsWith(commandInput.toLowerCase())) {
      return autocompleteHint.slice(commandInput.length);
    }
    return '';
  }, [autocompleteHint, commandInput]);

  // Merge codex permanently
  useEffect(() => {
    if (runtime.learnedCommands.length === 0) return;
    setCodexUnlocked((prev) => {
      const merged = Array.from(new Set([...prev, ...runtime.learnedCommands]));
      if (merged.length !== prev.length) {
        saveCodex(merged);
        return merged;
      }
      return prev;
    });
  }, [runtime.learnedCommands]);

  // Sync game state machine to body dataset
  useEffect(() => {
    const mapped = screenState === 'mission_clear' ? 'playing' : screenState;
    document.body.dataset.state = mapped;
    return () => {
      if (document.body.dataset.state) {
        delete document.body.dataset.state;
      }
    };
  }, [screenState]);

  // Auto-scroll terminal log
  useEffect(() => {
    const el = logViewportRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [runtime.logs]);

  // Focus terminal input when entering playing
  useEffect(() => {
    if (screenState === 'playing') {
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [screenState, runtime.missionIndex]);

  const triggerGameOver = useCallback(
    (kind: 'victory' | 'traced', finalState: MissionRuntimeState) => {
      const nextBest = Math.max(bestScore, finalState.score);
      if (nextBest > bestScore) {
        setBestScore(nextBest);
        saveNumber(SAVE_BEST_KEY, nextBest);
      }
      setRunSnapshot({
        score: finalState.score,
        best: nextBest,
        missionNum: finalState.missionIndex + 1,
        learnedCount: finalState.learnedCommands.length,
        traceAtEnd: Math.round(finalState.tracePercent),
      });
      setEndResultKind(kind);
      setScreenState('gameover');
      playTerminalFx(kind === 'victory' ? 'clear_mission' : 'gameover', soundEnabled, audioCtxRef);
    },
    [bestScore, soundEnabled]
  );

  // Real-time Trace / Study timer loop (10Hz DOM-direct bar + ~1Hz React sync to prevent lag)
  useEffect(() => {
    if (screenState !== 'playing') return;
    let lastTime = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = Math.min(0.2, Math.max(0.01, (now - lastTime) / 1000));
      lastTime = now;

      const prev = runtimeRef.current;
      const next = tickMissionTrace(prev, dt, hackerMode);
      runtimeRef.current = next;

      if (hackerMode === 'practice') {
        const obj = getMissionObjectives(next);
        const pct = obj.steps.length > 0
          ? Math.round((obj.steps.filter((s) => s.done).length / obj.steps.length) * 100)
          : 0;
        if (traceBarRef.current) {
          traceBarRef.current.style.transform = `scaleX(${Math.max(0.04, pct / 100).toFixed(4)})`;
        }
        if (tracePctRef.current) {
          tracePctRef.current.textContent = `Đã học ${formatElapsed(next.missionElapsedSec)}`;
        }
        if (traceLabelRef.current) {
          traceLabelRef.current.textContent = 'HỌC TẬP THỰC HÀNH · KHÔNG GIỚI HẠN GIỜ';
        }
        const nextSec = Math.floor(next.missionElapsedSec);
        if (nextSec !== Math.floor(prev.missionElapsedSec) && now - lastReactCommitMsRef.current >= 950) {
          lastReactCommitMsRef.current = now;
          setRuntime(next);
        }
        return;
      }

      // Update SLA progress bar & % directly on the DOM via GPU transform (0 React renders)
      const pct = Math.min(100, Math.max(0, next.tracePercent));
      const rate = computeTraceRatePerSec(next, hackerMode);
      const estRemainSec = rate > 0 ? Math.max(0, Math.round((100 - pct) / rate)) : 999;
      if (traceBarRef.current) {
        traceBarRef.current.style.transform = `scaleX(${(pct / 100).toFixed(4)})`;
      }
      if (tracePctRef.current) {
        tracePctRef.current.textContent = `${Math.round(pct)}% · ~${formatElapsed(estRemainSec)}`;
      }
      if (traceLabelRef.current) {
        traceLabelRef.current.textContent =
          next.traceFreezeTimer > 0
            ? `TẠM DỪNG ĐỒNG HỒ (${next.traceFreezeTimer.toFixed(1)}s)`
            : next.tracePercent >= 75
              ? `SẮP HẾT GIỜ (+${rate.toFixed(2)}%/s)`
              : `THỜI GIAN SỰ CỐ (+${rate.toFixed(2)}%/s)`;
      }

      if (next.tracePercent >= 80) {
        const bucket = Math.floor(now / 1200);
        if (bucket !== lastAlarmBucketRef.current) {
          lastAlarmBucketRef.current = bucket;
          playTerminalFx('alarm', soundEnabled, audioCtxRef);
        }
      }

      const crossedThreshold =
        (prev.tracePercent < 45 && next.tracePercent >= 45) ||
        (prev.tracePercent < 75 && next.tracePercent >= 75) ||
        (prev.traceFreezeTimer > 0 && next.traceFreezeTimer === 0);
      const nextInt = Math.floor(next.tracePercent);
      const shouldCommitReact =
        next.tracePercent >= 100 ||
        crossedThreshold ||
        (nextInt !== lastCommittedIntTraceRef.current && now - lastReactCommitMsRef.current >= 900);

      if (shouldCommitReact) {
        lastCommittedIntTraceRef.current = nextInt;
        lastReactCommitMsRef.current = now;
        setRuntime(next);
      }

      if (next.tracePercent >= 100) {
        window.setTimeout(() => triggerGameOver('traced', next), 0);
      }
    }, 100);

    return () => window.clearInterval(timer);
  }, [hackerMode, screenState, soundEnabled, triggerGameOver]);

  const startMission = useCallback(
    (missionIdx: number, carryScore = 0, carryLearned: string[] = [], carryEp = 35) => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      const nextRuntime = createInitialMissionState(missionIdx, carryScore, carryLearned, carryEp);
      runtimeRef.current = nextRuntime;
      lastCommittedIntTraceRef.current = 0;
      lastReactCommitMsRef.current = performance.now();
      setRuntime(nextRuntime);
      setNanoState(null);
      setCommandInput('');
      setHistoryCursor(-1);
      setRevealedHintOnMission(false);
      setSideTab('mission');
      lastAlarmBucketRef.current = 0;
      setScreenState('playing');
      if (typeof window !== 'undefined') {
        window.requestAnimationFrame(() => {
          playTerminalFx('link', soundEnabled, audioCtxRef);
        });
      }
    },
    [soundEnabled]
  );

  const handleStartFromTitle = useCallback(() => {
    startMission(selectedStartMission, 0, codexUnlocked, 35);
  }, [codexUnlocked, selectedStartMission, startMission]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (screenState === 'title') {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleStartFromTitle();
        }
        return;
      }

      if (e.key === 'Escape') {
        e.preventDefault();
        if (nanoState) {
          setNanoState(null);
          window.requestAnimationFrame(() => inputRef.current?.focus());
          return;
        }
        setScreenState((prev) => (prev === 'playing' ? 'paused' : prev === 'paused' ? 'playing' : prev));
        return;
      }

      const isTyping =
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement;
      if (isTyping) return;

      const lower = e.key.toLowerCase();
      if (lower === 'p' && (screenState === 'playing' || screenState === 'paused')) {
        e.preventDefault();
        setScreenState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
      } else if (lower === 'm') {
        e.preventDefault();
        setSoundEnabled((s) => !s);
      } else if (lower === 'r' && screenState !== 'gameover') {
        e.preventDefault();
        startMission(runtime.missionIndex, 0, codexUnlocked, 35);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [codexUnlocked, handleStartFromTitle, nanoState, runtime.missionIndex, screenState, startMission]);

  const handleOutcome = useCallback(
    (outcome: ReturnType<typeof executeHackerCommand>) => {
      runtimeRef.current = outcome.nextState;
      lastCommittedIntTraceRef.current = Math.floor(outcome.nextState.tracePercent);
      lastReactCommitMsRef.current = performance.now();
      setRuntime(outcome.nextState);
      playTerminalFx(outcome.fx, soundEnabled, audioCtxRef);
      triggerCmdPulse(outcome.fx === 'error' ? 'err' : 'ok');

      if (outcome.openNanoPath) {
        const targetFile = outcome.nextState.files.find((f) => !f.deleted && f.path === outcome.openNanoPath);
        setNanoState({
          path: outcome.openNanoPath,
          draft: targetFile?.content ?? '',
          dirty: false,
        });
      }

      if (outcome.nextState.score > bestScore) {
        setBestScore(outcome.nextState.score);
        saveNumber(SAVE_BEST_KEY, outcome.nextState.score);
      }

      if (outcome.nextState.tracePercent >= 100) {
        setNanoState(null);
        triggerGameOver('traced', outcome.nextState);
        return;
      }

      if (outcome.missionCleared) {
        setNanoState(null);
        const nextStage = Math.min(LINUX_MISSIONS.length - 1, outcome.nextState.missionIndex + 1);
        if (nextStage > highestReachedMission) {
          setHighestReachedMission(nextStage);
          saveNumber(SAVE_STAGE_KEY, nextStage);
        }

        if (outcome.nextState.missionIndex >= LINUX_MISSIONS.length - 1) {
          triggerGameOver('victory', outcome.nextState);
        } else {
          setScreenState('mission_clear');
        }
      }
    },
    [bestScore, highestReachedMission, soundEnabled, triggerCmdPulse, triggerGameOver]
  );

  const handleSaveNano = useCallback(() => {
    if (!nanoState || screenState !== 'playing') return;
    const outcome = saveNanoFile(runtimeRef.current, nanoState.path, nanoState.draft);
    setNanoState((prev) => (prev ? { ...prev, dirty: false } : null));
    handleOutcome(outcome);
  }, [handleOutcome, nanoState, screenState]);

  const handleCloseNano = useCallback(() => {
    setNanoState(null);
    window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, []);

  const runCommandString = useCallback(
    (rawCmd: string) => {
      if (screenState !== 'playing') return;
      const trimmed = rawCmd.trim();
      if (!trimmed) return;
      setCmdHistory((prev) => (prev[0] === trimmed ? prev : [trimmed, ...prev].slice(0, 30)));
      setHistoryCursor(-1);
      setCommandInput('');
      if (trimmed.toLowerCase() === 'hint') {
        setRevealedHintOnMission(true);
      }
      const outcome = executeHackerCommand(runtimeRef.current, trimmed, hackerMode);
      handleOutcome(outcome);
    },
    [hackerMode, handleOutcome, screenState]
  );

  const triggerPowerup = useCallback(
    (kind: 'freeze' | 'cloak' | 'hint') => {
      if (screenState !== 'playing') return;
      if (kind === 'hint') setRevealedHintOnMission(true);
      const outcome = useHackerPowerup(runtimeRef.current, kind, hackerMode);
      handleOutcome(outcome);
      inputRef.current?.focus();
    },
    [hackerMode, handleOutcome, screenState]
  );

  const handleSelectTopologyNodeCmd = useCallback(
    (cmd: string) => {
      if (hackerMode === 'practice') {
        runCommandString(cmd);
      } else {
        setCommandInput(cmd);
      }
      inputRef.current?.focus();
    },
    [hackerMode, runCommandString]
  );

  const handleFocusTerminalInput = useCallback(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmitForm = (e: FormEvent) => {
    e.preventDefault();
    runCommandString(commandInput);
  };

  const handleInputKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      runCommandString('clear');
      return;
    }

    if (e.ctrlKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      const live = runtimeRef.current;
      const canceledText = `ubuntu@prod-node:${live.cwd}$ ${commandInput}^C`;
      setCommandInput('');
      setHistoryCursor(-1);
      const updated = {
        ...live,
        logs: [...live.logs, { id: `ctrlc-${Date.now()}`, kind: 'warn' as const, text: canceledText }].slice(-150),
      };
      runtimeRef.current = updated;
      setRuntime(updated);
      playTerminalFx('tick', soundEnabled, audioCtxRef);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (autocompleteHint) {
        setCommandInput(autocompleteHint);
        playTerminalFx('hit', soundEnabled, audioCtxRef);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (cmdHistory.length > 0) {
        const nextIdx = Math.min(cmdHistory.length - 1, historyCursor + 1);
        setHistoryCursor(nextIdx);
        setCommandInput(cmdHistory[nextIdx]);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyCursor <= 0) {
        setHistoryCursor(-1);
        setCommandInput('');
      } else {
        const nextIdx = historyCursor - 1;
        setHistoryCursor(nextIdx);
        setCommandInput(cmdHistory[nextIdx]);
      }
      return;
    }

    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      playTerminalFx('key', soundEnabled, audioCtxRef);
    }
  };

  const handleToggleAsciiBridge = (port: number) => {
    if (screenState !== 'playing') return;
    const outcome = toggleAsciiBridgeNode(runtimeRef.current, port);
    handleOutcome(outcome);
    inputRef.current?.focus();
  };

  const traceTone =
    runtime.traceFreezeTimer > 0
      ? 'text-cyan-300 border-cyan-500/60'
      : runtime.tracePercent >= 75
        ? 'text-rose-400 border-rose-500/80'
        : runtime.tracePercent >= 45
          ? 'text-amber-300 border-amber-500/60'
          : 'text-emerald-300 border-emerald-500/50';

  const traceBarColor =
    runtime.traceFreezeTimer > 0
      ? 'bg-cyan-400'
      : runtime.tracePercent >= 75
        ? 'bg-rose-500'
        : runtime.tracePercent >= 45
          ? 'bg-amber-400'
          : 'bg-emerald-400';

  const asciiDiagram = useMemo(
    () => renderAsciiPatchDiagram(runtime.bridges, runtime.ports),
    [runtime.bridges, runtime.ports]
  );

  const missionRank = useMemo(
    () => computeMissionRank(runtime.tracePercent, runtime.mistakesCount),
    [runtime.tracePercent, runtime.mistakesCount]
  );

  const filteredMissions = useMemo(
    () =>
      activeDomainFilter === 0
        ? LINUX_MISSIONS
        : LINUX_MISSIONS.filter((m) => m.domainId === activeDomainFilter),
    [activeDomainFilter]
  );

  const selectedMissionDef = LINUX_MISSIONS[selectedStartMission] ?? LINUX_MISSIONS[0];
  const selectedMissionDomain =
    KNOWLEDGE_DOMAINS.find((d) => d.id === selectedMissionDef.domainId) ?? KNOWLEDGE_DOMAINS[0];
  const shouldHighlightHint = hackerMode === 'practice' || revealedHintOnMission;

  // ==================== TITLE SCREEN ====================
  if (screenState === 'title') {
    return (
      <section
        aria-label="Màn hình khởi đầu Hacker Dòng Lệnh Linux Ubuntu"
        className="relative rounded-2xl border border-emerald-500/40 bg-[#040907] text-emerald-300 overflow-hidden shadow-[0_24px_60px_-20px_rgba(0,0,0,0.75)]"
      >
        {/* Subtle CRT scanline overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-15"
          style={{
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(16,185,129,0.14) 0px, rgba(16,185,129,0.14) 1px, transparent 1px, transparent 3px)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 sm:p-5 lg:p-6 items-start">
          {/* Left Setup & 8-Domain Mission Selector */}
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-emerald-900/70 pb-2.5">
              <div className="flex flex-wrap items-center gap-2.5 text-xs font-mono text-emerald-400">
                <span className="inline-flex items-center gap-1.5 text-emerald-200 font-bold">
                  <Server className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
                  UBUNTU 24.04 LTS · SRE WORKSTATION
                </span>
                <span aria-hidden="true">·</span>
                <span>{LINUX_MISSIONS.length} BÀI HỌC · 8 CHỦ ĐỀ</span>
              </div>
              <div className="text-xs font-mono text-cyan-300 tabular-nums">
                LÀM CHỦ {domainProgress.totalUnlocked}/{domainProgress.totalCodex} NHÓM LỆNH ({domainProgress.pct}%)
              </div>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight max-w-2xl">
                Ubuntu CLI Thực Tế · Học &amp; Thực Hành Công Việc
              </h2>
              <p className="text-xs sm:text-sm text-emerald-100/80 max-w-2xl leading-relaxed">
                Luyện từng bước <strong className="text-cyan-300">{LINUX_MISSIONS.length} bài thực hành Ubuntu sát môi trường đi làm</strong>: tự tạo thư mục &amp; sửa file bằng <code className="text-amber-300">nano</code>, cài gói <code className="text-amber-300">apt</code>, phân quyền <code className="text-amber-300">chown</code>, khóa SSH/SCP tới Docker, Nginx &amp; Kubernetes.
              </p>
            </div>

            {/* 8-Domain SRE Skill Matrix */}
            <div className="rounded-xl border border-emerald-900/80 bg-[#07110D] p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-emerald-300 font-bold uppercase tracking-wider">
                  Lộ Trình 8 Kỹ Năng Ubuntu &amp; DevOps
                </span>
                <span className="text-emerald-400/80">Nhấp để lọc theo chủ đề</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono">
                {domainProgress.domains.map((dom) => {
                  const isActive = activeDomainFilter === dom.domainId;
                  return (
                    <button
                      key={dom.domainId}
                      type="button"
                      onClick={() => {
                        const nextFilter = isActive ? 0 : dom.domainId;
                        setActiveDomainFilter(nextFilter);
                        if (nextFilter !== 0) {
                          const firstInDom = LINUX_MISSIONS.find((m) => m.domainId === nextFilter);
                          if (firstInDom) {
                            const idx = firstInDom.id - 1;
                            if (hackerMode === 'practice' || idx <= highestReachedMission) {
                              setSelectedStartMission(idx);
                            }
                          }
                        }
                      }}
                      className={`rounded-lg border p-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/20 border-emerald-300 text-white'
                          : 'bg-[#040B08] border-emerald-950/90 text-emerald-200 hover:border-emerald-500/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[10px] font-bold">
                        <span className="truncate" style={{ color: dom.color }}>
                          {dom.shortName}
                        </span>
                        <span className="text-emerald-400/90 tabular-nums shrink-0">
                          {dom.unlockedCount}/{dom.totalCount}
                        </span>
                      </div>
                      <div className="mt-1.5 h-1 rounded-sm bg-black/70 overflow-hidden">
                        <div
                          className="h-full transition-all"
                          style={{ width: `${dom.pct}%`, backgroundColor: dom.color }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Mode Selector */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setHackerMode('practice')}
                className={`p-3 rounded-xl border font-mono text-left transition-colors cursor-pointer ${
                  hackerMode === 'practice'
                    ? 'bg-cyan-500/20 border-cyan-400 text-white'
                    : 'bg-[#08130E] text-emerald-200 border-emerald-900 hover:border-cyan-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className={hackerMode === 'practice' ? 'text-cyan-300' : ''}>
                    Học &amp; Thực Tập (Khuyên dùng)
                  </span>
                  <span className="text-[10px] text-cyan-300 shrink-0">Không hết giờ</span>
                </div>
                <p className="text-[11px] text-emerald-200/80 mt-1 leading-snug">
                  Mở sẵn {LINUX_MISSIONS.length}/{LINUX_MISSIONS.length} bài, thoải mái suy nghĩ &amp; đọc giải nghĩa từng cờ lệnh trước khi gõ.
                </p>
              </button>
              <button
                type="button"
                onClick={() => setHackerMode('speed')}
                className={`p-3 rounded-xl border font-mono text-left transition-colors cursor-pointer ${
                  hackerMode === 'speed'
                    ? 'bg-emerald-500/20 border-emerald-400 text-white'
                    : 'bg-[#08130E] text-emerald-200 border-emerald-900 hover:border-emerald-500'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className={hackerMode === 'speed' ? 'text-emerald-300' : ''}>
                    Thực Chiến Sự Cố
                  </span>
                  <span className="text-[10px] text-amber-300 shrink-0">4–6 phút / bài</span>
                </div>
                <p className="text-[11px] text-emerald-200/80 mt-1 leading-snug">
                  Tự đọc log tìm mã, gõ nhầm không bị trừ giờ, có thêm nút gia hạn thời gian.
                </p>
              </button>
            </div>

            {/* Mission Picker */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <span className="uppercase tracking-wider text-emerald-400 font-bold">
                  Chọn Bài Học ({activeDomainFilter === 0 ? `Tất cả ${LINUX_MISSIONS.length} bài` : `Chủ đề #${activeDomainFilter}`})
                </span>
                {activeDomainFilter !== 0 && (
                  <button
                    type="button"
                    onClick={() => setActiveDomainFilter(0)}
                    className="text-cyan-300 hover:underline cursor-pointer"
                  >
                    Hiện tất cả {LINUX_MISSIONS.length} bài
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {filteredMissions.map((m) => {
                  const idx = m.id - 1;
                  const locked = hackerMode === 'speed' && idx > highestReachedMission;
                  const active = selectedStartMission === idx;
                  const dom = KNOWLEDGE_DOMAINS.find((d) => d.id === m.domainId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      disabled={locked}
                      onClick={() => setSelectedStartMission(idx)}
                      className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs text-left transition-colors ${
                        locked
                          ? 'opacity-40 cursor-not-allowed bg-[#050C09] border-emerald-950 text-emerald-700'
                          : active
                            ? 'bg-emerald-500/20 border-emerald-400 text-white cursor-pointer'
                            : 'bg-[#08120E] border-emerald-900/80 text-emerald-200/90 hover:border-emerald-500 cursor-pointer'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 font-bold text-[11px]">
                        <span>Bài {m.id}</span>
                        <span
                          className="text-[9px] truncate"
                          style={{ color: dom?.color ?? '#38BDF8' }}
                        >
                          {dom?.shortName.replace(/^\d+\.\s*/, '')}
                        </span>
                      </div>
                      <div className="text-[11px] opacity-90 truncate mt-0.5">
                        {m.title.replace(/^Bài \d+\s*·\s*/, '').replace(/^Sự Cố \d+\s*·\s*/, '').replace(/^Màn \d+\s*·\s*/, '')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              <button
                type="button"
                data-start="true"
                onClick={handleStartFromTitle}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#03120B] font-mono font-bold text-sm sm:text-base transition-colors cursor-pointer shadow-[0_0_24px_rgba(52,211,153,0.3)]"
              >
                <Terminal className="w-4 h-4" aria-hidden="true" />
                <span>Bắt Đầu Bài {selectedMissionDef.id}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>

              {bestScore > 0 && (
                <div className="text-xs font-mono text-amber-300 tabular-nums">
                  Kỷ lục: {bestScore} điểm · Đã mở: {highestReachedMission + 1}/{LINUX_MISSIONS.length}
                </div>
              )}
            </div>

            <p className="text-[11px] font-mono text-emerald-400/85">
              Enter Bắt đầu · Tab Tự điền · ↑/↓ Lịch sử · Ctrl+L Dọn terminal · Ctrl+C Hủy dòng lệnh
            </p>
          </div>

          {/* Right Live Mission Preview & Production Architecture Schematic */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="rounded-xl border border-emerald-500/35 bg-[#030705] p-4 font-mono text-xs space-y-3">
              <div className="flex items-center justify-between border-b border-emerald-900/70 pb-2 text-emerald-400/90">
                <span className="inline-flex items-center gap-1.5">
                  <Network className="w-3.5 h-3.5 text-cyan-300" aria-hidden="true" />
                  <span>tty1 :: ubuntu-prod-cluster</span>
                </span>
                <span className="text-cyan-300 font-bold">{selectedMissionDef.codeName}</span>
              </div>

              <svg
                viewBox="0 0 340 128"
                className="w-full h-auto"
                role="img"
                aria-label="Sơ đồ cụm máy chủ Production Ubuntu 5 lớp"
              >
                <defs>
                  <path id="titleClusterBus" d="M 44 46 L 298 46" />
                </defs>
                <rect x="4" y="4" width="332" height="120" rx="8" fill="#050F0B" stroke="#14532D" strokeWidth="1.2" />
                {/* Connecting Bus + Optical Interconnect Nodes */}
                <use href="#titleClusterBus" fill="none" stroke="#1E3A2F" strokeWidth="2.2" strokeDasharray="4 3" />
                <circle cx="76" cy="46" r="2.5" fill="#34D399" />
                <circle cx="140" cy="46" r="2.5" fill="#38BDF8" />
                <circle cx="204" cy="46" r="2.5" fill="#34D399" />
                <circle cx="268" cy="46" r="2.5" fill="#38BDF8" />
                {/* 5 Cluster Layer Nodes */}
                {[
                  { x: 22, label: 'UFW', color: '#F43F5E', sub: 'Edge' },
                  { x: 86, label: 'PORT', color: '#38BDF8', sub: 'Net' },
                  { x: 150, label: 'KERN', color: '#4ADE80', sub: 'PIDs' },
                  { x: 214, label: 'SVC', color: '#F59E0B', sub: 'App/K8s' },
                  { x: 278, label: 'NVMe', color: '#A78BFA', sub: 'VFS' },
                ].map((n) => (
                  <g key={n.label}>
                    <rect x={n.x} y="24" width="44" height="44" rx="6" fill="#081812" stroke={n.color} strokeWidth="1.4" />
                    <rect x={n.x} y="24" width="44" height="3" rx="1.5" fill={n.color} />
                    <circle cx={n.x + 36} cy="34" r="2.5" fill={n.color} />
                    <text x={n.x + 22} y="47" textAnchor="middle" fill="#E2E8F0" fontSize="10" fontFamily='"JetBrains Mono", "Noto Sans", monospace' fontWeight="700">
                      {n.label}
                    </text>
                    <text x={n.x + 22} y="60" textAnchor="middle" fill={n.color} fontSize="8" fontFamily='"JetBrains Mono", "Noto Sans", monospace'>
                      {n.sub}
                    </text>
                  </g>
                ))}
                {/* Live prompt bar inside preview */}
                <rect x="18" y="82" width="304" height="30" rx="5" fill="#020504" stroke="#166534" strokeWidth="1" />
                <text x="28" y="100" fill="#4ADE80" fontSize="10.5" fontFamily='"JetBrains Mono", "Noto Sans", monospace' fontWeight="700">
                  ubuntu@prod-node:{selectedMissionDef.initialCwd}$
                </text>
                <text x="268" y="100" fill="#38BDF8" fontSize="9.5" fontFamily='"JetBrains Mono", "Noto Sans", monospace'>
                  {selectedMissionDef.requireTokenVerify ? 'VERIFY' : 'AUTO'}
                </text>
              </svg>

              <div className="rounded-lg border border-emerald-900/80 bg-[#06100C] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span style={{ color: selectedMissionDomain.color }}>
                    {selectedMissionDomain.title}
                  </span>
                  <span className="text-amber-300 tabular-nums">Bài {selectedMissionDef.id}/{LINUX_MISSIONS.length}</span>
                </div>
                <div className="text-sm text-white font-bold leading-snug">
                  {selectedMissionDef.title}
                </div>
                <div className="text-[11px] text-cyan-300">
                  Kỹ năng trọng tâm: {selectedMissionDef.ubuntuTopic}
                </div>
                <p className="text-xs text-emerald-100/85 leading-relaxed">
                  {selectedMissionDef.briefing}
                </p>
                {selectedMissionDef.workContext && (
                  <div className="rounded-md bg-[#030A07] border border-cyan-900/60 p-2.5 text-[11px] text-cyan-100/90 leading-relaxed">
                    <span className="font-bold text-cyan-300 block mb-0.5">Ứng dụng đi làm:</span>
                    {selectedMissionDef.workContext}
                  </div>
                )}
                {selectedMissionDef.beginnerSteps && selectedMissionDef.beginnerSteps.length > 0 && (
                  <div className="space-y-1 text-[11px] text-emerald-200/85">
                    <div className="font-bold text-emerald-300">3 bước tư duy:</div>
                    {selectedMissionDef.beginnerSteps.map((step, i) => (
                      <div key={step} className="leading-snug">
                        <span className="text-amber-300 font-bold">{i + 1}. </span>
                        {step.replace(/^\d+\.\s*/, '')}
                      </div>
                    ))}
                  </div>
                )}
                <div className="pt-1.5 border-t border-emerald-900/70 flex flex-wrap items-center justify-between gap-2 text-[10px] text-emerald-400">
                  <span>{selectedMissionDef.lessonTips.length} lệnh hướng dẫn chi tiết</span>
                  <span>
                    Thời gian:{' '}
                    {hackerMode === 'practice'
                      ? 'Không giới hạn'
                      : `~${Math.max(3, Math.round(100 / Math.max(0.2, selectedMissionDef.baseTracePerSec) / 60))}–6 phút`}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  // ==================== ACTIVE GAMEPLAY SHELL ====================
  return (
    <section
      aria-label="Cửa sổ Terminal Hacker Dòng Lệnh Linux Ubuntu"
      className={`relative rounded-2xl border ${
        runtime.tracePercent >= 75
          ? 'border-rose-500/80 shadow-[0_0_32px_rgba(244,63,94,0.22)]'
          : runtime.traceFreezeTimer > 0
            ? 'border-cyan-400/80 shadow-[0_0_28px_rgba(56,189,248,0.22)]'
            : 'border-emerald-500/40 shadow-[0_20px_50px_-20px_rgba(0,0,0,0.8)]'
      } bg-[#050A08] text-emerald-200 overflow-hidden transition-colors`}
    >
      {/* Top Game Shell HUD */}
      <div className="flex flex-wrap items-center justify-between gap-3 mobile-ls:gap-2 px-3 sm:px-5 mobile-ls:px-2.5 py-2.5 mobile-ls:py-1.5 bg-[#08120E] border-b border-emerald-900/80">
        {/* Left: Mission + Domain */}
        <div className="flex items-center gap-3 mobile-ls:gap-2 min-w-0">
          <div className="w-8 h-8 mobile-ls:w-7 mobile-ls:h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center shrink-0">
            <Terminal className="w-4 h-4 text-emerald-400" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider flex items-center gap-2">
              <span className="text-emerald-400">
                Bài {currentMission.id}/{LINUX_MISSIONS.length}
              </span>
              <span style={{ color: currentDomain.color }} className="font-bold">
                · {currentDomain.title}
              </span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-emerald-100 truncate">
              {currentMission.title}
            </div>
          </div>
        </div>

        {/* Center: Calm Study Meter or Generous Incident Timer (GPU-composited transform bar) */}
        <div className="flex-1 min-w-[200px] mobile-ls:min-w-[160px] max-w-md space-y-1">
          <div className="flex items-center justify-between font-mono text-xs gap-2">
            <span
              ref={traceLabelRef}
              className={`font-bold uppercase tracking-wider ${
                hackerMode === 'practice' ? 'text-cyan-300' : traceTone.split(' ')[0]
              }`}
            >
              {hackerMode === 'practice'
                ? 'HỌC TẬP THỰC HÀNH · KHÔNG GIỚI HẠN GIỜ'
                : runtime.traceFreezeTimer > 0
                  ? `TẠM DỪNG ĐỒNG HỒ (${runtime.traceFreezeTimer.toFixed(1)}s)`
                  : runtime.tracePercent >= 75
                    ? `SẮP HẾT GIỜ (+${traceRate.toFixed(2)}%/s)`
                    : `THỜI GIAN SỰ CỐ (+${traceRate.toFixed(2)}%/s)`}
            </span>
            <span
              ref={tracePctRef}
              className="font-bold text-xs sm:text-sm tabular-nums text-emerald-100 shrink-0"
            >
              {hackerMode === 'practice'
                ? `Đã học ${formatElapsed(runtime.missionElapsedSec)}`
                : `${Math.round(runtime.tracePercent)}% · ~${formatElapsed(
                    traceRate > 0 ? Math.max(0, Math.round((100 - runtime.tracePercent) / traceRate)) : 999
                  )}`}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label={hackerMode === 'practice' ? 'Tiến độ hoàn thành bài học' : 'Thanh thời gian sự cố'}
            aria-valuenow={hackerMode === 'practice' ? objectivePct : Math.round(runtime.tracePercent)}
            aria-valuemin={0}
            aria-valuemax={100}
            className={`h-2.5 w-full rounded-full bg-[#020504] border ${
              hackerMode === 'practice' ? 'border-cyan-500/50' : traceTone.split(' ')[1]
            } overflow-hidden`}
          >
            <div
              ref={traceBarRef}
              className={`h-full w-full origin-left will-change-transform ${
                hackerMode === 'practice' ? 'bg-cyan-400' : traceBarColor
              }`}
              style={{
                transform:
                  hackerMode === 'practice'
                    ? `scaleX(${Math.max(0.04, objectivePct / 100).toFixed(4)})`
                    : `scaleX(${Math.min(1, Math.max(0, runtime.tracePercent / 100)).toFixed(4)})`,
              }}
            />
          </div>
        </div>

        {/* Right: Mode Toggle, Score, Streak & Controls */}
        <div className="flex items-center gap-2 sm:gap-3 font-mono">
          <div className="hidden sm:flex items-center gap-3 text-xs pr-2 border-r border-emerald-900/80 tabular-nums">
            <div>
              <span className="text-emerald-500 block text-[10px]">ĐIỂM</span>
              <span className="font-bold text-emerald-100">{runtime.score}</span>
            </div>
            <div>
              <span className="text-emerald-500 block text-[10px]">CHUỖI ĐÚNG</span>
              <span className="font-bold text-amber-300">x{runtime.combo}</span>
            </div>
            {hackerMode === 'speed' && (
              <div>
                <span className="text-emerald-500 block text-[10px]">HỖ TRỢ</span>
                <span className="font-bold text-cyan-300">{runtime.exploitPoints} pts</span>
              </div>
            )}
          </div>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setHackerMode((prev) => {
                const nextMode = prev === 'practice' ? 'speed' : 'practice';
                if (nextMode === 'practice') {
                  const resetTrace = { ...runtimeRef.current, tracePercent: 0, traceFreezeTimer: 0 };
                  runtimeRef.current = resetTrace;
                  setRuntime(resetTrace);
                }
                return nextMode;
              });
              inputRef.current?.focus();
            }}
            title={
              hackerMode === 'practice'
                ? 'Đang ở Học Tập (không giới hạn giờ). Nhấp để thử Thực Chiến có bấm giờ.'
                : 'Đang ở Thực Chiến (có bấm giờ). Nhấp để chuyển sang Học Tập không giới hạn giờ.'
            }
            className={`min-h-[36px] px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              hackerMode === 'practice'
                ? 'border-cyan-500/70 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-500/20'
                : 'border-amber-500/70 bg-amber-950/40 text-amber-200 hover:bg-amber-500/20'
            }`}
          >
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">
              {hackerMode === 'practice' ? 'Học Tập ∞' : 'Thực Chiến'}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setSoundEnabled((s) => !s);
            }}
            aria-label={soundEnabled ? 'Tắt âm thanh [M]' : 'Bật âm thanh [M]'}
            title="Âm thanh [M]"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-emerald-800 bg-[#0A1812] hover:border-emerald-400 text-emerald-300 flex items-center justify-center cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-rose-400" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              setScreenState((prev) => (prev === 'playing' ? 'paused' : 'playing'));
            }}
            aria-label={screenState === 'paused' ? 'Tiếp tục [P]' : 'Tạm dừng [P]'}
            title="Tạm dừng [P]"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-emerald-800 bg-[#0A1812] hover:border-emerald-400 text-emerald-300 flex items-center justify-center cursor-pointer"
          >
            {screenState === 'paused' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              startMission(runtime.missionIndex, 0, codexUnlocked, 35);
            }}
            aria-label="Làm lại bài này [R]"
            title="Làm lại [R]"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-lg border border-emerald-800 bg-[#0A1812] hover:border-amber-400 text-emerald-300 flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live Interactive Production Server Topology & Animated Signal Bus */}
      <ServerTopologyDeck
        telemetry={telemetry}
        onSelectNodeCmd={handleSelectTopologyNodeCmd}
      />

      {/* Main 2-Column Workstation */}
      <div className="grid grid-cols-1 mobile-ls:grid-cols-[minmax(0,1fr)_265px] lg:grid-cols-12 gap-3 mobile-ls:gap-2 p-3 sm:p-4 mobile-ls:p-2">
        {/* LEFT: CRT Terminal + Power-ups + Guided Command Deck */}
        <div
          className={`mobile-ls:min-w-0 lg:col-span-8 flex flex-col rounded-xl border bg-[#030705] overflow-hidden transition-colors duration-200 ${
            cmdPulse === 'ok'
              ? 'border-emerald-400 shadow-[0_0_24px_-6px_rgba(52,211,153,0.45)]'
              : cmdPulse === 'err'
                ? 'border-rose-500 shadow-[0_0_24px_-6px_rgba(244,63,94,0.45)]'
                : 'border-emerald-800/70'
          }`}
        >
          {/* Terminal Window Chrome & Mitigation Powerup Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#07110C] border-b border-emerald-900/70 font-mono text-[11px]">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-emerald-300 font-bold truncate">
                tty1 :: ubuntu@prod-node:{runtime.cwd}
              </span>
              <span className="text-[10px] text-emerald-500 hidden sm:inline">
                ({currentMission.codeName})
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {hackerMode === 'speed' ? (
                <>
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={runtime.exploitPoints < 30}
                    onClick={() => triggerPowerup('freeze')}
                    title="Tạm dừng đồng hồ 6 giây (gõ 'freeze')"
                    className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded border transition-colors ${
                      runtime.exploitPoints >= 30
                        ? 'border-cyan-500/60 bg-cyan-950/50 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer'
                        : 'border-emerald-950 bg-black/30 text-emerald-800 cursor-not-allowed'
                    }`}
                  >
                    <Snowflake className="w-3 h-3" aria-hidden="true" />
                    <span>Dừng 6s (30pts)</span>
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    disabled={runtime.exploitPoints < 40}
                    onClick={() => triggerPowerup('cloak')}
                    title="Giảm -22% áp lực thời gian (gõ 'cloak')"
                    className={`min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded border transition-colors ${
                      runtime.exploitPoints >= 40
                        ? 'border-violet-500/60 bg-violet-950/50 text-violet-200 hover:bg-violet-500/20 cursor-pointer'
                        : 'border-emerald-950 bg-black/30 text-emerald-800 cursor-not-allowed'
                    }`}
                  >
                    <EyeOff className="w-3 h-3" aria-hidden="true" />
                    <span>Giảm -22% (40pts)</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  tabIndex={-1}
                  onClick={() => {
                    runCommandString('help');
                    inputRef.current?.focus();
                  }}
                  title="Xem bảng hướng dẫn đầy đủ các lệnh của bài học này"
                  className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-cyan-600/60 bg-cyan-950/40 text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                >
                  <BookOpen className="w-3 h-3" aria-hidden="true" />
                  <span>Bảng Lệnh (help)</span>
                </button>
              )}
              <button
                type="button"
                tabIndex={-1}
                onClick={() => triggerPowerup('hint')}
                title="Xem hướng xử lý tiếp theo (gõ 'hint' hoặc 'man')"
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/40 text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                <Lightbulb className="w-3 h-3" aria-hidden="true" />
                <span>Gợi ý {hackerMode === 'practice' ? '(Miễn phí)' : '(15pts)'}</span>
              </button>
              <button
                type="button"
                tabIndex={-1}
                onClick={() => {
                  runCommandString('clear');
                  inputRef.current?.focus();
                }}
                title="Dọn terminal (Ctrl+L)"
                className="min-h-[36px] inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-800 bg-[#0A1812] text-emerald-300 hover:border-emerald-400 cursor-pointer"
              >
                <Eraser className="w-3 h-3" aria-hidden="true" />
                <span className="hidden sm:inline">Dọn</span>
              </button>
            </div>
          </div>

          {/* Smart Live Step Mentor Bar */}
          <div className="px-3 py-2 bg-[#06130E] border-b border-emerald-900/60 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
            <div className="flex items-start sm:items-center gap-2 min-w-0 flex-1">
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold shrink-0">
                {hackerMode === 'practice' ? `BƯỚC ${Math.min(objectives.steps.length, completedStepsCount + 1)}/${objectives.steps.length}` : 'THỰC CHIẾN'}
              </span>
              <span className="text-sky-200 line-clamp-2 sm:truncate">
                {hackerMode === 'practice' ? (
                  showMentorHintCmd ? (
                    <>
                      Gợi ý cú pháp: <strong className="text-amber-300">{smartNextHint.command}</strong> — {smartNextHint.reason}
                    </>
                  ) : (
                    <>
                      Gợi ý: {smartNextHint.reason.replace(currentMission.targetToken, '<MÃ_TỪ_LOG>')} (tự gõ trước hoặc bấm &quot;Hiện lệnh&quot;)
                    </>
                  )
                ) : revealedHintOnMission ? (
                  <>
                    Hướng dẫn: {smartNextHint.reason.replace(currentMission.targetToken, '<MÃ_TỪ_LOG>')} (bắt đầu bằng{' '}
                    <strong className="text-amber-300">{smartNextHint.command.split(' ')[0]}</strong>)
                  </>
                ) : (
                  <>Tự kiểm tra log bằng CLI (ls -la, cat, grep, ps aux, df -h, ss, ufw, man &lt;lệnh&gt;).</>
                )}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[10px] text-emerald-400 tabular-nums mr-1">
                {completedStepsCount}/{objectives.steps.length} ({objectivePct}%)
              </span>
              {hackerMode === 'practice' && (
                <>
                  <button
                    type="button"
                    tabIndex={-1}
                    onClick={() => setShowMentorHintCmd((v) => !v)}
                    className="min-h-[34px] px-2.5 py-1 rounded border border-amber-500/60 bg-amber-950/40 hover:bg-amber-500/20 text-amber-200 font-bold cursor-pointer"
                  >
                    {showMentorHintCmd ? 'Ẩn lệnh' : 'Hiện lệnh'}
                  </button>
                  {showMentorHintCmd && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setCommandInput(smartNextHint.command);
                        inputRef.current?.focus();
                      }}
                      className="min-h-[34px] px-2.5 py-1 rounded border border-cyan-500/60 bg-cyan-950/50 hover:bg-cyan-500/20 text-cyan-200 font-bold cursor-pointer"
                    >
                      Điền vào terminal
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          {nanoState ? (
            <LinuxNanoEditor
              filePath={nanoState.path}
              draft={nanoState.draft}
              dirty={nanoState.dirty}
              hintText={currentMission.requireFileEdits?.label}
              onChange={(nextDraft) =>
                setNanoState((prev) => (prev ? { ...prev, draft: nextDraft, dirty: true } : null))
              }
              onSave={handleSaveNano}
              onClose={handleCloseNano}
            />
          ) : (
            <>
              {/* Memoized Terminal Log <pre> Feed */}
              <TerminalLogFeed
                logs={runtime.logs}
                logViewportRef={logViewportRef}
                onFocusInput={handleFocusTerminalInput}
              />

              {/* Quick Clickable Ubuntu Learning Command Deck */}
              <div className="px-3 py-2 bg-[#060F0B] border-t border-emerald-900/70 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-emerald-400/80">
                  <span>
                    {hackerMode === 'practice'
                      ? 'Lệnh thực hành gợi ý (nhấp để chạy hoặc tự gõ ở dưới):'
                      : 'Lệnh kiểm tra nhanh (nhấp để điền vào terminal):'}
                  </span>
                  {autocompleteHint && (
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setCommandInput(autocompleteHint);
                        inputRef.current?.focus();
                      }}
                      className="text-cyan-300 hover:underline cursor-pointer"
                    >
                      Tab → {autocompleteHint}
                    </button>
                  )}
                </div>
                <div className="flex flex-nowrap overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0 gap-1.5">
                  {(hackerMode === 'practice'
                    ? Array.from(new Set([...currentMission.quickCommands, 'whoami', 'free -h', 'pwd']))
                    : ['ls -la', 'ps aux', 'df -h', 'ss -tulpn', 'free -h', 'man', 'clear']
                  ).map((qCmd) => {
                    const isSuggested = hackerMode === 'practice' && smartNextHint.command === qCmd;
                    return (
                      <button
                        key={qCmd}
                        type="button"
                        tabIndex={-1}
                        onClick={() => {
                          if (hackerMode === 'practice') {
                            runCommandString(qCmd);
                          } else {
                            setCommandInput(qCmd);
                          }
                          inputRef.current?.focus();
                        }}
                        className={`min-h-[40px] shrink-0 px-3 py-1.5 rounded-md border font-mono text-xs transition-colors cursor-pointer ${
                          isSuggested
                            ? 'border-amber-400 bg-amber-400/20 text-amber-200 font-bold ring-1 ring-amber-400/50'
                            : 'border-emerald-800/80 bg-[#0A1912] hover:bg-emerald-500/20 hover:border-emerald-400 text-emerald-200'
                        }`}
                      >
                        {qCmd}
                      </button>
                    );
                  })}
                  {['-la', '| grep ', '--help', 'verify '].map((frag) => (
                    <button
                      key={frag}
                      type="button"
                      tabIndex={-1}
                      onClick={() => {
                        setCommandInput((prev) => `${prev.trimEnd()} ${frag}`.trimStart());
                        inputRef.current?.focus();
                      }}
                      className="sm:hidden min-h-[40px] shrink-0 px-2.5 py-1.5 rounded-md border border-cyan-800/70 bg-[#071516] font-mono text-xs text-cyan-200 cursor-pointer"
                    >
                      {frag.trim()}
                    </button>
                  ))}
                </div>
              </div>

              {/* Active Command Line Input with Ghost Tab Autocomplete */}
              <form
                onSubmit={handleSubmitForm}
                className="flex flex-wrap sm:flex-nowrap items-center gap-x-2 gap-y-1 px-3 py-2 bg-[#020504] border-t border-emerald-700/60"
              >
                <label
                  htmlFor="linux-hacker-cli-input"
                  className="w-full sm:w-auto font-mono text-[11px] sm:text-sm font-bold text-emerald-400 truncate sm:whitespace-nowrap shrink-0"
                >
                  ubuntu@prod-node:{runtime.cwd}$
                </label>
                <div className="relative flex-1 min-w-0 flex items-center">
                  {ghostSuffix && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex items-center font-mono text-base sm:text-sm whitespace-pre overflow-hidden"
                    >
                      <span className="invisible">{commandInput}</span>
                      <span className="text-emerald-600/80">{ghostSuffix}</span>
                    </div>
                  )}
                  <input
                    id="linux-hacker-cli-input"
                    ref={inputRef}
                    type="text"
                    value={commandInput}
                    onChange={(e) => setCommandInput(e.target.value)}
                    onKeyDown={handleInputKeyDown}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="Gõ lệnh Ubuntu (ls -la, nano app.conf, mkdir...)"
                    className="relative z-10 w-full bg-transparent text-emerald-100 placeholder:text-emerald-700 font-mono text-base sm:text-sm focus:outline-none min-h-[40px]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#03120B] font-mono font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Thực thi
                </button>
              </form>
            </>
          )}
        </div>

        {/* RIGHT: Switchable Tactical Objectives + ASCII/Processes + Ubuntu Codex */}
        <div className="mobile-ls:max-h-[calc(100dvh-95px)] mobile-ls:overflow-y-auto mobile-ls:pr-1 lg:col-span-4 flex flex-col gap-3 mobile-ls:gap-2">
          {/* Sub-tab Switcher */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border border-emerald-800/70 bg-[#060E0A] font-mono text-xs">
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setSideTab('mission')}
              className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                sideTab === 'mission'
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-100 font-bold'
                  : 'text-emerald-400/75 hover:text-emerald-200'
              }`}
            >
              <Activity className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mục Tiêu &amp; Mạch</span>
            </button>
            <button
              type="button"
              tabIndex={-1}
              onClick={() => setSideTab('codex')}
              className={`py-1.5 px-2 rounded-lg transition-colors cursor-pointer flex items-center justify-center gap-1.5 ${
                sideTab === 'codex'
                  ? 'bg-cyan-500/20 border border-cyan-400/60 text-cyan-100 font-bold'
                  : 'text-emerald-400/75 hover:text-cyan-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bộ Sưu Tập ({codexUnlocked.length}/{UBUNTU_CODEX.length})</span>
            </button>
          </div>

          {sideTab === 'mission' ? (
            <>
              {/* 0. Work Context & 3-Step Thinking Guide for Beginners */}
              {(currentMission.workContext || (currentMission.beginnerSteps && currentMission.beginnerSteps.length > 0)) && (
                <div className="rounded-xl border border-cyan-700/60 bg-[#051116] p-3 space-y-2 font-mono text-xs">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Bối Cảnh Đi Làm &amp; Hướng Tư Duy
                  </div>
                  {currentMission.workContext && (
                    <p className="text-[11px] text-cyan-100/90 leading-relaxed">
                      {currentMission.workContext}
                    </p>
                  )}
                  {currentMission.beginnerSteps && currentMission.beginnerSteps.length > 0 && (
                    <ol className="space-y-1 text-[11px] text-emerald-200/90 pt-1 border-t border-cyan-900/60">
                      {currentMission.beginnerSteps.map((step, idx) => (
                        <li key={step} className="leading-snug">
                          <span className="text-amber-300 font-bold">{idx + 1}. </span>
                          {step.replace(/^\d+\.\s*/, '')}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              )}

              {/* 1. Mission Checklist */}
              <div className="rounded-xl border border-emerald-800/70 bg-[#07110C] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-emerald-300">
                  <span>MỤC TIÊU BÀI HỌC</span>
                  <span className="text-amber-300 tabular-nums">
                    {objectives.steps.filter((s) => s.done).length}/{objectives.steps.length}
                  </span>
                </div>
                <ul className="space-y-1.5 font-mono text-xs">
                  {objectives.steps.map((step) => {
                    const safeLabel =
                      hackerMode === 'speed' && !shouldHighlightHint
                        ? step.label.replace(currentMission.targetToken, '<MÃ_TỪ_LOG>')
                        : step.label;
                    return (
                      <li
                        key={step.id}
                        className={`flex items-start gap-2 rounded-lg px-2 py-1.5 border ${
                          step.done
                            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-200 line-through opacity-80'
                            : 'bg-[#040B08] border-emerald-900/70 text-emerald-100'
                        }`}
                      >
                        <CheckCircle2
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            step.done ? 'text-emerald-400' : 'text-emerald-800'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{safeLabel}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* 1b. Live VFS & Active UFW Firewall Status */}
              <div className="rounded-xl border border-emerald-800/70 bg-[#07110C] p-3 space-y-1.5 font-mono text-[11px]">
                <div className="flex items-center justify-between text-emerald-300 font-bold text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <FolderOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    VFS · {runtime.cwd}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] text-cyan-300">
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                    UFW ({runtime.ufwRules.length})
                  </span>
                </div>
                <div className="text-emerald-200/80 space-y-1">
                  {runtime.files
                    .filter((f) => !f.deleted && f.dir === runtime.cwd && (!f.hidden || runtime.learnedCommands.includes('ls')))
                    .slice(0, 5)
                    .map((f) => (
                      <div key={f.path} className="flex items-center justify-between gap-2">
                        <span className="truncate text-emerald-100">{f.name}</span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] text-emerald-400/80">
                            {f.owner}:{f.group ?? f.owner}
                          </span>
                          <span className="text-[10px] text-emerald-500/80">{f.permissions}</span>
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() =>
                              setNanoState({
                                path: f.path,
                                draft: f.content,
                                dirty: false,
                              })
                            }
                            aria-label={`Sửa ${f.name} bằng nano`}
                            title={`Mở trình soạn thảo nano cho ${f.name}`}
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-cyan-700/60 bg-cyan-950/40 hover:border-cyan-400 text-[10px] text-cyan-200 cursor-pointer"
                          >
                            <FileEdit className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>nano</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  {runtime.files.some((f) => !f.deleted && f.dir === runtime.cwd && f.hidden) &&
                    !runtime.learnedCommands.includes('ls') && (
                      <div className="text-[10px] text-amber-300/85">Có tệp ẩn (.) — dùng ls -la để kiểm tra</div>
                    )}
                  <div className="pt-1 border-t border-emerald-950/80 flex flex-wrap items-center justify-between gap-1 text-[10px] text-emerald-400/85">
                    <span>Nhóm: {runtime.userGroups.join(', ')}</span>
                    <span>Gói APT: {runtime.installedPackages.length}</span>
                  </div>
                </div>
              </div>

              {/* 2. Disk Alert Widget when mission involves df -h / rm */}
              {currentMission.requireJunkClean && (
                <div className="rounded-xl border border-amber-600/60 bg-[#140E05] p-3 space-y-1.5 font-mono text-xs">
                  <div className="flex items-center justify-between text-amber-300 font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <HardDrive className="w-3.5 h-3.5" aria-hidden="true" />
                      Ổ ĐĨA /dev/nvme0n1p1
                    </span>
                    <span className={runtime.diskUsagePct >= 90 ? 'text-rose-400' : 'text-emerald-300'}>
                      {runtime.diskUsagePct}% ĐẦY
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-black/60 overflow-hidden">
                    <div
                      className={`h-full transition-all ${runtime.diskUsagePct >= 90 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${runtime.diskUsagePct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* 3. Docker Containers Widget when mission involves Docker */}
              {runtime.containers.length > 0 && (
                <div className="rounded-xl border border-sky-700/60 bg-[#04101A] p-3 space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between text-sky-300 font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Box className="w-3.5 h-3.5" aria-hidden="true" />
                      DOCKER CONTAINERS
                    </span>
                    <span className="text-[10px] text-sky-400/80">{runtime.containers.length} node</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {runtime.containers.map((c) => (
                      <div
                        key={c.id}
                        className="rounded-lg border border-sky-900/70 bg-[#030A11] p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">{c.name}</span>
                          <span className={c.restarted ? 'text-emerald-300' : 'text-amber-300'}>
                            {c.status}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-1 text-[10px] text-sky-300/80">
                          <span>{c.ports}</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => runCommandString(`docker logs ${c.name}`)}
                              className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-500/50 text-sky-200 hover:bg-sky-500/35 cursor-pointer"
                            >
                              logs
                            </button>
                            <button
                              type="button"
                              onClick={() => runCommandString(`docker restart ${c.name}`)}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
                            >
                              restart
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 4. Kubernetes Pods Widget when mission involves DevOps Cloud */}
              {runtime.k8sPods.length > 0 && (
                <div className="rounded-xl border border-orange-700/60 bg-[#140B04] p-3 space-y-2 font-mono text-xs">
                  <div className="flex items-center justify-between text-orange-300 font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      KUBERNETES PODS
                    </span>
                    <span className="text-[10px] text-orange-300/80">kubectl</span>
                  </div>
                  <div className="space-y-1.5 text-[11px]">
                    {runtime.k8sPods.map((pod) => (
                      <div
                        key={pod.name}
                        className="rounded-lg border border-orange-900/70 bg-[#0A0502] p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-white">{pod.name}</span>
                          <span
                            className={
                              pod.status === 'Running' ? 'text-emerald-300' : 'text-rose-400 font-bold'
                            }
                          >
                            {pod.status} ({pod.ready})
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10px] text-orange-200/80">
                          <span>Restarts: {pod.restarts}</span>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => runCommandString(`kubectl logs ${pod.name}`)}
                              className="px-1.5 py-0.5 rounded bg-orange-500/20 border border-orange-500/50 text-orange-200 hover:bg-orange-500/35 cursor-pointer"
                            >
                              logs
                            </button>
                            <button
                              type="button"
                              onClick={() => runCommandString('kubectl scale --replicas=3')}
                              className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/50 text-emerald-200 hover:bg-emerald-500/35 cursor-pointer"
                            >
                              scale x3
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 5. Interactive ASCII Network Bridge OR Active Processes */}
              {runtime.bridges.length > 0 ? (
                <div className="rounded-xl border border-cyan-700/60 bg-[#051014] p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-cyan-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                      NỐI MẠCH CỔNG ASCII
                    </span>
                    <span className="text-[11px] text-cyan-400/80">Gõ link &lt;port&gt; hoặc bấm</span>
                  </div>
                  <pre className="p-2 rounded-lg bg-[#020709] border border-cyan-900/70 font-mono text-[11px] text-cyan-200 overflow-x-auto">
                    {asciiDiagram}
                  </pre>
                  <div className="flex flex-wrap gap-1.5">
                    {runtime.bridges.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => handleToggleAsciiBridge(b.port)}
                        className={`px-2.5 py-1.5 rounded-lg border font-mono text-xs transition-colors cursor-pointer ${
                          b.connected
                            ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                            : 'bg-[#081A20] border-cyan-700 hover:border-cyan-400 text-cyan-200'
                        }`}
                      >
                        {b.connected ? `══[p${b.port}:OK]` : `Nối [p${b.port}]`}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-800/70 bg-[#07110C] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                      TIẾN TRÌNH TRÊN NODE
                    </span>
                    <span className="tabular-nums">
                      {runtime.processes.filter((p) => !p.killed).length} chạy
                    </span>
                  </div>
                  <div className="space-y-1 font-mono text-[11px]">
                    {runtime.processes
                      .filter((p) => !p.killed)
                      .map((p) => (
                        <div
                          key={p.pid}
                          className={`flex items-center justify-between px-2 py-1 rounded border ${
                            p.isThreat
                              ? 'bg-rose-950/40 border-rose-700/60 text-rose-200'
                              : 'bg-[#040B08] border-emerald-900/60 text-emerald-300/80'
                          }`}
                        >
                          <span className="truncate">
                            PID {p.pid} · {p.command}
                          </span>
                          {p.isThreat && (
                            <button
                              type="button"
                              onClick={() => runCommandString(`kill -9 ${p.pid}`)}
                              className="ml-2 px-1.5 py-0.5 rounded bg-rose-500/20 border border-rose-400 text-rose-200 hover:bg-rose-500/40 shrink-0 cursor-pointer"
                            >
                              kill -9
                            </button>
                          )}
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* 6. Learn-As-You-Play Ubuntu Lesson Tips with Flag Anatomy */}
              <div className="rounded-xl border border-emerald-800/70 bg-[#07110C] p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-mono font-bold text-sky-300">
                  <span className="inline-flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    GIẢI NGHĨA LỆNH · BÀI {currentMission.id}
                  </span>
                </div>
                <div className="space-y-2">
                  {currentMission.lessonTips.map((tip) => (
                    <div
                      key={tip.cmd}
                      className="rounded-lg border border-emerald-900/75 bg-[#040B08] p-2.5 space-y-1.5"
                    >
                      <div className="font-mono text-xs font-bold text-amber-300 break-words">
                        {hackerMode === 'practice'
                          ? tip.syntax
                          : tip.syntax.replace(currentMission.targetToken, '<MÃ>')}
                      </div>
                      <div className="text-[11px] text-emerald-100/90 leading-snug">{tip.meaning}</div>
                      {tip.parts && tip.parts.length > 0 && (
                        <div className="space-y-1 pt-1 border-t border-emerald-950">
                          {tip.parts.map((part) => (
                            <div
                              key={`${tip.cmd}-${part.token}`}
                              className="flex items-start gap-1.5 text-[10px] leading-snug"
                            >
                              <code className="px-1.5 py-0.5 rounded bg-emerald-950/90 border border-emerald-800/80 text-cyan-300 font-mono font-bold shrink-0">
                                {part.token}
                              </code>
                              <span className="text-emerald-200/80">{part.explain}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {tip.whyUse && (
                        <div className="text-[10px] text-sky-300/90 leading-snug">
                          Thực tế: {tip.whyUse}
                        </div>
                      )}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setCommandInput(
                              hackerMode === 'practice'
                                ? tip.cmd
                                : `${tip.cmd.split(/\s+/)[0]} `
                            );
                            inputRef.current?.focus();
                          }}
                          className="min-h-[32px] px-2 py-1 rounded border border-emerald-700/80 bg-[#081610] hover:border-sky-400 text-[10px] font-mono text-emerald-200 cursor-pointer"
                        >
                          Điền để tự gõ
                        </button>
                        {hackerMode === 'practice' && (
                          <button
                            type="button"
                            onClick={() => {
                              runCommandString(tip.cmd);
                              inputRef.current?.focus();
                            }}
                            className="min-h-[32px] px-2 py-1 rounded border border-cyan-600/70 bg-cyan-950/40 hover:bg-cyan-500/20 text-[10px] font-mono font-bold text-cyan-200 cursor-pointer"
                          >
                            Chạy thử →
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          ) : (
            /* 8-DOMAIN UBUNTU CODEX COLLECTIBLE VIEW */
            <div className="rounded-xl border border-cyan-700/60 bg-[#051014] p-3 space-y-2.5 max-h-[540px] flex flex-col">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold text-cyan-300">KHO 8 LĨNH VỰC ĐÃ MỞ</span>
                <span className="text-amber-300 tabular-nums font-bold">
                  {codexUnlocked.length}/{UBUNTU_CODEX.length}
                </span>
              </div>

              <div className="flex flex-wrap gap-1 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => setCodexDomainFilter(0)}
                  className={`px-2 py-0.5 rounded border cursor-pointer ${
                    codexDomainFilter === 0
                      ? 'border-cyan-400 bg-cyan-500/20 text-white font-bold'
                      : 'border-slate-800 bg-[#030709] text-slate-400 hover:border-cyan-600'
                  }`}
                >
                  Tất cả
                </button>
                {KNOWLEDGE_DOMAINS.map((dom) => (
                  <button
                    key={dom.id}
                    type="button"
                    onClick={() => setCodexDomainFilter(dom.id)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      codexDomainFilter === dom.id
                        ? 'border-cyan-400 bg-cyan-500/20 text-white font-bold'
                        : 'border-slate-800 bg-[#030709] text-slate-400 hover:border-cyan-600'
                    }`}
                  >
                    #{dom.id}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5 font-mono overflow-y-auto pr-0.5">
                {UBUNTU_CODEX.filter((e) => codexDomainFilter === 0 || e.domainId === codexDomainFilter).map((entry) => {
                  const unlocked = codexUnlocked.includes(entry.key);
                  const dom = KNOWLEDGE_DOMAINS.find((d) => d.id === entry.domainId);
                  return (
                    <div
                      key={entry.key}
                      className={`rounded-lg border px-2.5 py-2 transition-colors ${
                        unlocked
                          ? 'border-emerald-500/50 bg-[#071A13] text-emerald-100'
                          : 'border-slate-800 bg-[#030709] text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className={unlocked ? 'font-bold text-amber-300' : 'font-semibold text-slate-300'}>
                          {entry.cmd}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className="text-[10px]"
                            style={{ color: unlocked ? dom?.color ?? '#4ADE80' : '#64748B' }}
                          >
                            {unlocked ? '✓ Đã mở' : dom?.shortName}
                          </span>
                          <button
                            type="button"
                            tabIndex={-1}
                            onClick={() => {
                              setCommandInput(`${entry.key} `);
                              inputRef.current?.focus();
                            }}
                            title={`Nạp nhanh "${entry.key}" vào dòng lệnh`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-cyan-700/60 bg-cyan-950/40 text-cyan-200 hover:border-cyan-400 text-[10px] cursor-pointer"
                          >
                            <Copy className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>Nạp</span>
                          </button>
                        </div>
                      </div>
                      <div className="text-[11px] opacity-90 mt-0.5">
                        <strong>{entry.title}:</strong> {entry.desc}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== MODAL OVERLAYS ==================== */}
      {screenState === 'paused' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tạm dừng Terminal"
          className="absolute inset-0 z-30 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-emerald-500/60 bg-[#07120D] p-6 font-mono space-y-4 text-center">
            <h3 className="text-xl font-bold text-emerald-200">Tạm Dừng Phiên Học Tập</h3>
            <p className="text-xs text-emerald-300/80">
              {hackerMode === 'practice'
                ? `Bạn đang ở chế độ Học Tập (không giới hạn thời gian). Thời gian đã học: ${formatElapsed(runtime.missionElapsedSec)}.`
                : `Đồng hồ thời gian đang dừng tạm tại ${Math.round(runtime.tracePercent)}%.`}
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500">BÀI</div>
                <div className="font-bold text-emerald-100 tabular-nums">
                  {currentMission.id}/{LINUX_MISSIONS.length}
                </div>
              </div>
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500">ĐIỂM</div>
                <div className="font-bold text-emerald-100 tabular-nums">{runtime.score}</div>
              </div>
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500">ĐÃ HỌC</div>
                <div className="font-bold text-cyan-300 tabular-nums">
                  {codexUnlocked.length}/{UBUNTU_CODEX.length}
                </div>
              </div>
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={() => setScreenState('playing')}
                className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#03120B] font-bold text-sm cursor-pointer"
              >
                Tiếp Tục Thực Hành
              </button>
              <button
                type="button"
                onClick={() => startMission(runtime.missionIndex, 0, codexUnlocked, 35)}
                className="w-full py-2 rounded-xl border border-emerald-700 hover:border-amber-400 text-emerald-200 text-xs cursor-pointer"
              >
                Làm Lại Bài Này
              </button>
              <button
                type="button"
                onClick={() => setScreenState('title')}
                className="w-full py-2 rounded-xl border border-emerald-900 text-emerald-400 text-xs cursor-pointer"
              >
                Về Danh Sách Bài Học
              </button>
            </div>
          </div>
        </div>
      )}

      {screenState === 'mission_clear' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Hoàn thành bài học thành công"
          className="absolute inset-0 z-30 bg-black/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-lg rounded-2xl border border-emerald-400/70 bg-[#07120D] p-6 font-mono space-y-4 text-center">
            <div className="flex items-center justify-center gap-3">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-500/20 border border-emerald-400 text-emerald-300">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-400 text-amber-300 font-bold text-xl">
                HẠNG {missionRank}
              </div>
            </div>
            <div className="space-y-1">
              <div className="text-[11px] uppercase tracking-wider text-emerald-400">
                TỔNG KẾT BÀI HỌC · {currentMission.codeName}
              </div>
              <h3 className="text-xl font-bold text-white">
                Hoàn Thành Bài {currentMission.id} Thành Công!
              </h3>
              <p className="text-xs text-emerald-300/85">
                Đã thực hành: <strong className="text-cyan-300">{currentMission.ubuntuTopic}</strong>
              </p>
            </div>
            <div className="text-left rounded-xl border border-cyan-500/40 bg-[#041014] p-3 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                Kinh nghiệm thực tế khi đi làm
              </div>
              <p className="text-xs text-emerald-100/90 leading-relaxed">
                {currentMission.productionLesson}
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2 text-xs">
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500 text-[10px]">ĐIỂM</div>
                <div className="font-bold text-emerald-100 tabular-nums">{runtime.score}</div>
              </div>
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500 text-[10px]">
                  {hackerMode === 'practice' ? 'THỜI GIAN' : 'DƯ GIỜ'}
                </div>
                <div className="font-bold text-emerald-300 tabular-nums">
                  {hackerMode === 'practice'
                    ? formatElapsed(runtime.missionElapsedSec)
                    : `${Math.max(0, 100 - Math.round(runtime.tracePercent))}%`}
                </div>
              </div>
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500 text-[10px]">CHUỖI ĐÚNG</div>
                <div className="font-bold text-amber-300 tabular-nums">x{runtime.maxCombo}</div>
              </div>
              <div className="rounded-lg bg-[#030906] border border-emerald-900 p-2">
                <div className="text-emerald-500 text-[10px]">LỆNH MỞ</div>
                <div className="font-bold text-cyan-300 tabular-nums">
                  {codexUnlocked.length}/{UBUNTU_CODEX.length}
                </div>
              </div>
            </div>
            <button
              type="button"
              data-start="true"
              onClick={() =>
                startMission(
                  runtime.missionIndex + 1,
                  runtime.score,
                  runtime.learnedCommands,
                  Math.max(35, runtime.exploitPoints + 15)
                )
              }
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#03120B] font-bold text-sm cursor-pointer"
            >
              <span>Sang Bài {currentMission.id + 1}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {screenState === 'gameover' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={endResultKind === 'victory' ? 'Chiến thắng toàn hệ thống' : 'Bị phát hiện truy vết'}
          className="ux-modal-backdrop fixed inset-0 z-50 bg-black/88 flex items-center justify-center p-4"
        >
          <div
            className={`ux-modal-pop w-full max-w-md rounded-2xl border p-6 font-mono space-y-4 text-center ${
              endResultKind === 'victory'
                ? 'border-emerald-400 bg-[#07140E]'
                : 'border-rose-500 bg-[#14070B]'
            }`}
          >
            <div
              className={`inline-flex items-center justify-center w-12 h-12 rounded-full border mx-auto ${
                endResultKind === 'victory'
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                  : 'bg-rose-500/20 border-rose-400 text-rose-300'
              }`}
            >
              {endResultKind === 'victory' ? <Trophy className="w-6 h-6" /> : <ShieldAlert className="w-6 h-6" />}
            </div>

            <h3
              className={`text-xl font-bold ${
                endResultKind === 'victory' ? 'text-emerald-200' : 'text-rose-200'
              }`}
            >
              {endResultKind === 'victory'
                ? `Hoàn Thành Toàn Bộ ${LINUX_MISSIONS.length} Bài Thực Hành Ubuntu!`
                : 'Hết Thời Gian Thử Thách — Đừng Lo!'}
            </h3>

            <p className="text-xs text-slate-300">
              {endResultKind === 'victory'
                ? `Bạn đã hoàn thành cả ${LINUX_MISSIONS.length} bài thực hành Ubuntu & DevOps và mở khóa ${codexUnlocked.length}/${UBUNTU_CODEX.length} nhóm lệnh thực tế!`
                : 'Bạn có thể chuyển sang chế độ Học & Thực Tập (không giới hạn thời gian) để đọc giải nghĩa lệnh thoải mái, hoặc thử lại bài này.'}
            </p>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                <div className="text-slate-400">ĐIỂM</div>
                <div className="font-bold text-white tabular-nums">{runSnapshot.score}</div>
              </div>
              <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                <div className="text-slate-400">KỶ LỤC</div>
                <div className="font-bold text-amber-300 tabular-nums">{runSnapshot.best}</div>
              </div>
              <div className="rounded-lg bg-black/40 border border-white/10 p-2">
                <div className="text-slate-400">ĐẠT BÀI</div>
                <div className="font-bold text-cyan-300 tabular-nums">
                  {runSnapshot.missionNum}/{LINUX_MISSIONS.length}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {endResultKind !== 'victory' && (
                <button
                  type="button"
                  onClick={() => {
                    setHackerMode('practice');
                    startMission(runtime.missionIndex, 0, codexUnlocked, 35);
                  }}
                  className="w-full py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-[#03120B] font-bold text-sm cursor-pointer"
                >
                  Học Bài Này Không Giới Hạn Giờ
                </button>
              )}
              <button
                type="button"
                data-start="true"
                onClick={() =>
                  startMission(
                    endResultKind === 'victory' ? 0 : runtime.missionIndex,
                    0,
                    codexUnlocked,
                    35
                  )
                }
                className="w-full py-3 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-[#03120B] font-bold text-sm cursor-pointer"
              >
                {endResultKind === 'victory' ? 'Ôn Lại Từ Bài 1' : 'Thử Lại Bài Này'}
              </button>
              <button
                type="button"
                onClick={() => setScreenState('title')}
                className="w-full py-2 rounded-xl border border-white/15 text-slate-300 text-xs cursor-pointer"
              >
                Về Danh Sách Bài Học
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
