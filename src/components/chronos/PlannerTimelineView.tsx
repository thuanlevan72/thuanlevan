import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Lock,
  Play,
  Plus,
  Redo2,
  RefreshCw,
  Repeat,
  Sparkles,
  Trash2,
  Undo2,
  Unlock,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import type {
  BlockFlexType,
  BlockRecurrence,
  ChronosDatabase,
  ChronosTask,
  CognitiveLoad,
  RescheduleResult,
  TimeBlock,
} from '../../utils/chronosTypes.ts';
import {
  addDaysToISO,
  autoScheduleUnscheduledTasks,
  buildMonthGrid,
  computeDailyCapacity,
  computeOverlapLayout,
  computeTaskPriorityScore,
  createRecurringBlockInstances,
  formatDayHeader,
  formatDurationVi,
  formatMinToHHMM,
  generateIcsFromBlocks,
  getTodayISO,
  insertUrgentInterruption,
  parseIcsEvents,
  runAutoReschedule,
  simulateMeetingOverrun,
} from '../../utils/chronosEngine.ts';
import {
  type AiSuggestedBlock,
  applyAiBlocksToCalendar,
  computeMinStartMinForToday,
  sanitizeAiSuggestedBlocks,
} from '../../utils/aiScheduleBuilder.ts';
import {
  ADMIN_TOKEN_STORAGE,
  type AiActiveAuthMode,
  type AiAuthState,
  GeminiAiAuthGate,
  USER_GEMINI_KEY_STORAGE,
} from './GeminiAiAuthGate.tsx';

interface PlannerTimelineViewProps {
  db: ChronosDatabase;
  userId: string;
  onUpdateDb: (updater: (prev: ChronosDatabase) => ChronosDatabase) => void;
  onStartFocusTask: (taskId?: string, customTitle?: string, suggestedMinutes?: number) => void;
  onOpenQuickCapture: () => void;
  onOpenGuide?: () => void;
}

const START_HOUR = 6;
const END_HOUR = 23;
const HOUR_HEIGHT_PX = 64;
const MAX_HISTORY_STEPS = 20;

type PlannerViewMode = 'day' | 'workweek' | 'week7' | 'month';

interface DragPayload {
  kind: 'task' | 'block';
  id: string;
}

interface HistorySnapshot {
  blocks: TimeBlock[];
  tasks: ChronosTask[];
}

interface AiCoachResponse {
  headline: string;
  recommendations: string[];
  energyRiskLevel: string;
  suggestedBlocks?: AiSuggestedBlock[];
  modelUsed?: string;
  authMode?: 'admin' | 'byok';
  adminEmail?: string;
}

const AI_PLANNER_PRESETS: ReadonlyArray<{ label: string; prompt: string; mode: 'replace_day' | 'append' }> = [
  {
    label: 'Lập ngày Deep Work',
    prompt: 'Lập lịch một ngày làm việc kỹ thuật năng suất cao (08:30–18:00): 2 khối Deep Work buổi sáng, nghỉ trưa, họp/review nhẹ buổi chiều và tổng kết cuối ngày.',
    mode: 'replace_day',
  },
  {
    label: 'Xếp Kho Đầu Việc',
    prompt: 'Ưu tiên xếp toàn bộ các đầu việc chưa xếp trong kho vào khung giờ hợp lý theo nhịp sinh học.',
    mode: 'append',
  },
  {
    label: 'Ngày học & nghỉ cân bằng',
    prompt: 'Lập lịch ngày học tập và chăm sóc bản thân cân bằng: học kỹ năng mới buổi sáng, thực hành dự án, nghỉ ngơi và tập thể dục cuối chiều.',
    mode: 'replace_day',
  },
  {
    label: 'Tối ưu lịch hôm nay',
    prompt: 'Bổ sung các khối việc còn thiếu để tối ưu lịch hôm nay (bảo vệ giờ vàng Deep Work và khoảng nghỉ).',
    mode: 'append',
  },
];

interface BlockModalDraft {
  mode: 'create' | 'edit';
  blockId?: string;
  taskId?: string;
  recurrenceSeriesId?: string;
  title: string;
  dayOffset: number;
  startTime: string;
  durationMin: number;
  flexType: BlockFlexType;
  cognitiveLoad: CognitiveLoad;
  recurrence: BlockRecurrence;
  hardDeadlineTime: string;
  notes: string;
  provider?: TimeBlock['provider'];
}

function hhmmToMinutes(value: string, fallback = 9 * 60): number {
  const parts = value.split(':').map(Number);
  if (parts.length < 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return fallback;
  return Math.max(0, Math.min(24 * 60 - 15, parts[0] * 60 + parts[1]));
}

function getDateOffsetFromBase(baseDateISO: string, targetDateISO: string): number {
  const bParts = baseDateISO.split('-').map(Number);
  const tParts = targetDateISO.split('-').map(Number);
  if (bParts.length !== 3 || tParts.length !== 3) return 0;
  const b = new Date(bParts[0], bParts[1] - 1, bParts[2]);
  const t = new Date(tParts[0], tParts[1] - 1, tParts[2]);
  return Math.round((t.getTime() - b.getTime()) / (1000 * 60 * 60 * 24));
}

function alignToMondayOffset(baseDateISO: string, dayOffset: number): number {
  const iso = addDaysToISO(baseDateISO, dayOffset);
  const parts = iso.split('-').map(Number);
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  const lead = (d.getDay() + 6) % 7; // Mon=0..Sun=6
  return dayOffset - lead;
}

const RECURRENCE_LABELS: Record<BlockRecurrence, string> = {
  none: 'Không lặp',
  daily: 'Hằng ngày (14 ngày)',
  weekdays: 'Ngày thường T2–T6',
  weekly: 'Hằng tuần (4 tuần)',
};

const DURATION_CHIPS = [15, 30, 45, 60, 90, 120];
const BUFFER_OPTIONS = [0, 5, 10, 15];

export const PlannerTimelineView: React.FC<PlannerTimelineViewProps> = ({
  db,
  userId,
  onUpdateDb,
  onStartFocusTask,
  onOpenQuickCapture,
  onOpenGuide,
}) => {
  const [viewMode, setViewMode] = useState<PlannerViewMode>('day');
  const [selectedDay, setSelectedDay] = useState(0);
  const [trayFilter, setTrayFilter] = useState<'unscheduled' | 'mit' | 'all'>('unscheduled');
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [hoverSlot, setHoverSlot] = useState<{ dayOffset: number; startMin: number } | null>(null);

  const [lastReschedule, setLastReschedule] = useState<RescheduleResult | null>(null);
  const [undoStack, setUndoStack] = useState<HistorySnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<HistorySnapshot[]>([]);

  const [blockModal, setBlockModal] = useState<BlockModalDraft | null>(null);
  const [resizePreview, setResizePreview] = useState<{ blockId: string; durationMin: number } | null>(null);
  const resizeStateRef = useRef<{
    blockId: string;
    startY: number;
    origDuration: number;
    lastDuration: number;
  } | null>(null);

  const [urgentOpen, setUrgentOpen] = useState(false);
  const [urgentTitle, setUrgentTitle] = useState('');
  const [urgentStartHour, setUrgentStartHour] = useState('10:30');
  const [urgentDuration, setUrgentDuration] = useState(30);

  const [addingAccount, setAddingAccount] = useState(false);
  const [newAccProvider, setNewAccProvider] = useState<'google' | 'outlook' | 'apple'>('google');
  const [newAccLabel, setNewAccLabel] = useState('');
  const [newAccEmail, setNewAccEmail] = useState('');

  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiAutoApply, setAiAutoApply] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiCoachResult, setAiCoachResult] = useState<AiCoachResponse | null>(null);
  const [aiSuggestedBlocks, setAiSuggestedBlocks] = useState<TimeBlock[]>([]);
  const [aiAppliedCount, setAiAppliedCount] = useState(0);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiAuth, setAiAuth] = useState<AiAuthState>(() => {
    let savedUserKey = '';
    let savedAdminToken: string | null = null;
    if (typeof window !== 'undefined') {
      try {
        savedUserKey = (window.localStorage.getItem(USER_GEMINI_KEY_STORAGE) || '').trim();
        savedAdminToken = (window.localStorage.getItem(ADMIN_TOKEN_STORAGE) || '').trim() || null;
      } catch {
        // ignore storage access issues
      }
    }
    return {
      loading: false,
      authenticated: false,
      email: null,
      name: null,
      picture: null,
      expiresAt: null,
      adminEmail: 'thuanlevan72@gmail.com',
      googleClientId: null,
      serverKeyConfigured: false,
      passcodeEnabled: false,
      adminToken: savedAdminToken,
      userApiKey: savedUserKey,
      activeMode: savedUserKey.length >= 16 ? 'byok' : 'locked',
    };
  });
  const aiAuthCheckedRef = useRef(false);

  const [nowMinutes, setNowMinutes] = useState<number>(() => {
    const n = new Date();
    return n.getHours() * 60 + n.getMinutes();
  });

  const timelineScrollRef = useRef<HTMLDivElement | null>(null);
  const icsInputRef = useRef<HTMLInputElement | null>(null);
  const dbRef = useRef(db);
  dbRef.current = db;

  const protectLunch = db.energyProfile.protectLunch ?? true;
  const bufferMinutes = db.energyProfile.bufferMinutes ?? 5;
  const lunchStartMin = db.energyProfile.lunchStartMin ?? 12 * 60;
  const lunchEndMin = db.energyProfile.lunchEndMin ?? 13 * 60;
  const todayISO = getTodayISO();
  const selectedDayISO = addDaysToISO(db.baseDateISO, selectedDay);
  const isSelectedToday = selectedDayISO === todayISO;
  const liveMinStartMin = isSelectedToday ? computeMinStartMinForToday(nowMinutes) : undefined;
  const isLateToday = isSelectedToday && liveMinStartMin != null && liveMinStartMin >= 12 * 60;

  const activeAiPresets = useMemo<
    ReadonlyArray<{ label: string; prompt: string; mode: 'replace_day' | 'append' }>
  >(() => {
    if (isLateToday && liveMinStartMin != null) {
      const fromLabel = formatMinToHHMM(liveMinStartMin);
      return [
        {
          label: `Lập phần còn lại (từ ${fromLabel})`,
          prompt: `Lập lịch thực tế cho thời gian còn lại hôm nay từ ${fromLabel} đến 22:00: 1 khối tập trung chính, việc nhẹ/tổng kết và nghỉ ngơi buổi tối.`,
          mode: 'append',
        },
        {
          label: 'Xếp Kho Đầu Việc',
          prompt: `Ưu tiên xếp các đầu việc chưa xếp vào khung giờ còn lại hôm nay từ ${fromLabel}.`,
          mode: 'append',
        },
        {
          label: 'Buổi tối học & nghỉ ngơi',
          prompt: `Lập lịch buổi tối cân bằng từ ${fromLabel} đến 22:00: tập thể dục/ăn tối, học kỹ năng nhẹ và thư giãn.`,
          mode: 'append',
        },
        {
          label: 'Tối ưu lịch còn lại',
          prompt: `Bổ sung 1–3 khối việc còn thiếu cho phần còn lại hôm nay từ ${fromLabel}, tránh nhồi nhét quá muộn.`,
          mode: 'append',
        },
      ];
    }
    return AI_PLANNER_PRESETS;
  }, [isLateToday, liveMinStartMin]);

  // Keep live current-time red line updated every minute
  useEffect(() => {
    const id = window.setInterval(() => {
      const n = new Date();
      setNowMinutes(n.getHours() * 60 + n.getMinutes());
    }, 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Load AI auth status lazily when the Gemini AI panel is opened
  useEffect(() => {
    if (!aiPanelOpen || aiAuthCheckedRef.current) return;
    aiAuthCheckedRef.current = true;
    let cancelled = false;
    setAiAuth((prev) => ({ ...prev, loading: true }));

    const headers: Record<string, string> = {};
    if (aiAuth.adminToken) headers['x-admin-token'] = aiAuth.adminToken;

    void fetch('/api/ai/auth', {
      method: 'GET',
      credentials: 'same-origin',
      headers,
    })
      .then(async (resp) => {
        if (!resp.ok) throw new Error('auth-status-failed');
        const data = (await resp.json()) as {
          authenticated?: boolean;
          email?: string | null;
          name?: string | null;
          picture?: string | null;
          expiresAt?: number | null;
          adminEmail?: string;
          googleClientId?: string | null;
          serverKeyConfigured?: boolean;
          passcodeEnabled?: boolean;
        };
        if (cancelled) return;
        const authenticated = Boolean(data.authenticated);
        if (!authenticated) {
          try {
            window.localStorage.removeItem(ADMIN_TOKEN_STORAGE);
          } catch {
            // ignore
          }
        }
        setAiAuth((prev) => {
          const hasByok = prev.userApiKey.trim().length >= 16;
          const serverKeyConfigured = Boolean(data.serverKeyConfigured);
          const nextMode: AiActiveAuthMode =
            authenticated && serverKeyConfigured ? 'admin' : hasByok ? 'byok' : 'locked';
          return {
            ...prev,
            loading: false,
            authenticated,
            email: data.email ?? null,
            name: data.name ?? null,
            picture: data.picture ?? null,
            expiresAt: data.expiresAt ?? null,
            adminEmail: data.adminEmail || 'thuanlevan72@gmail.com',
            googleClientId: data.googleClientId ?? null,
            serverKeyConfigured,
            passcodeEnabled: Boolean(data.passcodeEnabled),
            adminToken: authenticated ? prev.adminToken : null,
            activeMode: nextMode,
          };
        });
      })
      .catch(() => {
        if (cancelled) return;
        setAiAuth((prev) => ({
          ...prev,
          loading: false,
          activeMode: prev.userApiKey.trim().length >= 16 ? 'byok' : 'locked',
        }));
      });

    return () => {
      cancelled = true;
    };
  }, [aiPanelOpen, aiAuth.adminToken]);

  // Auto-scroll timeline canvas once on mount to current hour or 08:00
  useEffect(() => {
    const el = timelineScrollRef.current;
    if (!el) return;
    const nowHour = new Date().getHours();
    const targetHour = nowHour >= START_HOUR && nowHour <= 21 ? Math.max(START_HOUR, nowHour - 1) : 8;
    el.scrollTop = Math.max(0, (targetHour - START_HOUR) * HOUR_HEIGHT_PX);
  }, []);

  const enabledProviders = useMemo(
    () => new Set(db.calendarAccounts.filter((acc) => acc.enabled).map((acc) => acc.provider)),
    [db.calendarAccounts]
  );

  const visibleBlocks = useMemo(
    () => db.blocks.filter((b) => b.provider === 'chronos' || enabledProviders.has(b.provider)),
    [db.blocks, enabledProviders]
  );

  const daysToRender = useMemo(() => {
    if (viewMode === 'day') return [selectedDay];
    if (viewMode === 'workweek') return [0, 1, 2, 3, 4].map((i) => selectedDay + i);
    if (viewMode === 'week7') {
      const monday = alignToMondayOffset(db.baseDateISO, selectedDay);
      return [0, 1, 2, 3, 4, 5, 6].map((i) => monday + i);
    }
    return [selectedDay];
  }, [viewMode, selectedDay, db.baseDateISO]);

  const monthGrid = useMemo(
    () => buildMonthGrid(db.baseDateISO, selectedDay),
    [db.baseDateISO, selectedDay]
  );

  const rangeLabel = useMemo(() => {
    if (viewMode === 'month') return monthGrid.monthLabel;
    if (viewMode === 'day') {
      const info = formatDayHeader(db.baseDateISO, selectedDay);
      return `${info.weekday} · ${info.dateStr}`;
    }
    const first = formatDayHeader(db.baseDateISO, daysToRender[0]);
    const last = formatDayHeader(db.baseDateISO, daysToRender[daysToRender.length - 1]);
    return `${first.dateStr} – ${last.dateStr}`;
  }, [viewMode, monthGrid.monthLabel, db.baseDateISO, selectedDay, daysToRender]);

  const scheduledTaskIds = useMemo(
    () => new Set(db.blocks.map((b) => b.taskId).filter(Boolean)),
    [db.blocks]
  );

  const trayTasks = useMemo(
    () =>
      db.tasks
        .filter((t) => {
          if (t.status === 'done') return false;
          if (trayFilter === 'mit') return Boolean(t.isMit);
          if (trayFilter === 'unscheduled') return !scheduledTaskIds.has(t.id);
          return true;
        })
        .sort((a, b) => computeTaskPriorityScore(b) - computeTaskPriorityScore(a)),
    [db.tasks, trayFilter, scheduledTaskIds]
  );

  const projectMap = useMemo(() => new Map(db.projects.map((p) => [p.id, p])), [db.projects]);

  const commitCalendarState = useCallback(
    (
      nextBlocks: TimeBlock[],
      nextTasks?: ChronosTask[],
      rescheduleInfo?: RescheduleResult | null
    ) => {
      const current = dbRef.current;
      const snapshot: HistorySnapshot = {
        blocks: current.blocks,
        tasks: current.tasks,
      };
      setUndoStack((prev) => [...prev.slice(-(MAX_HISTORY_STEPS - 1)), snapshot]);
      setRedoStack([]);
      if (rescheduleInfo !== undefined) {
        setLastReschedule(rescheduleInfo);
      }
      onUpdateDb((prev) => ({
        ...prev,
        blocks: nextBlocks,
        tasks: nextTasks ?? prev.tasks,
      }));
    },
    [onUpdateDb]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const snap = prev[prev.length - 1];
      const current = dbRef.current;
      setRedoStack((r) => [
        ...r.slice(-(MAX_HISTORY_STEPS - 1)),
        { blocks: current.blocks, tasks: current.tasks },
      ]);
      setLastReschedule(null);
      onUpdateDb((p) => ({
        ...p,
        blocks: snap.blocks,
        tasks: snap.tasks,
      }));
      return prev.slice(0, -1);
    });
  }, [onUpdateDb]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const snap = prev[prev.length - 1];
      const current = dbRef.current;
      setUndoStack((u) => [
        ...u.slice(-(MAX_HISTORY_STEPS - 1)),
        { blocks: current.blocks, tasks: current.tasks },
      ]);
      setLastReschedule(null);
      onUpdateDb((p) => ({
        ...p,
        blocks: snap.blocks,
        tasks: snap.tasks,
      }));
      return prev.slice(0, -1);
    });
  }, [onUpdateDb]);

  // Keyboard shortcuts: Ctrl+Z (Undo), Ctrl+Shift+Z / Ctrl+Y (Redo), Escape closes modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && blockModal) {
        setBlockModal(null);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blockModal, handleUndo, handleRedo]);

  const navigateRange = (dir: -1 | 0 | 1) => {
    if (dir === 0) {
      const todayOffset = getDateOffsetFromBase(db.baseDateISO, getTodayISO());
      setSelectedDay(todayOffset);
      return;
    }
    if (viewMode === 'day') {
      setSelectedDay((d) => d + dir);
    } else if (viewMode === 'workweek') {
      setSelectedDay((d) => d + dir * 5);
    } else if (viewMode === 'week7') {
      setSelectedDay((d) => d + dir * 7);
    } else {
      const anchor = addDaysToISO(db.baseDateISO, selectedDay);
      const parts = anchor.split('-').map(Number);
      const moved = new Date(parts[0], parts[1] - 1 + dir, 15);
      const iso = `${moved.getFullYear()}-${String(moved.getMonth() + 1).padStart(2, '0')}-${String(moved.getDate()).padStart(2, '0')}`;
      setSelectedDay(getDateOffsetFromBase(db.baseDateISO, iso));
    }
  };

  const openCreateBlockModal = (dayOffset: number, startMin: number) => {
    setBlockModal({
      mode: 'create',
      title: '',
      dayOffset,
      startTime: formatMinToHHMM(startMin),
      durationMin: 60,
      flexType: 'soft',
      cognitiveLoad: 'medium',
      recurrence: 'none',
      hardDeadlineTime: '',
      notes: '',
      provider: 'chronos',
    });
  };

  const openEditBlockModal = (block: TimeBlock) => {
    setBlockModal({
      mode: 'edit',
      blockId: block.id,
      taskId: block.taskId,
      recurrenceSeriesId: block.recurrenceSeriesId,
      title: block.title,
      dayOffset: block.dayOffset,
      startTime: formatMinToHHMM(block.startMin),
      durationMin: block.durationMin,
      flexType: block.flexType,
      cognitiveLoad: block.cognitiveLoad,
      recurrence: block.recurrence ?? 'none',
      hardDeadlineTime: block.hardDeadlineMin !== undefined ? formatMinToHHMM(block.hardDeadlineMin) : '',
      notes: block.notes ?? '',
      provider: block.provider,
    });
  };

  const handleSaveBlockModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockModal) return;
    const title = blockModal.title.trim() || 'Khối tập trung mới';
    const startMin = hhmmToMinutes(blockModal.startTime, 9 * 60);
    const durationMin = Math.max(15, Math.min(360, Math.round(blockModal.durationMin / 15) * 15 || 30));
    const hardDeadlineMin = blockModal.hardDeadlineTime
      ? hhmmToMinutes(blockModal.hardDeadlineTime, startMin + durationMin)
      : undefined;

    if (blockModal.mode === 'create') {
      const created = createRecurringBlockInstances(
        {
          title,
          dayOffset: blockModal.dayOffset,
          startMin,
          durationMin,
          flexType: blockModal.flexType,
          cognitiveLoad: blockModal.cognitiveLoad,
          provider: 'chronos',
          hardDeadlineMin,
          notes: blockModal.notes.trim() || undefined,
          recurrence: blockModal.recurrence,
        },
        db.baseDateISO,
        14
      );
      commitCalendarState([...db.blocks, ...created], undefined, {
        updatedBlocks: [...db.blocks, ...created],
        changes: [],
        conflicts: [],
        summary:
          created.length > 1
            ? `Đã tạo chuỗi ${created.length} khối lặp lại "${title}".`
            : `Đã tạo khối "${title}" (${formatMinToHHMM(startMin)} · ${formatDurationVi(durationMin)}).`,
      });
    } else if (blockModal.blockId) {
      const nextBlocks = db.blocks.map((b) =>
        b.id === blockModal.blockId
          ? {
              ...b,
              title,
              dayOffset: blockModal.dayOffset,
              startMin,
              durationMin,
              flexType: blockModal.flexType,
              cognitiveLoad: blockModal.cognitiveLoad,
              hardDeadlineMin,
              notes: blockModal.notes.trim() || undefined,
              recurrence: blockModal.recurrence,
            }
          : b
      );
      commitCalendarState(nextBlocks);
    }

    setBlockModal(null);
  };

  const handleDuplicateFromModal = () => {
    if (!blockModal || !blockModal.blockId) return;
    const orig = db.blocks.find((b) => b.id === blockModal.blockId);
    if (!orig) return;
    const copy: TimeBlock = {
      ...orig,
      id: `blk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: `${orig.title} (bản sao)`,
      startMin: Math.min(END_HOUR * 60 - 30, orig.startMin + orig.durationMin + bufferMinutes),
      completed: false,
      recurrence: 'none',
      recurrenceSeriesId: undefined,
    };
    commitCalendarState([...db.blocks, copy]);
    setBlockModal(null);
  };

  const handleDeleteBlock = (blockId: string, deleteSeries = false) => {
    const target = db.blocks.find((b) => b.id === blockId);
    if (!target) return;
    const removedIds = new Set<string>();
    const nextBlocks = db.blocks.filter((b) => {
      const shouldRemove =
        deleteSeries && target.recurrenceSeriesId
          ? b.recurrenceSeriesId === target.recurrenceSeriesId
          : b.id === blockId;
      if (shouldRemove) removedIds.add(b.id);
      return !shouldRemove;
    });
    const nextTasks = target.taskId
      ? db.tasks.map((t) =>
          t.id === target.taskId && !nextBlocks.some((b) => b.taskId === t.id)
            ? { ...t, status: 'inbox' as const }
            : t
        )
      : db.tasks;
    commitCalendarState(nextBlocks, nextTasks);
    setBlockModal(null);
  };

  const handleScheduleTaskAt = (task: ChronosTask, dayOffset: number, startMin: number) => {
    const newBlock: TimeBlock = {
      id: `blk-${Date.now()}`,
      taskId: task.id,
      title: task.title,
      dayOffset,
      startMin,
      durationMin: Math.max(15, Math.min(240, task.estimatedMinutes)),
      flexType: task.urgent && task.important ? 'hard' : 'soft',
      cognitiveLoad: task.cognitiveLoad,
      provider: 'chronos',
      projectId: task.projectId,
      hardDeadlineMin:
        task.deadlineDayOffset === dayOffset && task.deadlineTime
          ? Number(task.deadlineTime.split(':')[0]) * 60 + Number(task.deadlineTime.split(':')[1] || 0)
          : undefined,
    };

    const nextTasks = db.tasks.map((t) =>
      t.id === task.id ? { ...t, status: 'scheduled' as const } : t
    );
    commitCalendarState([...db.blocks, newBlock], nextTasks);
  };

  const handleAutoPlaceTask = (task: ChronosTask) => {
    const preferredStart =
      task.cognitiveLoad === 'high'
        ? db.energyProfile.peakStartMin
        : task.cognitiveLoad === 'low'
        ? db.energyProfile.troughStartMin
        : db.energyProfile.workdayStartMin;

    const draftBlock: TimeBlock = {
      id: `blk-${Date.now()}`,
      taskId: task.id,
      title: task.title,
      dayOffset: selectedDay,
      startMin: preferredStart,
      durationMin: task.estimatedMinutes,
      flexType: 'soft',
      cognitiveLoad: task.cognitiveLoad,
      provider: 'chronos',
      projectId: task.projectId,
    };

    const res = runAutoReschedule([...db.blocks, draftBlock], selectedDay, db.energyProfile, {
      optimizeEnergy: true,
      protectLunch,
      bufferMinutes,
    });
    const nextTasks = db.tasks.map((t) =>
      t.id === task.id ? { ...t, status: 'scheduled' as const } : t
    );
    commitCalendarState(res.updatedBlocks, nextTasks, res);
  };

  const handleAutoPlanAll = () => {
    const targetDays = viewMode === 'month' ? [selectedDay] : daysToRender;
    const plan = autoScheduleUnscheduledTasks(db.blocks, db.tasks, targetDays, db.energyProfile, {
      onlyMit: trayFilter === 'mit',
      protectLunch,
      bufferMinutes,
    });
    if (plan.scheduledTaskIds.length === 0) {
      setLastReschedule(plan.result);
      return;
    }
    const scheduledSet = new Set(plan.scheduledTaskIds);
    const nextTasks = db.tasks.map((t) =>
      scheduledSet.has(t.id) ? { ...t, status: 'scheduled' as const } : t
    );
    commitCalendarState(plan.updatedBlocks, nextTasks, plan.result);
  };

  const handleDropOnSlot = (dayOffset: number, startMin: number, e: React.DragEvent) => {
    e.preventDefault();
    setHoverSlot(null);
    let payload = dragPayload;
    if (!payload) {
      try {
        const raw = e.dataTransfer.getData('application/json');
        if (raw) payload = JSON.parse(raw) as DragPayload;
      } catch {
        payload = null;
      }
    }
    if (!payload) return;

    if (payload.kind === 'task') {
      const task = db.tasks.find((t) => t.id === payload.id);
      if (task) handleScheduleTaskAt(task, dayOffset, startMin);
    } else if (payload.kind === 'block') {
      const nextBlocks = db.blocks.map((b) =>
        b.id === payload.id ? { ...b, dayOffset, startMin } : b
      );
      commitCalendarState(nextBlocks);
    }
    setDragPayload(null);
  };

  const handleResizeBlock = (blockId: string, deltaMin: number) => {
    const nextBlocks = db.blocks.map((b) =>
      b.id === blockId
        ? { ...b, durationMin: Math.max(15, Math.min(360, b.durationMin + deltaMin)) }
        : b
    );
    commitCalendarState(nextBlocks);
  };

  const handleResizePointerDown = (block: TimeBlock, e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    resizeStateRef.current = {
      blockId: block.id,
      startY: e.clientY,
      origDuration: block.durationMin,
      lastDuration: block.durationMin,
    };
    setResizePreview({ blockId: block.id, durationMin: block.durationMin });
  };

  const handleResizePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = resizeStateRef.current;
    if (!st) return;
    e.stopPropagation();
    const deltaPx = e.clientY - st.startY;
    const rawDeltaMin = (deltaPx / HOUR_HEIGHT_PX) * 60;
    const snappedDelta = Math.round(rawDeltaMin / 15) * 15;
    const nextDuration = Math.max(15, Math.min(360, st.origDuration + snappedDelta));
    if (nextDuration !== st.lastDuration) {
      st.lastDuration = nextDuration;
      setResizePreview({ blockId: st.blockId, durationMin: nextDuration });
    }
  };

  const handleResizePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = resizeStateRef.current;
    if (!st) return;
    e.stopPropagation();
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalDuration = st.lastDuration;
    const blockId = st.blockId;
    resizeStateRef.current = null;
    setResizePreview(null);
    if (finalDuration !== st.origDuration) {
      const nextBlocks = db.blocks.map((b) =>
        b.id === blockId ? { ...b, durationMin: finalDuration } : b
      );
      commitCalendarState(nextBlocks);
    }
  };

  const handleToggleBlockLock = (blockId: string) => {
    const nextBlocks = db.blocks.map((b) =>
      b.id === blockId ? { ...b, flexType: b.flexType === 'soft' ? ('hard' as const) : ('soft' as const) } : b
    );
    commitCalendarState(nextBlocks);
  };

  const handleCompleteBlock = (block: TimeBlock) => {
    const nextBlocks = db.blocks.map((b) =>
      b.id === block.id ? { ...b, completed: !b.completed } : b
    );
    const nextTasks = block.taskId
      ? db.tasks.map((t) =>
          t.id === block.taskId
            ? {
                ...t,
                status: !block.completed ? ('done' as const) : ('scheduled' as const),
                actualMinutes: t.actualMinutes > 0 ? t.actualMinutes : block.durationMin,
              }
            : t
        )
      : db.tasks;
    commitCalendarState(nextBlocks, nextTasks);
  };

  const handleExportIcs = () => {
    const ics = generateIcsFromBlocks(db);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chronosflow-${db.baseDateISO}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportIcs = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseIcsEvents(text, db.baseDateISO);
    if (parsed.length > 0) {
      commitCalendarState([...db.blocks, ...parsed], undefined, {
        updatedBlocks: [...db.blocks, ...parsed],
        changes: [],
        conflicts: [],
        summary: `Đã nhập ${parsed.length} sự kiện .ics vào đúng ngày lịch thực tế.`,
      });
    }
    e.target.value = '';
  };

  const applySuggestedBlocks = useCallback(
    (blocksToApply: TimeBlock[], mode: 'replace_day' | 'append') => {
      if (blocksToApply.length === 0) return [];
      const mergedBlocks = applyAiBlocksToCalendar(
        db.blocks,
        blocksToApply,
        selectedDay,
        mode,
        liveMinStartMin != null ? { minStartMin: liveMinStartMin } : undefined
      );
      const placedIds = new Set(blocksToApply.map((b) => b.id));
      const placedBlocks = mergedBlocks.filter((b) => placedIds.has(b.id));
      const linkedTaskIds = new Set(
        placedBlocks.map((b) => b.taskId).filter((id): id is string => Boolean(id))
      );
      const nextTasks =
        linkedTaskIds.size > 0
          ? db.tasks.map((t) =>
              linkedTaskIds.has(t.id) && t.status === 'inbox'
                ? { ...t, status: 'scheduled' as const }
                : t
            )
          : undefined;
      commitCalendarState(mergedBlocks, nextTasks);
      setAiAppliedCount(placedBlocks.length);
      return placedBlocks;
    },
    [commitCalendarState, db.blocks, db.tasks, liveMinStartMin, selectedDay]
  );

  const handleRemoveSuggestedBlock = useCallback(
    (blockId: string) => {
      const targetBlock =
        db.blocks.find((b) => b.id === blockId) ??
        aiSuggestedBlocks.find((b) => b.id === blockId);
      const nextSuggestions = aiSuggestedBlocks.filter((b) => b.id !== blockId);
      setAiSuggestedBlocks(nextSuggestions);

      const existsOnCalendar = db.blocks.some((b) => b.id === blockId);
      if (existsOnCalendar) {
        const nextBlocks = db.blocks.filter((b) => b.id !== blockId);
        const linkedTaskId = targetBlock?.taskId;
        const stillReferenced =
          Boolean(linkedTaskId) && nextBlocks.some((b) => b.taskId === linkedTaskId);
        const nextTasks =
          linkedTaskId && !stillReferenced
            ? db.tasks.map((t) =>
                t.id === linkedTaskId && t.status === 'scheduled'
                  ? { ...t, status: 'inbox' as const }
                  : t
              )
            : undefined;
        commitCalendarState(nextBlocks, nextTasks);
        setAiAppliedCount((prev) => Math.max(0, prev - 1));
      }
    },
    [aiSuggestedBlocks, commitCalendarState, db.blocks, db.tasks]
  );

  const handleRemoveAllSuggestedBlocks = useCallback(() => {
    const ids = new Set(aiSuggestedBlocks.map((b) => b.id));
    if (ids.size === 0) return;

    const removedBlocks = db.blocks.filter((b) => ids.has(b.id));
    if (removedBlocks.length > 0) {
      const nextBlocks = db.blocks.filter((b) => !ids.has(b.id));
      const removedTaskIds = new Set(
        removedBlocks.map((b) => b.taskId).filter((id): id is string => Boolean(id))
      );
      const nextTasks =
        removedTaskIds.size > 0
          ? db.tasks.map((t) => {
              if (!removedTaskIds.has(t.id) || t.status !== 'scheduled') return t;
              const stillReferenced = nextBlocks.some((b) => b.taskId === t.id);
              return stillReferenced ? t : { ...t, status: 'inbox' as const };
            })
          : undefined;
      commitCalendarState(nextBlocks, nextTasks);
    }
    setAiSuggestedBlocks([]);
    setAiAppliedCount(0);
  }, [aiSuggestedBlocks, commitCalendarState, db.blocks, db.tasks]);

  const handleRunGeminiCoach = async (
    overridePrompt?: string,
    applyMode: 'replace_day' | 'append' = 'append'
  ) => {
    const promptToSend = (overridePrompt ?? aiPrompt).trim();
    setAiLoading(true);
    setAiError(null);
    setAiAppliedCount(0);
    try {
      const dayBlocks = db.blocks.filter((b) => b.dayOffset === selectedDay);
      const unscheduledTasks = db.tasks
        .filter((t) => t.status === 'inbox')
        .slice(0, 20)
        .map((t) => ({
          id: t.id,
          title: t.title,
          estimatedMinutes: t.estimatedMinutes,
          cognitiveLoad: t.cognitiveLoad,
          urgent: t.urgent,
          important: t.important,
        }));
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'x-chronos-user': userId,
        'x-ai-auth-mode': aiAuth.activeMode === 'byok' ? 'byok' : 'admin',
      };
      if (aiAuth.activeMode === 'byok' && aiAuth.userApiKey.trim()) {
        headers['x-gemini-api-key'] = aiAuth.userApiKey.trim();
      } else if (aiAuth.activeMode === 'admin' && aiAuth.adminToken) {
        headers['x-admin-token'] = aiAuth.adminToken;
      }

      const resp = await fetch(`/api/ai/coach?userId=${encodeURIComponent(userId)}`, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          dayOffset: selectedDay,
          userId,
          userName: db.userName,
          userPrompt: promptToSend,
          isToday: isSelectedToday,
          targetDateIso: selectedDayISO,
          currentTimeMin: nowMinutes,
          minStartMin: liveMinStartMin,
          protectLunch,
          lunchStartMin,
          lunchEndMin,
          energyProfile: db.energyProfile,
          dayBlocks,
          unscheduledTasks,
        }),
      });
      const ct = (resp.headers.get('content-type') || '').toLowerCase();
      if (!ct.includes('application/json')) {
        setAiError(
          'Máy chủ chưa bật API /api/ai/coach (trả về HTML thay vì JSON). Hãy redeploy hoặc kiểm tra vercel.json.'
        );
        setAiCoachResult(null);
        setAiSuggestedBlocks([]);
        return;
      }
      const data = (await resp.json()) as AiCoachResponse & { error?: string; code?: string };
      if (resp.status === 401 || data.code === 'AI_AUTH_REQUIRED') {
        try {
          window.localStorage.removeItem(ADMIN_TOKEN_STORAGE);
        } catch {
          // ignore
        }
        setAiAuth((prev) => ({
          ...prev,
          authenticated: false,
          email: null,
          adminToken: null,
          activeMode: prev.activeMode === 'byok' ? 'locked' : prev.userApiKey.trim().length >= 16 ? 'byok' : 'locked',
        }));
        setAiError(data.error || 'Vui lòng đăng nhập Admin hoặc nhập Gemini API Key cá nhân.');
        setAiCoachResult(null);
        setAiSuggestedBlocks([]);
        return;
      }
      if (!resp.ok) {
        setAiError(data.error || 'Không thể lấy phân tích Gemini AI.');
        setAiCoachResult(null);
        setAiSuggestedBlocks([]);
      } else {
        const sanitized = sanitizeAiSuggestedBlocks(data.suggestedBlocks, selectedDay, {
          protectLunch,
          lunchStartMin,
          lunchEndMin,
          bufferMin: bufferMinutes,
          minStartMin: liveMinStartMin,
        });
        setAiCoachResult(data);
        if (aiAutoApply && sanitized.length > 0) {
          const placed = applySuggestedBlocks(sanitized, applyMode);
          setAiSuggestedBlocks(placed.length > 0 ? placed : sanitized);
        } else {
          setAiSuggestedBlocks(sanitized);
        }
      }
    } catch {
      setAiError('Không thể kết nối tới endpoint /api/ai/coach.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleUrgentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = urgentTitle.trim() || 'Việc khẩn xen ngang';
    const startMin = hhmmToMinutes(urgentStartHour, 10 * 60 + 30);
    const res = insertUrgentInterruption(
      db.blocks,
      selectedDay,
      db.energyProfile,
      cleaned,
      startMin,
      urgentDuration
    );
    commitCalendarState(res.updatedBlocks, undefined, res);
    setUrgentTitle('');
    setUrgentOpen(false);
  };

  const handleAddCalendarAccount = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newAccLabel.trim();
    const email = newAccEmail.trim();
    if (!label || !email) return;
    onUpdateDb((prev) => ({
      ...prev,
      calendarAccounts: [
        ...prev.calendarAccounts,
        {
          id: `cal-${Date.now()}`,
          provider: newAccProvider,
          label,
          email,
          enabled: true,
          lastSyncedAt: new Date().toISOString(),
        },
      ],
    }));
    setNewAccLabel('');
    setNewAccEmail('');
    setAddingAccount(false);
  };

  const totalHoursCount = END_HOUR - START_HOUR;
  const gridHeightPx = totalHoursCount * HOUR_HEIGHT_PX;

  const peakTopPx = ((db.energyProfile.peakStartMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
  const peakHeightPx = ((db.energyProfile.peakEndMin - db.energyProfile.peakStartMin) / 60) * HOUR_HEIGHT_PX;
  const troughTopPx = ((db.energyProfile.troughStartMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
  const troughHeightPx = ((db.energyProfile.troughEndMin - db.energyProfile.troughStartMin) / 60) * HOUR_HEIGHT_PX;
  const lunchTopPx = ((lunchStartMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
  const lunchHeightPx = ((lunchEndMin - lunchStartMin) / 60) * HOUR_HEIGHT_PX;
  const shutdownTopPx = ((db.energyProfile.shutdownMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
  const nowLineTopPx = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;

  return (
    <div className="space-y-4">
      {/* Apple Liquid Glass Control Bar */}
      <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* View Mode + Navigation */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="ux-liquid-pill inline-flex rounded-xl p-0.5">
              {(
                [
                  { id: 'day', label: 'Ngày' },
                  { id: 'workweek', label: '5 Ngày' },
                  { id: 'week7', label: '7 Ngày' },
                  { id: 'month', label: 'Tháng' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`chronos-view-${m.id}`}
                  onClick={() => setViewMode(m.id)}
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === m.id
                      ? 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] shadow-xs font-semibold'
                      : 'text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                data-testid="chronos-nav-prev"
                onClick={() => navigateRange(-1)}
                className="ux-liquid-pill h-7 w-7 rounded-lg inline-flex items-center justify-center text-[var(--ux-ink)] cursor-pointer"
                aria-label="Khoảng thời gian trước"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                data-testid="chronos-nav-today"
                onClick={() => navigateRange(0)}
                className="ux-liquid-pill h-7 px-2.5 rounded-lg text-xs font-semibold text-[var(--ux-ink)] cursor-pointer whitespace-nowrap"
              >
                Hôm nay
              </button>
              <button
                type="button"
                data-testid="chronos-nav-next"
                onClick={() => navigateRange(1)}
                className="ux-liquid-pill h-7 w-7 rounded-lg inline-flex items-center justify-center text-[var(--ux-ink)] cursor-pointer"
                aria-label="Khoảng thời gian sau"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <span className="ml-1 text-xs font-semibold text-[var(--ux-ink)] font-mono tabular-nums">
                {rangeLabel}
              </span>
            </div>
          </div>

          {/* Undo / Redo + Quick Actions */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="chronos-undo-btn"
              disabled={undoStack.length === 0}
              onClick={handleUndo}
              title="Hoàn tác (Ctrl+Z)"
              className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--ux-ink)] disabled:opacity-40 cursor-pointer"
            >
              <Undo2 className="h-3.5 w-3.5" />
              {undoStack.length > 0 && (
                <span className="font-mono text-[10px]">{undoStack.length}</span>
              )}
            </button>
            <button
              type="button"
              data-testid="chronos-redo-btn"
              disabled={redoStack.length === 0}
              onClick={handleRedo}
              title="Làm lại (Ctrl+Shift+Z)"
              className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-[var(--ux-ink)] disabled:opacity-40 cursor-pointer"
            >
              <Redo2 className="h-3.5 w-3.5" />
              {redoStack.length > 0 && (
                <span className="font-mono text-[10px]">{redoStack.length}</span>
              )}
            </button>

            <button
              type="button"
              data-testid="chronos-auto-plan-btn"
              onClick={handleAutoPlanAll}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--ux-accent)] px-3 py-1.5 text-xs font-semibold text-[var(--ux-accent-ink)] hover:opacity-90 cursor-pointer whitespace-nowrap"
              title="Tự động xếp tất cả đầu việc chưa lên lịch vào khe năng lượng tối ưu"
            >
              <Wand2 className="h-3.5 w-3.5" />
              <span>Tự xếp tất cả</span>
            </button>

            <button
              type="button"
              onClick={() =>
                commitCalendarState(
                  runAutoReschedule(db.blocks, selectedDay, db.energyProfile, {
                    optimizeEnergy: true,
                    protectLunch,
                    bufferMinutes,
                  }).updatedBlocks,
                  undefined,
                  runAutoReschedule(db.blocks, selectedDay, db.energyProfile, {
                    optimizeEnergy: true,
                    protectLunch,
                    bufferMinutes,
                  })
                )
              }
              className="ux-liquid-pill inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ux-ink)] cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="h-3.5 w-3.5 text-[var(--ux-accent)]" />
              <span>Tối ưu ngày</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const res = simulateMeetingOverrun(db.blocks, selectedDay, db.energyProfile, 20);
                commitCalendarState(res.updatedBlocks, undefined, res);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1.5 text-xs font-medium text-amber-800 dark:text-amber-300 hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>+20p Họp</span>
            </button>

            <button
              type="button"
              onClick={() => setUrgentOpen((v) => !v)}
              className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ux-ink)] cursor-pointer whitespace-nowrap"
            >
              <AlertTriangle className="h-3.5 w-3.5 text-rose-500" />
              <span>Việc khẩn</span>
            </button>

            <button
              type="button"
              data-testid="gemini-ai-toggle-btn"
              onClick={() => setAiPanelOpen((v) => !v)}
              disabled={aiLoading}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium disabled:opacity-60 cursor-pointer whitespace-nowrap transition-colors ${
                aiPanelOpen
                  ? 'border-indigo-400 bg-indigo-500/25 text-indigo-800 dark:text-indigo-200'
                  : 'border-indigo-400/40 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-500/20'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{aiLoading ? 'Đang lập lịch...' : 'Gemini AI'}</span>
            </button>
          </div>
        </div>

        {/* Smart Constraints Row: Lunch Protection + Buffer Spacing + Quick Add */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ux-line)] text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[var(--ux-ink-2)] font-medium">
              <input
                type="checkbox"
                checked={protectLunch}
                onChange={(e) =>
                  onUpdateDb((prev) => ({
                    ...prev,
                    energyProfile: { ...prev.energyProfile, protectLunch: e.target.checked },
                  }))
                }
                className="rounded border-slate-300 accent-[var(--ux-accent)]"
              />
              <span>
                Né giờ trưa ({formatMinToHHMM(lunchStartMin)}–{formatMinToHHMM(lunchEndMin)})
              </span>
            </label>

            <div className="inline-flex items-center gap-1 text-[var(--ux-ink-2)]">
              <span className="font-medium">Đệm nghỉ:</span>
              {BUFFER_OPTIONS.map((buf) => (
                <button
                  key={buf}
                  type="button"
                  onClick={() =>
                    onUpdateDb((prev) => ({
                      ...prev,
                      energyProfile: { ...prev.energyProfile, bufferMinutes: buf },
                    }))
                  }
                  className={`px-2 py-0.5 rounded-md font-mono text-[10px] border cursor-pointer transition-colors ${
                    bufferMinutes === buf
                      ? 'bg-[var(--ux-accent-soft)] border-[var(--ux-accent)] text-[var(--ux-accent)] font-bold'
                      : 'border-[var(--ux-line)] text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
                  }`}
                >
                  {buf}p
                </button>
              ))}
            </div>
          </div>

          <span className="text-[var(--ux-ink-3)]">
            Mẹo: Nhấp ô trống để tạo nhanh · Nhấp khối để sửa · Kéo cạnh dưới để đổi thời lượng
          </span>
        </div>

        {/* Urgent Interruption Mini-Form */}
        {urgentOpen && (
          <form
            onSubmit={handleUrgentSubmit}
            className="pt-3 border-t border-[var(--ux-line)] flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[200px]">
              <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Nội dung việc khẩn xen ngang</label>
              <input
                type="text"
                value={urgentTitle}
                onChange={(e) => setUrgentTitle(e.target.value)}
                placeholder="Ví dụ: Xử lý sự cố đột xuất hoặc cuộc gọi khẩn..."
                className="w-full rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-3 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Giờ bắt đầu</label>
              <input
                type="time"
                value={urgentStartHour}
                onChange={(e) => setUrgentStartHour(e.target.value)}
                className="rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--ux-ink-3)] mb-1">Thời lượng</label>
              <select
                value={urgentDuration}
                onChange={(e) => setUrgentDuration(Number(e.target.value))}
                className="rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2.5 py-1.5 text-xs font-mono"
              >
                <option value={15}>15p</option>
                <option value={30}>30p</option>
                <option value={45}>45p</option>
                <option value={60}>60p</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 cursor-pointer"
            >
              Chèn &amp; Tự động dời lịch
            </button>
          </form>
        )}

        {/* Auto-Reschedule Output Banner */}
        {lastReschedule && (
          <div className="rounded-xl border border-sky-400/35 bg-sky-500/10 p-3 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="font-medium text-sky-900 dark:text-sky-200">
                {lastReschedule.summary}
              </div>
              <button
                type="button"
                onClick={() => setLastReschedule(null)}
                className="text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer"
                aria-label="Đóng thông báo"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            {lastReschedule.changes.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                {lastReschedule.changes.slice(0, 8).map((c) => (
                  <div
                    key={`${c.blockId}-${c.newStartMin}`}
                    className="flex items-center justify-between rounded-lg bg-[var(--ux-surface)]/80 px-2.5 py-1 border border-[var(--ux-line)]"
                  >
                    <span className="truncate font-medium pr-2">{c.title}</span>
                    <span className="shrink-0 font-mono tabular-nums text-[11px] text-sky-700 dark:text-sky-300">
                      {formatMinToHHMM(c.oldStartMin)} → {formatMinToHHMM(c.newStartMin)}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {lastReschedule.conflicts.map((conf) => (
              <div
                key={conf.blockId}
                className="flex items-center gap-2 rounded-lg bg-rose-500/12 border border-rose-400/40 px-2.5 py-1.5 text-rose-700 dark:text-rose-300"
              >
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span>
                  <strong>{conf.title}:</strong> {conf.reason}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Gemini AI Auto-Planner Panel */}
        {aiPanelOpen && (
          <div
            data-testid="gemini-ai-panel"
            className="rounded-xl border border-indigo-400/40 bg-indigo-500/8 p-3.5 space-y-2.5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 font-semibold text-indigo-800 dark:text-indigo-200">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Gemini AI Auto-Planner</span>
                </span>
                {isSelectedToday && liveMinStartMin != null && (
                  <span
                    data-testid="gemini-ai-time-bound-badge"
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    Từ {formatMinToHHMM(liveMinStartMin)} hôm nay
                  </span>
                )}
                {isSelectedToday && (
                  <button
                    type="button"
                    data-testid="gemini-ai-switch-tomorrow-btn"
                    onClick={() => setSelectedDay((d) => d + 1)}
                    className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-[var(--ux-surface)]/80 hover:border-indigo-400 px-2.5 py-0.5 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300 cursor-pointer"
                  >
                    Lập cho Ngày mai →
                  </button>
                )}
              </div>
              {aiAuth.activeMode !== 'locked' && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer select-none text-[11px] text-[var(--ux-ink-2)]">
                  <input
                    type="checkbox"
                    checked={aiAutoApply}
                    onChange={(e) => setAiAutoApply(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  <span>Tự điền thẳng vào lịch</span>
                </label>
              )}
            </div>

            <GeminiAiAuthGate
              auth={aiAuth}
              onAuthChange={(next) => {
                setAiAuth(next);
                if (next.activeMode !== 'locked') setAiError(null);
              }}
              onNotifyError={(msg) => {
                if (msg) setAiError(msg);
              }}
            />

            {aiAuth.activeMode !== 'locked' && (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleRunGeminiCoach(
                      undefined,
                      db.blocks.filter((b) => b.dayOffset === selectedDay && b.provider === 'chronos').length === 0
                        ? 'replace_day'
                        : 'append'
                    );
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    data-testid="gemini-ai-prompt-input"
                    value={aiPrompt}
                    onChange={(e) => setAiPrompt(e.target.value)}
                    placeholder="Vd: Code API thanh toán 2 tiếng buổi sáng, họp team 14h 30p, đọc sách & tập gym 17h30..."
                    className="flex-1 min-w-0 rounded-lg border border-indigo-400/35 bg-[var(--ux-surface)] px-3 py-2 text-xs outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    data-testid="gemini-ai-submit-btn"
                    disabled={aiLoading}
                    className="shrink-0 min-h-[36px] rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 px-4 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    {aiLoading ? 'Đang tạo lịch...' : 'Lập & Điền Lịch'}
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-[var(--ux-ink-3)] mr-0.5">Chọn nhanh:</span>
                  {activeAiPresets.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      disabled={aiLoading}
                      onClick={() => {
                        setAiPrompt(preset.prompt);
                        void handleRunGeminiCoach(preset.prompt, preset.mode);
                      }}
                      className="rounded-lg border border-indigo-400/30 bg-[var(--ux-surface)]/80 hover:border-indigo-400 px-2.5 py-1 text-[11px] font-medium text-[var(--ux-ink)] disabled:opacity-50 cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {/* Gemini AI Coach & Auto-Fill Result Banner */}
        {(aiCoachResult || aiError) && (
          <div
            data-testid="gemini-ai-result"
            className="rounded-xl border border-indigo-400/35 bg-indigo-500/10 p-3.5 text-xs space-y-2.5"
          >
            <div className="flex items-start justify-between gap-2">
              {aiError ? (
                <p className="text-amber-700 dark:text-amber-300 min-w-0 break-all sm:break-words">
                  {aiError}
                </p>
              ) : aiCoachResult ? (
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-semibold text-indigo-900 dark:text-indigo-200">
                    <span>
                      Gemini AI · {aiCoachResult.headline} ({aiCoachResult.energyRiskLevel})
                    </span>
                    {aiAppliedCount > 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Đã tự điền {aiAppliedCount} khối vào lịch
                      </span>
                    )}
                    {aiCoachResult.authMode && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                          aiCoachResult.authMode === 'admin'
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                            : 'bg-indigo-500/15 border-indigo-400/40 text-indigo-700 dark:text-indigo-300'
                        }`}
                      >
                        {aiCoachResult.authMode === 'admin' ? 'Admin · Key máy chủ' : 'Key cá nhân'}
                      </span>
                    )}
                    {aiCoachResult.modelUsed && (
                      <span className="font-mono text-[10px] text-[var(--ux-ink-3)]">
                        {aiCoachResult.modelUsed}
                      </span>
                    )}
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-[var(--ux-ink-2)]">
                    {aiCoachResult.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setAiCoachResult(null);
                  setAiSuggestedBlocks([]);
                  setAiAppliedCount(0);
                  setAiError(null);
                }}
                aria-label="Đóng thông báo AI"
                className="text-[var(--ux-ink-3)] hover:text-[var(--ux-ink)] cursor-pointer shrink-0"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {aiSuggestedBlocks.length > 0 && (
              <div className="space-y-2 pt-2 border-t border-indigo-400/25">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
                  {aiSuggestedBlocks.map((b) => (
                    <div
                      key={b.id}
                      data-testid="gemini-ai-suggestion-item"
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface)]/85 px-2.5 py-1.5"
                    >
                      <span className="truncate font-medium text-[var(--ux-ink)] flex-1 min-w-0">
                        {b.title}
                      </span>
                      <span className="shrink-0 font-mono text-[10px] tabular-nums text-indigo-700 dark:text-indigo-300">
                        {formatMinToHHMM(b.startMin)}–{formatMinToHHMM(b.startMin + b.durationMin)}
                      </span>
                      <button
                        type="button"
                        data-testid="gemini-ai-remove-suggestion-btn"
                        aria-label={`Xóa đề xuất ${b.title}`}
                        title={`Xóa "${b.title}"`}
                        onClick={() => handleRemoveSuggestedBlock(b.id)}
                        className="shrink-0 rounded-md p-1 text-[var(--ux-ink-3)] hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const placed = applySuggestedBlocks(aiSuggestedBlocks, 'append');
                      if (placed.length > 0) setAiSuggestedBlocks(placed);
                    }}
                    className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer"
                  >
                    + Thêm vào lịch
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const placed = applySuggestedBlocks(aiSuggestedBlocks, 'replace_day');
                      if (placed.length > 0) setAiSuggestedBlocks(placed);
                    }}
                    className="rounded-lg border border-indigo-400/40 bg-[var(--ux-surface)] px-3 py-1.5 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 hover:border-indigo-400 cursor-pointer"
                  >
                    Thay lịch ngày này
                  </button>
                  <button
                    type="button"
                    data-testid="gemini-ai-remove-all-btn"
                    onClick={handleRemoveAllSuggestedBlocks}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-[var(--ux-surface)] px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:border-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    Xóa tất cả
                  </button>
                  {aiAppliedCount > 0 && undoStack.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        handleUndo();
                        setAiAppliedCount(0);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--ux-line)] px-2.5 py-1.5 text-[11px] font-medium text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] cursor-pointer"
                    >
                      <Undo2 className="h-3 w-3" />
                      Hoàn tác
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Split: Left Task Tray + Right Calendar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left Task Inbox & Sync Hub */}
        <div className="xl:col-span-3 space-y-4">
          <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-sans text-sm font-semibold text-[var(--ux-ink)]">
                  Kho Đầu Việc
                </h2>
                <p className="text-[11px] text-[var(--ux-ink-3)]">
                  Kéo vào lịch hoặc Xếp tự động
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenQuickCapture}
                className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[var(--ux-ink)] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Thêm</span>
              </button>
            </div>

            <div className="flex gap-1 border-b border-[var(--ux-line)] pb-2">
              {(
                [
                  { id: 'unscheduled', label: 'Chưa xếp' },
                  { id: 'mit', label: 'Top 3 MIT' },
                  { id: 'all', label: 'Tất cả' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setTrayFilter(tab.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    trayFilter === tab.id
                      ? 'bg-[var(--ux-ink)] text-[var(--ux-surface)]'
                      : 'text-[var(--ux-ink-2)] hover:bg-[var(--ux-surface-2)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {trayTasks.length === 0 ? (
                <div
                  data-testid="chronos-empty-tray"
                  className="rounded-xl border border-dashed border-[var(--ux-line-2)] p-4 text-center text-xs text-[var(--ux-ink-2)] space-y-2.5"
                >
                  {db.tasks.length === 0 ? (
                    <>
                      <p className="font-medium">Chưa có đầu việc nào.</p>
                      <p className="text-[11px] text-[var(--ux-ink-3)]">
                        Nhấp trực tiếp vào ô giờ trên lịch hoặc tạo đầu việc mới.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={onOpenQuickCapture}
                          className="inline-flex items-center gap-1 rounded-lg bg-[var(--ux-accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--ux-accent-ink)] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>Tạo đầu việc</span>
                        </button>
                        {onOpenGuide && (
                          <button
                            type="button"
                            onClick={onOpenGuide}
                            className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium cursor-pointer"
                          >
                            <span>Hướng dẫn</span>
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <span>Tất cả đầu việc đã được phân bổ khung giờ.</span>
                  )}
                </div>
              ) : (
                trayTasks.map((task) => {
                  const score = computeTaskPriorityScore(task);
                  const project = projectMap.get(task.projectId);
                  return (
                    <div
                      key={task.id}
                      draggable
                      onDragStart={(e) => {
                        const p: DragPayload = { kind: 'task', id: task.id };
                        setDragPayload(p);
                        e.dataTransfer.setData('application/json', JSON.stringify(p));
                      }}
                      className="group cursor-grab active:cursor-grabbing rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/75 p-2.5 hover:border-[var(--ux-accent)] transition-colors"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-xs font-medium leading-snug text-[var(--ux-ink)]">
                            {task.title}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[var(--ux-ink-3)]">
                            {project && <span className="truncate max-w-[90px]">{project.name}</span>}
                            <span className="font-mono tabular-nums">{formatDurationVi(task.estimatedMinutes)}</span>
                            <span className={task.cognitiveLoad === 'high' ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : ''}>
                              {task.cognitiveLoad === 'high' ? 'Cao' : task.cognitiveLoad === 'medium' ? 'TB' : 'Nhẹ'}
                            </span>
                          </div>
                        </div>
                        <span
                          className="shrink-0 font-mono text-[10px] tabular-nums font-semibold text-[var(--ux-accent)] bg-[var(--ux-accent-soft)] px-1.5 py-0.5 rounded-md"
                          title="Điểm ưu tiên (Eisenhower + Trí lực)"
                        >
                          {score}đ
                        </span>
                      </div>

                      <div className="mt-2 flex items-center justify-between gap-2 pt-1.5 border-t border-[var(--ux-line)]">
                        <button
                          type="button"
                          onClick={() => handleAutoPlaceTask(task)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ux-accent)] hover:underline cursor-pointer"
                        >
                          <ArrowLeftRight className="h-3 w-3" />
                          <span>Xếp khe tối ưu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onStartFocusTask(task.id, task.title, task.estimatedMinutes)}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ux-ink-2)] hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer"
                        >
                          <Play className="h-3 w-3" />
                          <span>Tập trung</span>
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Multi-Calendar Sync Hub */}
          <div className="ux-liquid-glass rounded-2xl p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <RefreshCw className="h-3.5 w-3.5 text-[var(--ux-ink-3)] shrink-0" />
                <h3 className="font-sans text-[11px] font-semibold uppercase tracking-wide text-[var(--ux-ink-2)] truncate">
                  Đồng bộ Lịch
                </h3>
              </div>
              <div className="flex items-center gap-1">
                <input
                  ref={icsInputRef}
                  type="file"
                  accept=".ics"
                  className="hidden"
                  onChange={handleImportIcs}
                />
                <button
                  type="button"
                  onClick={() => icsInputRef.current?.click()}
                  className="ux-liquid-pill inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium cursor-pointer"
                  title="Nhập sự kiện từ file .ics"
                >
                  <Upload className="h-3 w-3" />
                  <span>Nhập</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportIcs}
                  className="ux-liquid-pill inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-medium cursor-pointer"
                  title="Xuất file .ics"
                >
                  <Download className="h-3 w-3" />
                  <span>.ics</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {db.calendarAccounts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--ux-line-2)] p-2.5 text-[11px] text-[var(--ux-ink-3)] space-y-2">
                  <p>Hỗ trợ nhập .ics giữ nguyên ngày thực tế hoặc thêm nguồn lịch thủ công.</p>
                  <button
                    type="button"
                    onClick={() => setAddingAccount((v) => !v)}
                    className="ux-liquid-pill inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--ux-ink)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Thêm nguồn lịch</span>
                  </button>
                </div>
              ) : (
                <>
                  {db.calendarAccounts.map((acc) => (
                    <label
                      key={acc.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--ux-line)] px-2.5 py-2 text-xs cursor-pointer hover:bg-[var(--ux-surface-2)]/60"
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-medium truncate">{acc.label}</div>
                        <div className="text-[10px] font-mono text-[var(--ux-ink-3)] truncate">{acc.email}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={acc.enabled}
                        onChange={() =>
                          onUpdateDb((prev) => ({
                            ...prev,
                            calendarAccounts: prev.calendarAccounts.map((c) =>
                              c.id === acc.id ? { ...c, enabled: !c.enabled, lastSyncedAt: new Date().toISOString() } : c
                            ),
                          }))
                        }
                        className="rounded border-slate-300 accent-[var(--ux-accent)]"
                      />
                    </label>
                  ))}
                  <button
                    type="button"
                    onClick={() => setAddingAccount((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--ux-accent)] hover:underline cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Thêm nguồn khác</span>
                  </button>
                </>
              )}

              {addingAccount && (
                <form
                  onSubmit={handleAddCalendarAccount}
                  className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface)]/80 p-2.5 space-y-2"
                >
                  <select
                    value={newAccProvider}
                    onChange={(e) => setNewAccProvider(e.target.value as 'google' | 'outlook' | 'apple')}
                    className="w-full rounded-md border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2 py-1 text-xs"
                  >
                    <option value="google">Google Calendar</option>
                    <option value="outlook">Outlook / Microsoft 365</option>
                    <option value="apple">Apple iCloud Calendar</option>
                  </select>
                  <input
                    type="text"
                    value={newAccLabel}
                    onChange={(e) => setNewAccLabel(e.target.value)}
                    placeholder="Tên hiển thị..."
                    className="w-full rounded-md border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2 py-1 text-xs"
                  />
                  <input
                    type="email"
                    value={newAccEmail}
                    onChange={(e) => setNewAccEmail(e.target.value)}
                    placeholder="Email tài khoản..."
                    className="w-full rounded-md border border-[var(--ux-line-2)] bg-[var(--ux-surface)] px-2 py-1 text-xs"
                  />
                  <div className="flex justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setAddingAccount(false)}
                      className="rounded-md border border-[var(--ux-line-2)] px-2 py-1 text-[11px] cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="rounded-md bg-[var(--ux-accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--ux-accent-ink)] cursor-pointer"
                    >
                      Lưu
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Right Interactive Calendar Card */}
        <div className="xl:col-span-9 ux-liquid-glass rounded-2xl overflow-hidden">
          {/* Energy Zone Legend Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ux-line)] px-4 py-2.5 text-[11px] text-[var(--ux-ink-2)]">
            <div className="flex flex-wrap items-center gap-3.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-emerald-500/30 border border-emerald-500/60" />
                <span>Đỉnh cao ({formatMinToHHMM(db.energyProfile.peakStartMin)}–{formatMinToHHMM(db.energyProfile.peakEndMin)})</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-500/25 border border-amber-500/50" />
                <span>Trũng ({formatMinToHHMM(db.energyProfile.troughStartMin)}–{formatMinToHHMM(db.energyProfile.troughEndMin)})</span>
              </span>
              {protectLunch && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-xs bg-slate-400/25 border border-slate-400/50" />
                  <span>Nghỉ trưa ({formatMinToHHMM(lunchStartMin)}–{formatMinToHHMM(lunchEndMin)})</span>
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openCreateBlockModal(selectedDay, 9 * 60)}
                className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-[var(--ux-ink)] cursor-pointer"
              >
                <Plus className="h-3 w-3 text-[var(--ux-accent)]" />
                <span>Tạo khối giờ</span>
              </button>
              <span className="font-mono tabular-nums text-[var(--ux-ink-3)]">
                Shutdown {formatMinToHHMM(db.energyProfile.shutdownMin)}
              </span>
            </div>
          </div>

          {viewMode === 'month' ? (
            /* Month View (6x7 Monday-first grid) */
            <div className="p-3 space-y-2" data-testid="chronos-month-view">
              <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-mono uppercase text-[var(--ux-ink-3)] pb-1">
                {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((w) => (
                  <div key={w}>{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {monthGrid.cells.map((cell) => {
                  const cellBlocks = visibleBlocks
                    .filter((b) => b.dayOffset === cell.dayOffset)
                    .sort((a, b) => a.startMin - b.startMin);
                  const cap = computeDailyCapacity(cellBlocks, db.energyProfile);
                  return (
                    <div
                      key={cell.dateISO}
                      onClick={() => {
                        setSelectedDay(cell.dayOffset);
                        setViewMode('day');
                      }}
                      className={`group min-h-[96px] rounded-xl border p-1.5 cursor-pointer transition-all hover:border-[var(--ux-accent)] ${
                        cell.isToday
                          ? 'border-[var(--ux-accent)] bg-[var(--ux-accent-soft)]/50'
                          : cell.inCurrentMonth
                          ? 'border-[var(--ux-line)] bg-[var(--ux-surface)]/55'
                          : 'border-[var(--ux-line)]/50 opacity-45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span
                          className={`text-[11px] font-mono tabular-nums font-semibold ${
                            cell.isToday ? 'text-[var(--ux-accent)]' : 'text-[var(--ux-ink)]'
                          }`}
                        >
                          {cell.dayOfMonth}
                        </span>
                        <div className="flex items-center gap-1">
                          {cellBlocks.length > 0 && (
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                cap.isOverloaded
                                  ? 'bg-rose-500'
                                  : cap.loadPct >= 75
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              title={`Tải ngày: ${cap.loadPct}%`}
                            />
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCreateBlockModal(cell.dayOffset, 9 * 60);
                            }}
                            aria-label={`Thêm khối ngày ${cell.dateISO}`}
                            className="opacity-0 group-hover:opacity-100 rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                      <div className="space-y-0.5">
                        {cellBlocks.slice(0, 3).map((b) => (
                          <div
                            key={b.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              openEditBlockModal(b);
                            }}
                            className={`rounded px-1 py-0.5 text-[10px] truncate font-medium ${
                              b.completed
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 line-through'
                                : b.flexType === 'meeting' || b.flexType === 'external'
                                ? 'bg-slate-500/15 text-[var(--ux-ink)]'
                                : b.flexType === 'hard'
                                ? 'bg-rose-500/15 text-rose-800 dark:text-rose-200'
                                : 'bg-sky-500/15 text-sky-800 dark:text-sky-200'
                            }`}
                          >
                            <span className="font-mono opacity-75 mr-1">{formatMinToHHMM(b.startMin)}</span>
                            {b.title}
                          </div>
                        ))}
                        {cellBlocks.length > 3 && (
                          <div className="text-[10px] font-mono text-[var(--ux-ink-3)] px-1">
                            +{cellBlocks.length - 3} khác
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Day / 5-Day / 7-Day Timeline Grid */
            <div className="overflow-x-auto">
              <div
                className={
                  viewMode === 'week7'
                    ? 'min-w-[920px]'
                    : viewMode === 'workweek'
                    ? 'min-w-[720px]'
                    : 'min-w-full'
                }
              >
                {/* Column Day Headers + Daily Capacity Bar */}
                <div
                  className="grid border-b border-[var(--ux-line)] bg-[var(--ux-surface)]/45"
                  style={{ gridTemplateColumns: `56px repeat(${daysToRender.length}, minmax(0, 1fr))` }}
                >
                  <div className="px-2 py-2.5 text-[10px] font-mono text-[var(--ux-ink-3)] text-right flex items-center justify-end">
                    GMT+7
                  </div>
                  {daysToRender.map((dayOffset) => {
                    const iso = addDaysToISO(db.baseDateISO, dayOffset);
                    const isTodayCol = iso === todayISO;
                    const info = formatDayHeader(db.baseDateISO, dayOffset);
                    const dayBlocks = visibleBlocks.filter((b) => b.dayOffset === dayOffset);
                    const cap = computeDailyCapacity(dayBlocks, db.energyProfile);
                    const barColor = cap.isOverloaded
                      ? 'bg-rose-500'
                      : cap.loadPct >= 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-500';
                    return (
                      <div
                        key={dayOffset}
                        className={`border-l border-[var(--ux-line)] px-2.5 py-2 space-y-1.5 ${
                          isTodayCol ? 'bg-[var(--ux-accent-soft)]/35' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <div className={`text-xs font-semibold truncate ${isTodayCol ? 'text-[var(--ux-accent)]' : ''}`}>
                            {info.weekday}{' '}
                            <span className="font-mono tabular-nums font-normal text-[var(--ux-ink-3)]">
                              {info.dateStr}
                            </span>
                          </div>
                          <span
                            className={`font-mono text-[10px] tabular-nums shrink-0 ${
                              cap.isOverloaded ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-[var(--ux-ink-3)]'
                            }`}
                          >
                            {formatDurationVi(cap.totalMinutes)} ({cap.loadPct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-black/8 dark:bg-white/10 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                            style={{ width: `${Math.min(100, cap.loadPct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Scrollable Timeline Canvas (06:00–23:00) */}
                <div ref={timelineScrollRef} className="relative max-h-[680px] overflow-y-auto">
                  <div
                    className="grid relative"
                    style={{
                      gridTemplateColumns: `56px repeat(${daysToRender.length}, minmax(0, 1fr))`,
                      height: `${gridHeightPx}px`,
                    }}
                  >
                    {/* Hour Labels Column */}
                    <div className="relative select-none bg-[var(--ux-surface)]/25">
                      {Array.from({ length: totalHoursCount }).map((_, idx) => {
                        const hour = START_HOUR + idx;
                        return (
                          <div
                            key={hour}
                            style={{ height: `${HOUR_HEIGHT_PX}px` }}
                            className="border-b border-[var(--ux-line)] pr-2 pt-1 text-right font-mono text-[10px] tabular-nums text-[var(--ux-ink-3)]"
                          >
                            {String(hour).padStart(2, '0')}:00
                          </div>
                        );
                      })}
                    </div>

                    {/* Day Columns */}
                    {daysToRender.map((dayOffset) => {
                      const iso = addDaysToISO(db.baseDateISO, dayOffset);
                      const isTodayCol = iso === todayISO;
                      const dayBlocks = visibleBlocks
                        .filter((b) => b.dayOffset === dayOffset)
                        .map((b) =>
                          resizePreview && resizePreview.blockId === b.id
                            ? { ...b, durationMin: resizePreview.durationMin }
                            : b
                        );
                      const positioned = computeOverlapLayout(dayBlocks);

                      return (
                        <div
                          key={dayOffset}
                          className="relative border-l border-[var(--ux-line)]"
                        >
                          {/* Biological Energy Zone Shading */}
                          <div
                            className="pointer-events-none absolute inset-x-0 bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08] border-y border-emerald-500/20"
                            style={{ top: `${peakTopPx}px`, height: `${peakHeightPx}px` }}
                          />
                          <div
                            className="pointer-events-none absolute inset-x-0 bg-amber-500/[0.06] dark:bg-amber-400/[0.08] border-y border-amber-500/20"
                            style={{ top: `${troughTopPx}px`, height: `${troughHeightPx}px` }}
                          />
                          {protectLunch && (
                            <div
                              className="pointer-events-none absolute inset-x-0 bg-slate-500/[0.07] dark:bg-slate-400/[0.09] border-y border-dashed border-slate-400/35 flex items-center justify-end pr-2"
                              style={{ top: `${lunchTopPx}px`, height: `${lunchHeightPx}px` }}
                            >
                              <span className="text-[9px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)]">
                                Giờ nghỉ trưa
                              </span>
                            </div>
                          )}

                          {/* Shutdown dashed horizontal marker */}
                          <div
                            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-rose-400/50 z-[5]"
                            style={{ top: `${shutdownTopPx}px` }}
                          />

                          {/* Live Current-Time red indicator line */}
                          {isTodayCol && showNowLine && (
                            <div
                              data-testid="chronos-now-line"
                              className="pointer-events-none absolute inset-x-0 z-30 flex items-center"
                              style={{ top: `${nowLineTopPx}px` }}
                            >
                              <span className="w-2.5 h-2.5 -ml-1.5 rounded-full bg-rose-500 shadow-sm shrink-0" />
                              <span className="flex-1 h-[2px] bg-rose-500/90" />
                            </div>
                          )}

                          {/* 30-Minute Clickable + Droppable Slots */}
                          {Array.from({ length: totalHoursCount * 2 }).map((_, slotIdx) => {
                            const slotStartMin = START_HOUR * 60 + slotIdx * 30;
                            const isHovered =
                              hoverSlot?.dayOffset === dayOffset && hoverSlot?.startMin === slotStartMin;
                            return (
                              <div
                                key={slotStartMin}
                                data-testid={`chronos-slot-${dayOffset}-${slotStartMin}`}
                                style={{ height: `${HOUR_HEIGHT_PX / 2}px` }}
                                onClick={() => openCreateBlockModal(dayOffset, slotStartMin)}
                                onDragOver={(e) => {
                                  e.preventDefault();
                                  setHoverSlot({ dayOffset, startMin: slotStartMin });
                                }}
                                onDragLeave={() => {
                                  if (
                                    hoverSlot?.dayOffset === dayOffset &&
                                    hoverSlot?.startMin === slotStartMin
                                  ) {
                                    setHoverSlot(null);
                                  }
                                }}
                                onDrop={(e) => handleDropOnSlot(dayOffset, slotStartMin, e)}
                                className={`border-b ${
                                  slotIdx % 2 === 1
                                    ? 'border-[var(--ux-line)]'
                                    : 'border-[var(--ux-line)]/60 border-dashed'
                                } cursor-pointer hover:bg-[var(--ux-accent)]/[0.06] transition-colors ${
                                  isHovered ? 'bg-sky-500/20' : ''
                                }`}
                              />
                            );
                          })}

                          {/* Positioned Time Blocks with side-by-side overlap layout */}
                          {positioned.map(({ block, columnIndex, totalColumns }) => {
                            const topPx = ((block.startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT_PX;
                            const heightPx = Math.max(28, (block.durationMin / 60) * HOUR_HEIGHT_PX - 3);
                            const isSoft = block.flexType === 'soft';
                            const isMeeting = block.flexType === 'meeting' || block.flexType === 'external';
                            const isCompact = heightPx < 60;

                            const cardStyle = block.completed
                              ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-950 dark:text-emerald-100 opacity-80'
                              : isMeeting
                              ? 'border-slate-400/45 bg-slate-500/15 dark:bg-slate-700/75 text-[var(--ux-ink)]'
                              : isSoft
                              ? 'border-sky-400/50 bg-sky-500/15 dark:bg-sky-900/65 text-[var(--ux-ink)]'
                              : 'border-rose-400/55 bg-rose-500/15 dark:bg-rose-900/65 text-[var(--ux-ink)]';

                            const widthPct = 100 / totalColumns;
                            const leftPct = columnIndex * widthPct;

                            return (
                              <div
                                key={block.id}
                                data-testid={`chronos-block-${block.id}`}
                                draggable={block.provider === 'chronos' && resizePreview?.blockId !== block.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditBlockModal(block);
                                }}
                                onDragStart={(e) => {
                                  const p: DragPayload = { kind: 'block', id: block.id };
                                  setDragPayload(p);
                                  e.dataTransfer.setData('application/json', JSON.stringify(p));
                                }}
                                style={{
                                  top: `${topPx + 1}px`,
                                  height: `${heightPx}px`,
                                  left: `calc(${leftPct}% + 3px)`,
                                  width: `calc(${widthPct}% - 6px)`,
                                }}
                                className={`group absolute z-10 rounded-lg border ${
                                  isCompact ? 'px-2 py-0.5' : 'px-2.5 py-1.5'
                                } flex flex-col justify-between overflow-hidden shadow-xs transition-shadow hover:z-20 hover:shadow-md cursor-pointer ${cardStyle}`}
                              >
                                <div className="flex items-start justify-between gap-1 min-w-0">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1 text-[10px] font-mono tabular-nums text-[var(--ux-ink-2)]">
                                      <span className="truncate">
                                        {formatMinToHHMM(block.startMin)}–{formatMinToHHMM(block.startMin + block.durationMin)}
                                      </span>
                                      {block.recurrence && block.recurrence !== 'none' && (
                                        <Repeat className="h-2.5 w-2.5 shrink-0 text-[var(--ux-accent)]" />
                                      )}
                                      {!isCompact && (
                                        <>
                                          <span>·</span>
                                          <span className="shrink-0">
                                            {block.provider !== 'chronos'
                                              ? block.provider.toUpperCase()
                                              : isSoft
                                              ? 'Mềm'
                                              : block.flexType === 'hard'
                                              ? 'Cứng'
                                              : 'Họp'}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <div
                                      className={`text-xs font-semibold leading-tight truncate ${
                                        block.completed ? 'line-through' : ''
                                      }`}
                                    >
                                      {block.title}
                                    </div>
                                  </div>

                                  <div
                                    className="flex items-center gap-0.5 shrink-0"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <button
                                      type="button"
                                      onClick={() => handleCompleteBlock(block)}
                                      className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                      title="Đánh dấu hoàn thành"
                                      aria-label="Đánh dấu hoàn thành"
                                    >
                                      <CheckCircle2
                                        className={`h-3 w-3 ${
                                          block.completed ? 'text-emerald-600' : 'text-[var(--ux-ink-3)]'
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                {!isCompact && (
                                  <div
                                    className="flex items-center justify-between gap-1 pt-0.5 opacity-80 group-hover:opacity-100"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <div className="flex items-center gap-0.5">
                                      {block.provider === 'chronos' && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => handleToggleBlockLock(block.id)}
                                            className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                            title={isSoft ? 'Khóa thành Hard-block' : 'Chuyển sang Soft-block'}
                                          >
                                            {isSoft ? (
                                              <Unlock className="h-3 w-3 text-sky-600 dark:text-sky-400" />
                                            ) : (
                                              <Lock className="h-3 w-3 text-rose-600 dark:text-rose-400" />
                                            )}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onStartFocusTask(block.taskId, block.title, block.durationMin)
                                            }
                                            className="rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                            title="Vào Deep Work Studio"
                                          >
                                            <Play className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                                          </button>
                                        </>
                                      )}
                                    </div>

                                    {block.provider === 'chronos' && (
                                      <div className="flex items-center gap-0.5 font-mono text-[10px]">
                                        <button
                                          type="button"
                                          onClick={() => handleResizeBlock(block.id, -15)}
                                          className="rounded px-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                          title="Giảm 15p"
                                        >
                                          -15
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleResizeBlock(block.id, 15)}
                                          className="rounded px-1 hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                                          title="Tăng 15p"
                                        >
                                          +15
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteBlock(block.id, false)}
                                          className="rounded p-0.5 text-[var(--ux-ink-3)] hover:text-rose-500 cursor-pointer"
                                          title="Xóa khối"
                                        >
                                          <Trash2 className="h-3 w-3" />
                                        </button>
                                      </div>
                                    )}
                                  </div>
                                )}

                                {/* Pointer drag-to-resize bottom handle (Desktop + Touch) */}
                                {block.provider === 'chronos' && (
                                  <div
                                    draggable={false}
                                    onPointerDown={(e) => handleResizePointerDown(block, e)}
                                    onPointerMove={handleResizePointerMove}
                                    onPointerUp={handleResizePointerUp}
                                    onClick={(e) => e.stopPropagation()}
                                    title="Kéo xuống/lên để đổi thời lượng (bước 15p)"
                                    className="absolute inset-x-0 bottom-0 h-2 cursor-ns-resize touch-none flex items-center justify-center opacity-0 group-hover:opacity-100"
                                  >
                                    <span className="w-8 h-[3px] rounded-full bg-current opacity-40" />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create / Edit TimeBlock Modal (Apple Liquid Glass) */}
      {blockModal && (
        <div
          className="ux-modal-backdrop fixed inset-0 z-50 bg-[#060C0A]/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBlockModal(null);
          }}
        >
          <form
            data-testid="chronos-block-modal"
            onSubmit={handleSaveBlockModal}
            className="ux-modal-pop ux-liquid-glass-strong w-full max-w-md rounded-2xl p-4 sm:p-5 space-y-3.5 text-xs text-[var(--ux-ink)]"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--ux-accent)]" />
                <h3 className="font-display text-base font-semibold">
                  {blockModal.mode === 'create' ? 'Tạo Khối Giờ Mới' : 'Chỉnh Sửa Khối Giờ'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBlockModal(null)}
                aria-label="Đóng"
                className="p-1 rounded-lg hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                Tiêu đề khối
              </label>
              <input
                type="text"
                autoFocus
                data-testid="chronos-block-title-input"
                value={blockModal.title}
                onChange={(e) => setBlockModal((m) => (m ? { ...m, title: e.target.value } : m))}
                placeholder="VD: Thiết kế API, Họp Sprint, Đọc tài liệu..."
                className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--ux-accent)]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Ngày
                </label>
                <input
                  type="date"
                  value={addDaysToISO(db.baseDateISO, blockModal.dayOffset)}
                  onChange={(e) => {
                    const nextOffset = getDateOffsetFromBase(db.baseDateISO, e.target.value);
                    setBlockModal((m) => (m ? { ...m, dayOffset: nextOffset } : m));
                  }}
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Giờ bắt đầu
                </label>
                <input
                  type="time"
                  data-testid="chronos-block-start-input"
                  value={blockModal.startTime}
                  onChange={(e) => setBlockModal((m) => (m ? { ...m, startTime: e.target.value } : m))}
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-medium text-[var(--ux-ink-2)]">
                  Thời lượng: <strong className="font-mono">{formatDurationVi(blockModal.durationMin)}</strong>
                </label>
                <input
                  type="number"
                  min={15}
                  max={360}
                  step={15}
                  value={blockModal.durationMin}
                  onChange={(e) =>
                    setBlockModal((m) =>
                      m ? { ...m, durationMin: Math.max(15, Number(e.target.value) || 30) } : m
                    )
                  }
                  className="w-20 rounded-lg border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2 py-0.5 font-mono text-xs text-right"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {DURATION_CHIPS.map((dur) => (
                  <button
                    key={dur}
                    type="button"
                    onClick={() => setBlockModal((m) => (m ? { ...m, durationMin: dur } : m))}
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] border cursor-pointer ${
                      blockModal.durationMin === dur
                        ? 'bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] border-[var(--ux-accent)] font-bold'
                        : 'border-[var(--ux-line)] text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)]'
                    }`}
                  >
                    {formatDurationVi(dur)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Loại khối
                </label>
                <select
                  value={blockModal.flexType}
                  onChange={(e) =>
                    setBlockModal((m) => (m ? { ...m, flexType: e.target.value as BlockFlexType } : m))
                  }
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 text-xs"
                >
                  <option value="soft">Mềm (Tự dời lịch)</option>
                  <option value="hard">Cứng (Cố định)</option>
                  <option value="meeting">Cuộc họp</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Mức trí lực
                </label>
                <select
                  value={blockModal.cognitiveLoad}
                  onChange={(e) =>
                    setBlockModal((m) =>
                      m ? { ...m, cognitiveLoad: e.target.value as CognitiveLoad } : m
                    )
                  }
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 text-xs"
                >
                  <option value="high">Cao (Deep Work)</option>
                  <option value="medium">Trung bình</option>
                  <option value="low">Nhẹ (Shallow)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Lặp lại
                </label>
                <select
                  data-testid="chronos-block-recurrence-select"
                  value={blockModal.recurrence}
                  disabled={blockModal.mode === 'edit'}
                  onChange={(e) =>
                    setBlockModal((m) =>
                      m ? { ...m, recurrence: e.target.value as BlockRecurrence } : m
                    )
                  }
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 text-xs disabled:opacity-60"
                >
                  {(Object.keys(RECURRENCE_LABELS) as BlockRecurrence[]).map((r) => (
                    <option key={r} value={r}>
                      {RECURRENCE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                  Deadline cứng (tùy chọn)
                </label>
                <input
                  type="time"
                  value={blockModal.hardDeadlineTime}
                  onChange={(e) =>
                    setBlockModal((m) => (m ? { ...m, hardDeadlineTime: e.target.value } : m))
                  }
                  className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-2.5 py-1.5 font-mono text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[var(--ux-ink-2)] mb-1">
                Ghi chú
              </label>
              <textarea
                rows={2}
                value={blockModal.notes}
                onChange={(e) => setBlockModal((m) => (m ? { ...m, notes: e.target.value } : m))}
                placeholder="Mục tiêu cụ thể, link tài liệu..."
                className="w-full rounded-xl border border-[var(--ux-line-2)] bg-[var(--ux-surface)]/90 px-3 py-1.5 text-xs resize-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--ux-line)]">
              {blockModal.mode === 'edit' && blockModal.blockId ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="chronos-block-delete-btn"
                    onClick={() => handleDeleteBlock(blockModal.blockId!, false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/40 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span>Xóa</span>
                  </button>
                  {blockModal.recurrenceSeriesId && (
                    <button
                      type="button"
                      onClick={() => handleDeleteBlock(blockModal.blockId!, true)}
                      className="rounded-lg border border-rose-400/40 px-2 py-1.5 text-[10px] font-semibold text-rose-600 dark:text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                    >
                      Xóa chuỗi
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleDuplicateFromModal}
                    className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium cursor-pointer"
                    title="Nhân bản khối"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBlockModal(null);
                      onStartFocusTask(blockModal.taskId, blockModal.title, blockModal.durationMin);
                    }}
                    className="ux-liquid-pill inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 cursor-pointer"
                    title="Vào Deep Work Studio"
                  >
                    <Play className="h-3 w-3" />
                  </button>
                </div>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBlockModal(null)}
                  className="ux-liquid-pill rounded-xl px-3 py-1.5 text-xs font-medium cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  data-testid="chronos-block-save-btn"
                  className="rounded-xl bg-[var(--ux-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--ux-accent-ink)] hover:opacity-90 cursor-pointer"
                >
                  {blockModal.mode === 'create' ? 'Tạo khối' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
