import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  Eye,
  Flame,
  FolderOpen,
  Ghost,
  Library,
  Lock,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Save,
  Trash2,
  Volume2,
  VolumeX,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import titleBgImage from '../assets/images/thanh_minh_title_bg_1795572384085.webp';
import { ThemeMode } from '../utils/portfolioLogic.ts';
import { ThanhMinhAudioEngine } from '../utils/thanhMinhAudio.ts';
import { ThanhMinhCanvasRenderer } from '../utils/thanhMinhCanvas.ts';
import {
  answerInterrogationStep,
  createInitialThanhMinhState,
  deleteThanhMinhSave,
  EndingId,
  findNearbyHotspot,
  getCurrentObjectiveHint,
  getLatestThanhMinhSaveRecord,
  interactWithHotspot,
  INVENTORY_ITEMS,
  listThanhMinhSaveSummaries,
  loadThanhMinhFromStorage,
  type PianoNoteId,
  pressPianoKey,
  saveThanhMinhToStorage,
  SCENE_META,
  setCipherDigit,
  setInfirmaryClock,
  setRadioFrequency,
  STORY_LORE_ENTRIES,
  submitWuxingElement,
  swapBookshelfSlots,
  swapPuppetSlots,
  THANH_MINH_SAVE_SLOTS,
  type ThanhMinhSaveSlotId,
  type ThanhMinhSaveSummary,
  type ThanhMinhScreenMode,
  type ThanhMinhState,
  tickThanhMinhSimulation,
  toggleRealmShift,
  TRUTH_KEEPSAKES,
} from '../utils/thanhMinhEngine.ts';

const SAVE_SLOT_LABELS: Record<ThanhMinhSaveSlotId, string> = {
  auto: 'Tự Động Lưu',
  slot1: 'Bản Lưu 1',
  slot2: 'Bản Lưu 2',
  slot3: 'Bản Lưu 3',
};

function formatSaveTimestamp(ts: number): string {
  try {
    const d = new Date(ts);
    const time = d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
    const date = d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
    return `${time} · ${date}`;
  } catch {
    return '';
  }
}

interface ThanhMinhGameSectionProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onExitFullscreen?: () => void;
}

const CHARACTER_DOSSIER = [
  {
    name: 'Lâm Tĩnh (17 tuổi)',
    role: 'Học sinh nội trú',
    desc: 'Xuất thân từ gia đình trí thức bị quy là thành phần xấu. Vì sợ hãi, tự ti và ghen tị trong âm thầm mà trượt dài vào đêm phản bội năm 1967.',
  },
  {
    name: 'Thầy Trần Mặc (34 tuổi)',
    role: 'Giáo viên dạy Văn',
    desc: 'Lén lập nhóm đọc thơ cổ & văn học bị cấm, lặng lẽ che chở Lâm Tĩnh nhưng lại bị học trò nghi kỵ. Trước cơn cuồng nộ của sân trường vẫn giữ trọn lòng bao dung.',
  },
  {
    name: 'Tô Dao (17 tuổi)',
    role: 'Bạn thân nhất',
    desc: 'Thẳng thắn, nhân hậu. Đan dở chiếc khăn hoa mai cho sinh nhật bạn và âm thầm đốt trang sổ có tên Lâm Tĩnh trong phòng biệt giam để cứu cô.',
  },
  {
    name: 'Trương Vệ Quốc (18 tuổi)',
    role: 'Đội trưởng tự vệ',
    desc: 'Cuồng tín và tàn nhẫn. Dùng lệnh bắt cha mẹ giả để bẫy Lâm Tĩnh phản bội thầy bạn, trước khi trở thành oan hồn bị treo ngược nơi cột cờ.',
  },
  {
    name: 'Tô Viễn (1986)',
    role: 'Em trai Tô Dao',
    desc: 'Hai mươi năm sau biến cố, anh vẫn lên đỉnh Cô Sơn dâng hoa cúc trắng mỗi tiết Thanh Minh, tìm trang sự thật cuối cùng minh oan cho chị và Thầy Trần.',
  },
] as const;

const BANNED_BOOKS: readonly { id: number; roman: string; title: string; spineTone: string }[] = [
  { id: 0, roman: 'I', title: 'Truyện Kiều (Bản in 1958)', spineTone: 'border-red-800/60 bg-red-950/40' },
  { id: 1, roman: 'II', title: 'Tập Thơ Tagore (Bản dịch tay)', spineTone: 'border-sky-800/60 bg-sky-950/40' },
  { id: 2, roman: 'III', title: 'Nhật Ký Mưa Cô Sơn (1966)', spineTone: 'border-amber-700/60 bg-amber-950/40' },
];

const PIANO_KEYS: readonly { note: PianoNoteId; label: string; freq: number }[] = [
  { note: 'Do', label: 'Đồ', freq: 261.63 },
  { note: 'Re', label: 'Rê', freq: 293.66 },
  { note: 'Mi', label: 'Mi', freq: 329.63 },
  { note: 'Sol', label: 'Sol', freq: 392.0 },
  { note: 'La', label: 'La', freq: 440.0 },
];

const PUPPET_SCENES: readonly { id: number; roman: string; title: string; detail: string }[] = [
  {
    id: 0,
    roman: 'I',
    title: 'Lời Thì Thầm Ngoài Khe Cửa',
    detail: 'Lâm Tĩnh nghe lén Thầy Trần chuẩn bị giấy trốn cho Tô Dao, rồi giao danh sách cho Trương Vệ Quốc.',
  },
  {
    id: 1,
    roman: 'II',
    title: 'Quỳ Trên Thủy Tinh Vỡ',
    detail: 'Thầy Trần Mặc bị lôi ra giữa sân trường đấu tố, máu nhuộm đỏ nền gạch mưa bão.',
  },
  {
    id: 2,
    roman: 'III',
    title: 'Ngọn Lửa Trong Biệt Giam',
    detail: 'Tô Dao bị bắt giam nhưng vẫn kịp đốt trang sổ có tên Lâm Tĩnh để cứu bạn.',
  },
  {
    id: 3,
    roman: 'IV',
    title: 'Cái Tát Trong Cơn Ám Ảnh',
    detail: 'Để che giấu sự hèn nhát của mình, Lâm Tĩnh hoảng loạn tát Thầy Trần trước đám đông.',
  },
];

const INTERROGATION_PROMPTS = [
  {
    step: 0,
    echo: 'Thầy Trần Mặc khẽ đặt cây bút máy xuống bàn: “Thầy biết em sợ hãi...”',
    question: 'Hồi I — Vì sao danh sách nhóm đọc sách bị cấm lại rơi vào tay đội tự vệ Trương Vệ Quốc?',
    honestLabel: 'Chính tôi đã lén giao nộp danh sách ấy vì sợ hãi và ghen tuông.',
    denialLabel: 'Tôi bị ép buộc! Hoàn cảnh lúc đó ai cũng làm vậy, không phải lỗi của tôi!',
  },
  {
    step: 1,
    echo: 'Tô Dao siết nhẹ chiếc khăn len hoa mai chưa đan xong: “Tĩnh, tớ chưa từng trách cậu...”',
    question: 'Hồi II — Khi Thầy Trần Mặc bị ép quỳ trên mảnh thủy tinh và Tô Dao bị tra tấn, ngươi đã đứng ở đâu?',
    honestLabel: 'Tôi đứng nhìn trong im lặng, tự dối lòng để trốn chạy khỏi tội lỗi.',
    denialLabel: 'Tôi cũng là nạn nhân của gia đình bị bắt bớ! Tôi vô can!',
  },
  {
    step: 2,
    echo: 'Tiếng chuông đồng Tháp Chuông Cô Sơn còn ngân vang giữa đêm mưa bão năm 1967...',
    question: 'Hồi III — Tờ giấy thông hành thầy Trần viết sẵn cho em, và ngọn lửa Tô Dao đốt sổ trong biệt giam — ngươi hiểu gì về họ?',
    honestLabel: 'Họ chưa từng phản bội tôi; chỉ có tôi nghi kỵ và đẩy họ xuống vực thẳm.',
    denialLabel: 'Nếu họ không che giấu bí mật trong văn phòng, bi kịch đã không xảy ra.',
  },
  {
    step: 3,
    echo: 'Tô Viễn (1986) lặng lẽ mở cuốn sổ còn thiếu trang cuối dưới ánh bình minh xa xăm...',
    question: 'Hồi IV — Khi đứng trên đống đổ nát Cô Sơn năm 1986, sự thật cuối cùng ngươi chọn đối diện là gì?',
    honestLabel: 'Tôi thừa nhận tội phản bội thầy và bạn. Xin đừng xóa nhòa nỗi oan của họ thêm nữa.',
    denialLabel: 'Hãy cho tôi quên hết đêm mưa này và quay lại Lớp 12B như chưa từng có gì xảy ra.',
  },
] as const;

function getEndingInfo(ending: EndingId): {
  tag: string;
  title: string;
  summary: string;
  epilogue: string;
  accentClass: string;
} {
  switch (ending) {
    case 'ending_4_dawn_coson':
      return {
        tag: 'TRUE ENDING · BÌNH MINH CÔ SƠN (4/4)',
        title: 'Bình Minh Cô Sơn — Minh Oan Năm 1986',
        summary:
          'Bạn đã thu thập trọn vẹn 100% Kỷ vật Sự Thật, giải mã tần số bí mật 109.2 MHz, giữ vững tỉnh táo và thẳng thắn đối diện tội lỗi.',
        epilogue:
          'Trong ánh nắng sớm, linh hồn Thầy Trần Mặc và Tô Dao hiền hòa khoác lên vai Lâm Tĩnh chiếc áo đồng phục cũ. Năm 1986, em trai Tô Dao lên đống đổ nát Cô Sơn tìm thấy cuốn sổ ghi sự thật, minh oan cho thầy và chị.',
        accentClass: 'text-amber-300 border-amber-500/40 bg-amber-950/35',
      };
    case 'ending_3_late_qingming':
      return {
        tag: 'NORMAL ENDING · TIẾT THANH MINH MUỘN (3/4)',
        title: 'Tiết Thanh Minh Muộn',
        summary:
          'Bạn dám nhận tội trước phiên tòa linh hồn nhưng vẫn còn bỏ lỡ kỷ vật sự thật hoặc chưa giải mã tần số bí mật 109.2 MHz ở Hồi 3.',
        epilogue:
          'Sương mù dần tan lúc bình minh. Trước hai ngôi mộ đất vô danh trong rừng thông sau núi, Lâm Tĩnh đốt xấp vàng mã tạ lỗi rồi lặng lẽ tan biến vào nắng sớm.',
        accentClass: 'text-sky-300 border-sky-500/40 bg-sky-950/35',
      };
    case 'ending_2_ashes':
      return {
        tag: 'BAD ENDING · TRO TÀN HÈN NHÁT (2/4)',
        title: 'Tro Tàn Hèn Nhát',
        summary:
          'Bạn nhận tội nhưng mảnh ký ức quá rời rạc (<50% kỷ vật) hoặc tâm trí đã sụp đổ quá nhiều lần trước Vong hồn.',
        epilogue:
          'Không đủ can đảm sống tiếp với sự thật, linh hồn Lâm Tĩnh tự thiêu rụi cùng ngôi trường hoang tàn, để lại những tiếng khóc oán hận vọng mãi trong tro tàn.',
        accentClass: 'text-orange-300 border-orange-500/40 bg-orange-950/35',
      };
    default:
      return {
        tag: 'BAD ENDING · KẺ VÔ CAN (1/4)',
        title: 'Kẻ Vô Can — Vòng Lặp Vô Tận',
        summary:
          'Bạn đã chọn chối bỏ tội lỗi và đổ thừa cho hoàn cảnh trong Phòng Thẩm Vấn Cuối Cùng.',
        epilogue:
          'Bóng ma đối diện mỉm cười lạnh lẽo. Mọi cánh cửa biến mất, tiếng còi báo động hú vang... Vòng lặp đêm mưa bão 1967 lại khởi động từ Lớp học 12B.',
        accentClass: 'text-rose-300 border-rose-500/40 bg-rose-950/35',
      };
  }
}

export function ThanhMinhGameSection({
  isFullscreen = false,
  onToggleFullscreen,
  onExitFullscreen,
}: ThanhMinhGameSectionProps) {
  const [screenMode, setScreenMode] = useState<ThanhMinhScreenMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return 'playing';
    }
    return 'title';
  });
  const [hudState, setHudState] = useState<ThanhMinhState>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1' && params.get('new') !== '1') {
        const latest = getLatestThanhMinhSaveRecord();
        if (latest) return latest.state;
      }
    }
    return createInitialThanhMinhState(1);
  });
  const [muted, setMuted] = useState(false);
  const [selectedPuppetSlot, setSelectedPuppetSlot] = useState<number | null>(null);
  const [selectedBookSlot, setSelectedBookSlot] = useState<number | null>(null);
  const [showDossier, setShowDossier] = useState(false);
  const [showObjectiveHint, setShowObjectiveHint] = useState(false);
  const [journalTab, setJournalTab] = useState<'keepsakes' | 'lore'>('keepsakes');
  const [saveSummaries, setSaveSummaries] = useState<
    Partial<Record<ThanhMinhSaveSlotId, ThanhMinhSaveSummary>>
  >(() => listThanhMinhSaveSummaries());
  const [activeSaveSlot, setActiveSaveSlot] = useState<ThanhMinhSaveSlotId>(() => {
    const latest = getLatestThanhMinhSaveRecord();
    return latest && latest.slotId !== 'auto' ? latest.slotId : 'slot1';
  });
  const [saveToastText, setSaveToastText] = useState<string | null>(null);
  const [showTitleSaves, setShowTitleSaves] = useState(false);
  const [showPauseSaves, setShowPauseSaves] = useState(false);

  const stateRef = useRef<ThanhMinhState>(hudState);
  const lastHudSyncRef = useRef<number>(0);
  const screenModeRef = useRef<ThanhMinhScreenMode>(screenMode);
  const saveToastTimerRef = useRef<number | null>(null);
  const milestoneAutoSaveReadyRef = useRef<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<ThanhMinhAudioEngine | null>(null);
  const rendererRef = useRef<ThanhMinhCanvasRenderer | null>(null);
  const keysRef = useRef<{ left: boolean; right: boolean; breath: boolean; sprint: boolean }>({
    left: false,
    right: false,
    breath: false,
    sprint: false,
  });

  if (!audioRef.current) audioRef.current = new ThanhMinhAudioEngine();
  if (!rendererRef.current) rendererRef.current = new ThanhMinhCanvasRenderer();

  const refreshSaveSummaries = useCallback(() => {
    setSaveSummaries(listThanhMinhSaveSummaries());
  }, []);

  const showSaveToast = useCallback((message: string) => {
    setSaveToastText(message);
    if (typeof window !== 'undefined') {
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
      saveToastTimerRef.current = window.setTimeout(() => {
        setSaveToastText(null);
        saveToastTimerRef.current = null;
      }, 2000);
    }
  }, []);

  const commitState = useCallback((next: ThanhMinhState) => {
    stateRef.current = next;
    setHudState(next);
  }, []);

  const performSave = useCallback(
    (slotId: ThanhMinhSaveSlotId, silent = false) => {
      const cur = stateRef.current;
      if (cur.ending !== 'none' || cur.deathCutscene?.active) return null;
      const summary = saveThanhMinhToStorage(cur, slotId);
      if (!summary) return null;
      refreshSaveSummaries();
      if (!silent) {
        if (slotId !== 'auto') setActiveSaveSlot(slotId);
        const slotLabel = SAVE_SLOT_LABELS[slotId];
        showSaveToast(`Đã lưu · ${slotLabel}`);
        const subtitle =
          cur.sanity < 50
            ? `Ký ức run rẩy đã khắc vào ${slotLabel}... Nhưng bóng tối vẫn nhớ tên em.`
            : `Đã lưu tiến trình tại ${summary.sceneTitle} (${slotLabel}).`;
        const updated: ThanhMinhState = {
          ...cur,
          subtitleText: subtitle,
          subtitleTimer: 2.8,
        };
        stateRef.current = updated;
        setHudState(updated);
      }
      return summary;
    },
    [refreshSaveSummaries, showSaveToast]
  );

  const continueFromSave = useCallback(
    (slotId?: ThanhMinhSaveSlotId) => {
      const rec = slotId ? loadThanhMinhFromStorage(slotId) : getLatestThanhMinhSaveRecord();
      if (!rec) return false;
      audioRef.current?.unlock();
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'playing';
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
      keysRef.current = { left: false, right: false, breath: false, sprint: false };
      setSelectedPuppetSlot(null);
      setSelectedBookSlot(null);
      setShowDossier(false);
      setShowTitleSaves(false);
      setShowPauseSaves(false);
      setShowObjectiveHint(false);
      if (rec.slotId !== 'auto') {
        setActiveSaveSlot(rec.slotId);
      }
      milestoneAutoSaveReadyRef.current = false;
      commitState(rec.state);
      setScreenMode('playing');
      canvasRef.current?.focus();
      return true;
    },
    [commitState]
  );

  const handleDeleteSave = useCallback(
    (slotId: ThanhMinhSaveSlotId) => {
      deleteThanhMinhSave(slotId);
      refreshSaveSummaries();
    },
    [refreshSaveSummaries]
  );

  const pauseGame = useCallback(() => {
    performSave('auto', true);
    setShowPauseSaves(false);
    setScreenMode('paused');
  }, [performSave]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  const startGame = useCallback(
    (loopCount = 1) => {
      audioRef.current?.unlock();
      if (typeof document !== 'undefined') {
        document.body.dataset.state = 'playing';
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur();
        }
      }
      keysRef.current = { left: false, right: false, breath: false, sprint: false };
      const fresh = createInitialThanhMinhState(loopCount);
      setSelectedPuppetSlot(null);
      setSelectedBookSlot(null);
      setShowDossier(false);
      setShowTitleSaves(false);
      setShowPauseSaves(false);
      setShowObjectiveHint(false);
      milestoneAutoSaveReadyRef.current = false;
      commitState(fresh);
      setScreenMode('playing');
      canvasRef.current?.focus();
    },
    [commitState]
  );

  // Sync game state machine to document.body.dataset.state
  useEffect(() => {
    screenModeRef.current = screenMode;
    if (typeof document === 'undefined') return;
    const mapped =
      screenMode === 'ending_cutscene' || screenMode === 'gameover' ? 'gameover' : screenMode;
    document.body.dataset.state = mapped;
    return () => {
      delete document.body.dataset.state;
    };
  }, [screenMode]);

  const triggerInteract = useCallback(() => {
    audioRef.current?.unlock();
    const prev = stateRef.current;
    const next = interactWithHotspot(prev);
    if (next.scene !== prev.scene) {
      audioRef.current?.playDoorTransition();
      rendererRef.current?.triggerDoorTransition();
    }
    if (next.flags.saw_20_years_ruin && !prev.flags.saw_20_years_ruin) {
      audioRef.current?.playMirrorCrack();
      rendererRef.current?.triggerShake(7);
    }
    if (next.bellRings > prev.bellRings) {
      audioRef.current?.playBellToll(next.bellRings);
      rendererRef.current?.triggerShake(8);
    }
    commitState(next);
  }, [commitState]);

  const triggerRealmShift = useCallback(() => {
    audioRef.current?.unlock();
    const res = toggleRealmShift(stateRef.current);
    if (res.shifted) {
      audioRef.current?.playRealmShift(res.next.realm);
      rendererRef.current?.triggerShake(4.5);
    }
    commitState(res.next);
  }, [commitState]);

  const toggleJournal = useCallback(() => {
    const prev = stateRef.current;
    commitState({
      ...prev,
      activeModal: prev.activeModal === 'journal' ? 'none' : 'journal',
    });
  }, [commitState]);

  // Keyboard bindings
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      const code = e.code;
      if (screenMode === 'title') {
        if ((code === 'Enter' || code === 'Space') && !showTitleSaves) {
          e.preventDefault();
          const latest = getLatestThanhMinhSaveRecord();
          if (latest) {
            continueFromSave(latest.slotId);
          } else {
            startGame(1);
          }
        }
        return;
      }
      if (screenMode === 'paused') {
        if (code === 'Escape' || code === 'KeyP') {
          e.preventDefault();
          setShowPauseSaves(false);
          setScreenMode('playing');
        }
        return;
      }
      if (screenMode !== 'playing') return;

      if (code === 'ArrowLeft' || code === 'KeyA') {
        keysRef.current.left = true;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        keysRef.current.right = true;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        keysRef.current.sprint = true;
      } else if (code === 'Space') {
        e.preventDefault();
        keysRef.current.breath = true;
      } else if (code === 'KeyE') {
        e.preventDefault();
        triggerInteract();
      } else if (code === 'KeyQ') {
        e.preventDefault();
        triggerRealmShift();
      } else if (code === 'KeyJ') {
        e.preventDefault();
        toggleJournal();
      } else if (code === 'KeyS') {
        e.preventDefault();
        performSave(activeSaveSlot, false);
      } else if (code === 'KeyP') {
        e.preventDefault();
        pauseGame();
      } else if (code === 'Escape') {
        if (stateRef.current.activeModal !== 'none') {
          commitState({ ...stateRef.current, activeModal: 'none', activeHotspotId: null });
        } else {
          pauseGame();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'ArrowLeft' || code === 'KeyA') {
        keysRef.current.left = false;
      } else if (code === 'ArrowRight' || code === 'KeyD') {
        keysRef.current.right = false;
      } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
        keysRef.current.sprint = false;
      } else if (code === 'Space') {
        keysRef.current.breath = false;
      }
    };

    const clearKeys = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
      keysRef.current.breath = false;
      keysRef.current.sprint = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
    };
  }, [
    screenMode,
    showTitleSaves,
    activeSaveSlot,
    startGame,
    continueFromSave,
    triggerInteract,
    triggerRealmShift,
    toggleJournal,
    performSave,
    pauseGame,
    commitState,
  ]);

  // Locked 60fps Canvas Loop with throttled (~12Hz) React HUD sync to eliminate React frame jitter
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let ghostWhisperCooldown = 0;
    let renderedPausedOnce = false;
    let isCanvasVisible = true;

    const observedCanvas = canvasRef.current;
    const io =
      observedCanvas && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              isCanvasVisible = entries[0]?.isIntersecting ?? true;
            },
            { threshold: 0.01 }
          )
        : null;
    if (io && observedCanvas) io.observe(observedCanvas);

    const frame = (now: number) => {
      rafId = 0;
      if (typeof document !== 'undefined' && document.hidden) {
        lastTime = now;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      ghostWhisperCooldown = Math.max(0, ghostWhisperCooldown - dt);

      const cur = stateRef.current;

      if (screenMode === 'playing' || screenMode === 'ending_cutscene') {
        const moveDir: -1 | 0 | 1 =
          keysRef.current.left && !keysRef.current.right
            ? -1
            : keysRef.current.right && !keysRef.current.left
              ? 1
              : 0;

        const { next, events } = tickThanhMinhSimulation(cur, {
          dt,
          moveDir,
          holdingBreath: keysRef.current.breath,
          sprinting: keysRef.current.sprint,
        });

        if (events.footstep) {
          audioRef.current?.playFootstep(next.holdingBreath, next.scene === 'flooded_courtyard');
        }
        if (events.gasped) {
          audioRef.current?.playGasp();
          rendererRef.current?.triggerShake(6);
        }
        if (events.exhaustedNow) {
          audioRef.current?.playExhaustedPant(0.95);
          rendererRef.current?.triggerShake(4.2);
        }
        if (events.ghostAlerted && ghostWhisperCooldown <= 0) {
          audioRef.current?.playGhostWhisper();
          rendererRef.current?.triggerShake(5);
          ghostWhisperCooldown = 1.6;
        }
        const horrorPan = events.horrorPan ?? 0;
        if (events.horrorEvent === 'knock') {
          audioRef.current?.playDistantKnock(horrorPan);
        } else if (events.horrorEvent === 'sting') {
          audioRef.current?.playSubtleTensionSting(horrorPan);
          rendererRef.current?.triggerShake(4.2);
        } else if (events.horrorEvent === 'whisper' && ghostWhisperCooldown <= 0) {
          audioRef.current?.playGhostWhisper(horrorPan);
          ghostWhisperCooldown = 1.6;
        } else if (events.horrorEvent === 'sub_bass_ambush') {
          audioRef.current?.playSubBassDread(horrorPan);
          rendererRef.current?.triggerShake(7.5);
        } else if (events.horrorEvent === 'fakeout_cat') {
          audioRef.current?.playFakeoutCat(horrorPan);
        } else if (events.horrorEvent === 'fakeout_book') {
          audioRef.current?.playFakeoutBook(horrorPan);
          rendererRef.current?.triggerShake(2.2);
        } else if (events.horrorEvent === 'footstep_behind') {
          audioRef.current?.playFootstepBehind(horrorPan);
        } else if (events.horrorEvent === 'ui_intrusion') {
          audioRef.current?.playUiIntrusion(horrorPan);
          rendererRef.current?.triggerShake(2.5);
        }
        if (events.killedByGhostKind) {
          audioRef.current?.playKillAnimationAudio(events.killedByGhostKind);
          rendererRef.current?.triggerShake(14);
        } else if (events.sanityCollapsed) {
          audioRef.current?.playMirrorCrack();
          rendererRef.current?.triggerShake(10);
        }

        if (next.ending !== 'none' && screenMode === 'playing') {
          setScreenMode('ending_cutscene');
          if (next.ending === 'ending_1_loop') audioRef.current?.playSiren();
          else if (next.ending === 'ending_2_ashes') audioRef.current?.playFireCrackle();
          else audioRef.current?.playDawnChord();
        }

        if (next.ending !== 'none' && next.endingTimer >= 4.2 && screenMode === 'ending_cutscene') {
          setScreenMode('gameover');
        }

        stateRef.current = next;

        // Sync React HUD only when visible HUD numbers, flags, hotspots, or discrete states actually change
        const nearCur = findNearbyHotspot(cur)?.id ?? null;
        const nearNext = findNearbyHotspot(next)?.id ?? null;
        const hudChanged =
          next.scene !== cur.scene ||
          next.realm !== cur.realm ||
          next.holdingBreath !== cur.holdingBreath ||
          next.exhausted !== cur.exhausted ||
          next.isRunning !== cur.isRunning ||
          next.subtitleText !== cur.subtitleText ||
          next.ending !== cur.ending ||
          next.activeModal !== cur.activeModal ||
          nearNext !== nearCur ||
          Boolean(next.deathCutscene?.active) !== Boolean(cur.deathCutscene?.active) ||
          next.sanityBottomCount !== cur.sanityBottomCount ||
          Math.round(next.sanity) !== Math.round(cur.sanity) ||
          Math.round(next.runStamina) !== Math.round(cur.runStamina) ||
          Math.round(next.breathStamina) !== Math.round(cur.breathStamina) ||
          (next.gaspPenaltyTimer > 0) !== (cur.gaspPenaltyTimer > 0) ||
          (next.audioVacuumTimer > 0) !== (cur.audioVacuumTimer > 0) ||
          (next.panicTimer > 0) !== (cur.panicTimer > 0) ||
          (next.doorJamTimer > 0) !== (cur.doorJamTimer > 0) ||
          (next.uiIntrusionTimer > 0) !== (cur.uiIntrusionTimer > 0) ||
          next.fakeoutKind !== cur.fakeoutKind ||
          next.collectedKeepsakeIds.length !== cur.collectedKeepsakeIds.length ||
          next.collectedLoreIds.length !== cur.collectedLoreIds.length;

        if (hudChanged && (next.scene !== cur.scene || next.exhausted !== cur.exhausted || nearNext !== nearCur || now - lastHudSyncRef.current >= 85)) {
          lastHudSyncRef.current = now;
          setHudState(next);
        }

        audioRef.current?.update(
          screenMode === 'playing',
          next.realm,
          next.holdingBreath,
          next.gazeExposure,
          next.radioTunedAct2,
          dt,
          next.scene === 'flooded_courtyard',
          next.exhausted,
          next.audioVacuumTimer > 0
        );

        const canvas = canvasRef.current;
        if (canvas && isCanvasVisible) {
          const ctx = canvas.getContext('2d');
          if (ctx) {
            rendererRef.current?.render(
              ctx,
              canvas.width,
              canvas.height,
              stateRef.current,
              now / 1000,
              dt
            );
          }
        }
        rafId = requestAnimationFrame(frame);
      } else {
        audioRef.current?.update(false, cur.realm, false, 0, false, dt, false, false);
        if (screenMode === 'paused' && !renderedPausedOnce) {
          renderedPausedOnce = true;
          const canvas = canvasRef.current;
          if (canvas && isCanvasVisible) {
            const ctx = canvas.getContext('2d');
            if (ctx) {
              rendererRef.current?.render(
                ctx,
                canvas.width,
                canvas.height,
                stateRef.current,
                now / 1000,
                dt
              );
            }
          }
        }
      }
    };

    const onVisibility = () => {
      if (document.hidden) {
        if (rafId !== 0) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (rafId === 0 && (screenMode === 'playing' || screenMode === 'ending_cutscene')) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    if (!document.hidden) {
      rafId = requestAnimationFrame(frame);
    }
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      if (rafId !== 0) cancelAnimationFrame(rafId);
      io?.disconnect();
    };
  }, [screenMode]);

  // Milestone Auto-Save whenever player changes rooms, finds items/keepsakes/lore, or solves puzzles
  useEffect(() => {
    if (screenMode !== 'playing') {
      milestoneAutoSaveReadyRef.current = false;
      return;
    }
    if (!milestoneAutoSaveReadyRef.current) {
      milestoneAutoSaveReadyRef.current = true;
      return;
    }
    performSave('auto', true);
  }, [
    screenMode,
    hudState.scene,
    hudState.realm,
    hudState.inventory.length,
    hudState.collectedKeepsakeIds.length,
    hudState.collectedLoreIds.length,
    hudState.clockSolved,
    hudState.cipherSolved,
    hudState.bookshelfSolved,
    hudState.puppetsSolved,
    hudState.pianoSolved,
    hudState.radioTunedAct2,
    hudState.radioSecretAct3Solved,
    hudState.bellRings,
    hudState.flags.wuxing_solved,
    performSave,
  ]);

  // Periodic 10s Auto-Save while actively playing
  useEffect(() => {
    if (screenMode !== 'playing') return;
    const id = window.setInterval(() => {
      if (!document.hidden && screenModeRef.current === 'playing') {
        performSave('auto', true);
      }
    }, 10000);
    return () => window.clearInterval(id);
  }, [screenMode, performSave]);

  // Emergency Auto-Save when leaving page, closing tab, or switching portfolio sections
  useEffect(() => {
    const saveOnLeave = () => {
      if (screenModeRef.current === 'playing' || screenModeRef.current === 'paused') {
        saveThanhMinhToStorage(stateRef.current, 'auto');
      }
    };
    window.addEventListener('pagehide', saveOnLeave);
    window.addEventListener('beforeunload', saveOnLeave);
    return () => {
      window.removeEventListener('pagehide', saveOnLeave);
      window.removeEventListener('beforeunload', saveOnLeave);
      saveOnLeave();
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
      audioRef.current?.dispose();
    };
  }, []);

  const sceneMeta = SCENE_META[hudState.scene];
  const nearbyHotspot = useMemo(() => findNearbyHotspot(hudState), [hudState]);
  const keepsakePct = Math.round(
    (hudState.collectedKeepsakeIds.length / TRUTH_KEEPSAKES.length) * 100
  );
  const currentObjective = useMemo(() => getCurrentObjectiveHint(hudState), [hudState]);
  const latestSaveSummary = useMemo(() => {
    let latest: ThanhMinhSaveSummary | null = null;
    for (const slotId of THANH_MINH_SAVE_SLOTS) {
      const s = saveSummaries[slotId];
      if (s && (!latest || s.savedAt > latest.savedAt)) {
        latest = s;
      }
    }
    return latest;
  }, [saveSummaries]);

  const handleWuxingPick = (el: 'Kim' | 'Thủy' | 'Hỏa') => {
    audioRef.current?.unlock();
    const res = submitWuxingElement(stateRef.current, el);
    if (res.solved) {
      audioRef.current?.playAltarChime();
      audioRef.current?.playFireCrackle();
    } else if (res.reset) {
      audioRef.current?.playGasp();
      rendererRef.current?.triggerShake(6);
    }
    commitState(res.next);
  };

  const handleRadioChange = (nextFreq: number) => {
    audioRef.current?.unlock();
    const cur = stateRef.current;
    const target = cur.act <= 2 ? 104.7 : 109.2;
    const closeness = Math.max(0, 1 - Math.abs(nextFreq - target) / 4);
    audioRef.current?.playRadioStaticStep(closeness);

    const updated = setRadioFrequency(cur, nextFreq);
    if (
      (updated.radioTunedAct2 && !cur.radioTunedAct2) ||
      (updated.radioSecretAct3Solved && !cur.radioSecretAct3Solved)
    ) {
      audioRef.current?.playRealmShift('yin');
      audioRef.current?.playAltarChime();
      rendererRef.current?.triggerShake(4);
    }
    commitState(updated);
  };

  const handlePuppetClick = (slotIdx: number) => {
    if (selectedPuppetSlot === null) {
      setSelectedPuppetSlot(slotIdx);
      return;
    }
    if (selectedPuppetSlot === slotIdx) {
      setSelectedPuppetSlot(null);
      return;
    }
    const cur = stateRef.current;
    const next = swapPuppetSlots(cur, selectedPuppetSlot, slotIdx);
    if (next.puppetsSolved && !cur.puppetsSolved) {
      audioRef.current?.playAltarChime();
    }
    commitState(next);
    setSelectedPuppetSlot(null);
  };

  const handleBookSlotClick = (slotIdx: number) => {
    if (selectedBookSlot === null) {
      setSelectedBookSlot(slotIdx);
      return;
    }
    if (selectedBookSlot === slotIdx) {
      setSelectedBookSlot(null);
      return;
    }
    const cur = stateRef.current;
    const next = swapBookshelfSlots(cur, selectedBookSlot, slotIdx);
    if (next.bookshelfSolved && !cur.bookshelfSolved) {
      audioRef.current?.playAltarChime();
      rendererRef.current?.triggerShake(4.5);
    }
    commitState(next);
    setSelectedBookSlot(null);
  };

  const handlePianoKeyClick = (note: PianoNoteId, freq: number) => {
    audioRef.current?.unlock();
    audioRef.current?.playPianoNote(freq);
    const res = pressPianoKey(stateRef.current, note);
    if (res.solved) {
      audioRef.current?.playAltarChime();
      rendererRef.current?.triggerShake(4);
    } else if (res.reset) {
      audioRef.current?.playDistantKnock();
    }
    commitState(res.next);
  };

  // Click / touch left or right edge of canvas to move seamlessly
  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenMode !== 'playing' || hudState.activeModal !== 'none') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    keysRef.current.left = relX < 0.42;
    keysRef.current.right = relX > 0.58;
  };

  const stopCanvasPointer = () => {
    keysRef.current.left = false;
    keysRef.current.right = false;
  };

  const radioTarget = hudState.act <= 2 ? 104.7 : 109.2;
  const radioSignalStrength = Math.round(
    Math.max(8, (1 - Math.min(8, Math.abs(hudState.radioFrequency - radioTarget)) / 8) * 100)
  );
  const endingInfo = getEndingInfo(hudState.ending);

  return (
    <section
      aria-label="Thanh Minh: Học Viện Cô Sơn — Kinh Dị Tâm Lý 2.5D"
      data-testid="thanh-minh-game-root"
      data-screen={screenMode}
      data-scene={hudState.scene}
      data-act={hudState.act}
      data-realm={hudState.realm}
      data-player-x={Math.round(hudState.playerX)}
      data-keepsakes={hudState.collectedKeepsakeIds.length}
      data-lore={hudState.collectedLoreIds.length}
      data-stamina={Math.round(hudState.runStamina)}
      data-exhausted={String(hudState.exhausted)}
      data-running={String(hudState.isRunning)}
      data-sanity={Math.round(hudState.sanity)}
      data-panic={String(hudState.panicTimer > 0)}
      data-vacuum={String(hudState.audioVacuumTimer > 0)}
      data-door-jam={String(hudState.doorJamTimer > 0)}
      data-ui-intrusion={String(hudState.uiIntrusionTimer > 0)}
      data-death-cutscene={String(Boolean(hudState.deathCutscene?.active))}
      className={`rounded-2xl border border-[#3a2c22] bg-[#0a0908] text-stone-100 shadow-2xl overflow-hidden flex flex-col ${
        isFullscreen ? 'flex-1 min-h-0 h-full' : ''
      }`}
    >
      {/* Top Bar: Clean 3-Zone Editorial Horror Header */}
      <header className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-[#251e19] bg-[#120e0c]">
        {/* Zone 1: Title & Act Metadata (Unboxed typographic separators) */}
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-red-950/75 border border-red-800/45 flex items-center justify-center text-red-300 shrink-0">
            <Ghost className="w-4 h-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-mono text-stone-400 whitespace-nowrap">
              <span className="text-amber-400">Hồi {hudState.act}/4</span>
              <span aria-hidden="true">·</span>
              <span className={hudState.realm === 'yin' ? 'text-rose-400 font-semibold' : 'text-stone-300'}>
                {hudState.realm === 'yin' ? 'Âm Giới' : 'Dương Giới'}
              </span>
              {hudState.loopCount > 1 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-red-400">Vòng #{hudState.loopCount}</span>
                </>
              )}
            </div>
            <h2 className="text-xs sm:text-sm font-editorial font-bold text-stone-100 leading-tight truncate max-w-[180px] sm:max-w-[360px] lg:max-w-none">
              {sceneMeta.title}
            </h2>
          </div>
        </div>

        {/* Zone 2: Vital Gauges (Icon + Text + Bar for non-hue accessibility) */}
        {screenMode !== 'title' && (
          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
            <div className="flex items-center gap-1.5" title="Độ Tỉnh Táo (Sanity)">
              <Eye className="w-3.5 h-3.5 text-rose-400 shrink-0" aria-hidden="true" />
              <span className="text-stone-400 hidden xl:inline">Tỉnh táo</span>
              <div className="w-12 sm:w-14 h-2 rounded-sm bg-stone-800 overflow-hidden border border-stone-700">
                <div
                  className={`h-full transition-colors ${
                    hudState.sanity > 50 ? 'bg-amber-400' : 'bg-rose-500'
                  }`}
                  style={{ width: `${Math.round(hudState.sanity)}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-stone-200">
                {Math.round(hudState.sanity)}%
              </span>
            </div>

            <div className="flex items-center gap-1.5" title="Hơi Thở Nín Nhịn [Space]">
              <Wind className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              <span className="text-stone-400 hidden xl:inline">
                {hudState.gaspPenaltyTimer > 0 ? 'Hụt hơi' : 'Hơi thở'}
              </span>
              <div className="w-12 sm:w-14 h-2 rounded-sm bg-stone-800 overflow-hidden border border-stone-700">
                <div
                  className={`h-full transition-colors ${
                    hudState.gaspPenaltyTimer > 0 ? 'bg-red-500' : 'bg-sky-400'
                  }`}
                  style={{ width: `${Math.round(hudState.breathStamina)}%` }}
                />
              </div>
            </div>

            <div
              className="flex items-center gap-1.5"
              data-testid="thanh-minh-stamina-bar"
              title="Sức bền chạy trốn [Giữ Shift] — Cạn kiệt sẽ kiệt sức phải đi bộ chậm"
            >
              <Zap
                className={`w-3.5 h-3.5 shrink-0 ${
                  hudState.exhausted ? 'text-red-400' : 'text-emerald-400'
                }`}
                aria-hidden="true"
              />
              <span
                className={`hidden xl:inline ${
                  hudState.exhausted ? 'text-red-300 font-semibold' : 'text-stone-400'
                }`}
              >
                {hudState.exhausted ? 'Kiệt sức' : hudState.isRunning ? 'Đang chạy' : 'Sức bền'}
              </span>
              <div className="w-12 sm:w-14 h-2 rounded-sm bg-stone-800 overflow-hidden border border-stone-700">
                <div
                  className={`h-full transition-colors ${
                    hudState.exhausted
                      ? 'bg-red-500'
                      : hudState.runStamina < 30
                        ? 'bg-amber-400'
                        : 'bg-emerald-400'
                  }`}
                  style={{ width: `${Math.round(hudState.runStamina)}%` }}
                />
              </div>
              <span className="font-mono text-[11px] text-stone-200">
                {Math.round(hudState.runStamina)}%
              </span>
            </div>

            <div className="text-[11px] font-mono text-amber-300 whitespace-nowrap">
              Kỷ vật {hudState.collectedKeepsakeIds.length}/{TRUTH_KEEPSAKES.length}
              <span className="mx-1 text-stone-600">·</span>
              <span className="text-stone-300">
                Tư liệu {hudState.collectedLoreIds.length}/{STORY_LORE_ENTRIES.length}
              </span>
            </div>
          </div>
        )}

        {/* Zone 3: Single-line Action Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          {screenMode === 'playing' && (
            <>
              <button
                type="button"
                onClick={() => setShowObjectiveHint((v) => !v)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  showObjectiveHint
                    ? 'border-amber-500/60 bg-amber-950/50 text-amber-200'
                    : 'border-stone-700 bg-stone-900 hover:border-stone-500 text-stone-300'
                }`}
                title="Gợi ý mục tiêu hiện tại"
              >
                <span>Gợi ý</span>
              </button>

              <button
                type="button"
                onClick={toggleJournal}
                className="min-h-[38px] px-3 py-1.5 rounded-lg border border-stone-700 bg-stone-900 hover:border-amber-500 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                title="Mở Sổ Kỷ Vật [J]"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="hidden md:inline">Nhật ký</span>
              </button>

              {hudState.radioTunedAct2 && (
                <button
                  type="button"
                  onClick={triggerRealmShift}
                  className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                    hudState.realm === 'yin'
                      ? 'border-rose-500 bg-rose-950/60 text-rose-200'
                      : 'border-stone-700 bg-stone-900 hover:border-rose-400 text-stone-200'
                  }`}
                  title="Chuyển Âm / Dương Giới [Q]"
                >
                  <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden md:inline">Âm/Dương</span>
                </button>
              )}

              <button
                type="button"
                data-testid="thanh-minh-quick-save-btn"
                onClick={() => performSave(activeSaveSlot, false)}
                className={`min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  saveToastText
                    ? 'border-emerald-500/70 bg-emerald-950/60 text-emerald-200'
                    : 'border-stone-700 bg-stone-900 hover:border-amber-500 text-stone-200'
                }`}
                title={`Lưu nhanh vào ${SAVE_SLOT_LABELS[activeSaveSlot]} [S]`}
              >
                <Save className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="hidden md:inline">{saveToastText ? 'Đã lưu ✓' : 'Lưu [S]'}</span>
              </button>

              <button
                type="button"
                onClick={pauseGame}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-stone-700 bg-stone-900 hover:border-stone-500 text-xs inline-flex items-center cursor-pointer"
                title="Tạm dừng & Quản lý bản lưu [P]"
                aria-label="Tạm dừng trò chơi"
              >
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </>
          )}

          <button
            type="button"
            onClick={toggleMute}
            className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-stone-700 bg-stone-900 hover:border-stone-500 text-xs inline-flex items-center cursor-pointer"
            title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-stone-300" />
            )}
          </button>

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={isFullscreen && onExitFullscreen ? onExitFullscreen : onToggleFullscreen}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-stone-700 bg-stone-900 hover:border-amber-500 text-xs inline-flex items-center cursor-pointer"
              title={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
              aria-label={isFullscreen ? 'Thu nhỏ' : 'Toàn màn hình'}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5" />
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main 2.5D Canvas Viewport */}
      <div className="relative flex-1 min-h-[340px] bg-black flex items-center justify-center overflow-hidden">
        <canvas
          ref={canvasRef}
          width={960}
          height={540}
          onPointerDown={handleCanvasPointerDown}
          onPointerUp={stopCanvasPointer}
          onPointerLeave={stopCanvasPointer}
          className={`w-full h-full object-contain select-none cursor-crosshair ${
            isFullscreen ? 'max-h-[82vh]' : 'max-h-[60vh]'
          }`}
        />

        {/* Quiet Objective Helper Drawer */}
        {screenMode === 'playing' && showObjectiveHint && (
          <div className="absolute top-3 left-3 right-3 sm:left-auto sm:right-4 sm:max-w-sm rounded-xl border border-amber-700/40 bg-[#120e0c]/95 px-3.5 py-2.5 shadow-xl z-10 flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-[11px] font-mono text-amber-400">Mục tiêu hiện tại</div>
              <p className="text-xs text-stone-200 leading-relaxed">{currentObjective}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowObjectiveHint(false)}
              className="text-stone-400 hover:text-stone-200 p-1 cursor-pointer"
              aria-label="Đóng gợi ý"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Save Confirmation Toast */}
        {screenMode === 'playing' && saveToastText && (
          <div
            data-testid="thanh-minh-save-toast"
            className="pointer-events-none absolute top-3 left-3 z-20 rounded-md border border-emerald-600/60 bg-[#0d1611]/95 px-3 py-1.5 text-xs font-mono text-emerald-200 shadow-lg flex items-center gap-1.5"
          >
            <Save className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>{saveToastText} ✓</span>
          </div>
        )}

        {/* Narrative Subtitle Scrim (hidden during kill cutscene since canvas renders horror whisper) */}
        {screenMode === 'playing' && hudState.subtitleText && !hudState.deathCutscene?.active && (
          <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 max-w-2xl w-[92%] px-4 py-2.5 rounded-xl bg-gradient-to-t from-black/95 to-black/80 border border-stone-700/70 text-center shadow-2xl">
            <p className="text-xs sm:text-sm font-editorial text-amber-100 leading-relaxed">
              {hudState.subtitleText}
            </p>
          </div>
        )}

        {/* TITLE SCREEN — Detention-Inspired Bespoke Key Art + Negative-Space SVG Emblem */}
        {screenMode === 'title' && (
          <div className="absolute inset-0 bg-[#0b0908] overflow-hidden flex flex-col justify-between">
            <img
              src={titleBgImage}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover object-center select-none pointer-events-none opacity-92"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(9,7,6,0.92) 0%, rgba(9,7,6,0.72) 44%, rgba(9,7,6,0.18) 100%)',
              }}
            />

            <div className="relative z-10 flex-1 flex items-center px-5 sm:px-9 py-6">
              <div className="max-w-md w-full space-y-4">
                {/* Custom Inline SVG Title Lockup & 1967 Crimson Wax Seal */}
                <svg
                  viewBox="0 0 420 132"
                  className="w-full max-w-[400px] h-auto overflow-visible"
                  role="img"
                  aria-label="Thanh Minh: Học Viện Cô Sơn — 清明"
                >
                  <g transform="translate(0, 6)">
                    <rect
                      x="2"
                      y="6"
                      width="48"
                      height="48"
                      rx="4"
                      fill="#7f1d1d"
                      stroke="#d6b88d"
                      strokeWidth="1.5"
                    />
                    <text
                      x="26"
                      y="37"
                      textAnchor="middle"
                      fill="#f5e9d3"
                      fontSize="21"
                      fontFamily='"Noto Serif", "Plus Jakarta Sans", serif'
                      fontWeight="bold"
                    >
                      清明
                    </text>
                  </g>
                  <text
                    x="62"
                    y="32"
                    fill="#d6b88d"
                    fontSize="12"
                    fontFamily='"JetBrains Mono", "Noto Sans", monospace'
                    letterSpacing="2.5"
                  >
                    1967 · HỌC VIỆN CÔ SƠN
                  </text>
                  <text
                    x="62"
                    y="66"
                    fill="#f5efe6"
                    fontSize="30"
                    fontFamily='"Noto Serif", "Plus Jakarta Sans", serif'
                    fontWeight="bold"
                  >
                    THANH MINH
                  </text>
                  <line x1="62" y1="80" x2="388" y2="80" stroke="#7f1d1d" strokeWidth="2" />
                  <text
                    x="62"
                    y="106"
                    fill="#d6ccc0"
                    fontSize="18"
                    fontFamily='"Noto Serif", "Plus Jakarta Sans", serif'
                    fontStyle="italic"
                  >
                    Học Viện Cô Sơn · Đêm Mưa Bão
                  </text>
                </svg>

                <p className="text-xs sm:text-sm text-stone-300 leading-relaxed max-w-sm">
                  Giữa cơn lũ đỏ cô lập đỉnh Cô Sơn năm 1967, nữ sinh Lâm Tĩnh tỉnh dậy trong Lớp 12B trống rỗng để đối diện tội lỗi và nỗi oan năm xưa.
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {latestSaveSummary ? (
                    <>
                      <button
                        type="button"
                        data-testid="thanh-minh-continue-btn"
                        onClick={() => continueFromSave(latestSaveSummary.slotId)}
                        className="min-h-[44px] px-5 py-2 rounded-md border border-[#d6b88d]/55 bg-[#7f1d1d] hover:bg-[#991b1b] text-[#f7efe4] font-semibold text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer transition-colors"
                      >
                        <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span className="text-left leading-tight">
                          <span className="block">Tiếp Tục Hành Trình</span>
                          <span className="block text-[10px] font-mono text-amber-200/90 font-normal">
                            Hồi {latestSaveSummary.act}/4 · {latestSaveSummary.sceneTitle} · Kỷ vật{' '}
                            {latestSaveSummary.keepsakesCount}/{TRUTH_KEEPSAKES.length}
                          </span>
                        </span>
                      </button>

                      <button
                        type="button"
                        data-start="true"
                        onClick={() => startGame(1)}
                        className="min-h-[44px] px-4 py-2.5 rounded-md border border-[#6a5644] bg-[#16120f]/95 hover:border-[#d6b88d] text-stone-200 text-xs font-semibold cursor-pointer transition-colors"
                      >
                        Chơi Mới
                      </button>

                      <button
                        type="button"
                        data-testid="thanh-minh-title-saves-btn"
                        onClick={() => {
                          refreshSaveSummaries();
                          setShowDossier(false);
                          setShowTitleSaves((v) => !v);
                        }}
                        className={`min-h-[44px] px-3.5 py-2.5 rounded-md border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                          showTitleSaves
                            ? 'border-amber-500/70 bg-amber-950/50 text-amber-200'
                            : 'border-[#6a5644] bg-[#16120f]/95 hover:border-[#d6b88d] text-stone-200'
                        }`}
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                        <span>Bản Lưu</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      data-start="true"
                      onClick={() => startGame(1)}
                      className="min-h-[44px] px-6 py-2.5 rounded-md border border-[#d6b88d]/45 bg-[#7f1d1d] hover:bg-[#991b1b] text-[#f7efe4] font-semibold text-sm inline-flex items-center gap-2 shadow-xl cursor-pointer transition-colors"
                    >
                      <Play className="w-4 h-4" aria-hidden="true" />
                      <span>Bắt Đầu Đêm Mưa Cô Sơn</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setShowTitleSaves(false);
                      setShowDossier((v) => !v);
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-md border border-[#6a5644] bg-[#16120f]/95 hover:border-[#d6b88d] text-stone-200 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {showDossier ? 'Đóng Hồ Sơ' : 'Hồ Sơ Nhân Vật'}
                  </button>
                </div>

                {showTitleSaves && latestSaveSummary && (
                  <div
                    data-testid="thanh-minh-title-saves-panel"
                    className="rounded-md border border-[#5c4838] bg-[#130f0d]/96 p-3 space-y-2 max-h-[220px] overflow-y-auto shadow-2xl"
                  >
                    {THANH_MINH_SAVE_SLOTS.map((slotId) => {
                      const s = saveSummaries[slotId];
                      return (
                        <div
                          key={slotId}
                          className="flex items-center justify-between gap-2 border-b border-stone-800/80 last:border-b-0 pb-2 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-amber-200">
                              {SAVE_SLOT_LABELS[slotId]}
                            </div>
                            {s ? (
                              <div className="text-[10px] font-mono text-stone-300 truncate">
                                Hồi {s.act} · {s.sceneTitle} · Kỷ vật {s.keepsakesCount}/
                                {TRUTH_KEEPSAKES.length} · {formatSaveTimestamp(s.savedAt)}
                              </div>
                            ) : (
                              <div className="text-[10px] font-mono text-stone-500">Trống</div>
                            )}
                          </div>
                          {s && (
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                data-testid={`thanh-minh-load-slot-${slotId}`}
                                onClick={() => continueFromSave(slotId)}
                                className="min-h-[30px] px-2.5 rounded border border-amber-700/60 bg-amber-950/60 hover:bg-amber-900 text-[11px] font-semibold text-amber-200 cursor-pointer"
                              >
                                Tải
                              </button>
                              <button
                                type="button"
                                data-testid={`thanh-minh-delete-slot-${slotId}`}
                                onClick={() => handleDeleteSave(slotId)}
                                className="min-h-[30px] px-2 rounded border border-stone-700 bg-stone-900 hover:border-rose-500 text-stone-400 hover:text-rose-300 cursor-pointer"
                                title={`Xóa ${SAVE_SLOT_LABELS[slotId]}`}
                                aria-label={`Xóa ${SAVE_SLOT_LABELS[slotId]}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {showDossier && (
                  <div className="rounded-md border border-[#5c4838] bg-[#130f0d]/96 p-3 space-y-2 max-h-[210px] overflow-y-auto shadow-2xl">
                    {CHARACTER_DOSSIER.map((ch) => (
                      <div key={ch.name} className="border-b border-stone-800/80 last:border-b-0 pb-1.5 last:pb-0">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-amber-200">{ch.name}</span>
                          <span className="text-[10px] font-mono text-stone-400">{ch.role}</span>
                        </div>
                        <p className="text-[11px] text-stone-300 leading-snug">{ch.desc}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="relative z-10 px-5 py-2.5 bg-[#090706]/90 border-t border-[#2a211b] text-center text-[11px] text-stone-400 tracking-wide">
              A / D Đi bộ · Giữ Shift Chạy · Giữ Space Nín thở · E Kiểm tra · Q Âm/Dương · J Nhật ký · S Lưu · P Tạm dừng
            </div>
          </div>
        )}

        {/* PAUSE OVERLAY — Subtle Safe-Zone Intrusion + Multi-Slot Save/Load Manager */}
        {screenMode === 'paused' && (
          <div className="absolute inset-0 bg-[#080605]/88 flex items-center justify-center p-4 overflow-y-auto z-20">
            {(hudState.sanity < 78 || hudState.panicTimer > 0) && (
              <div
                aria-hidden="true"
                data-testid="thanh-minh-pause-intrusion"
                className="pointer-events-none absolute inset-0 flex items-end justify-end pr-[9%] opacity-40"
              >
                <svg viewBox="0 0 120 260" className="h-[78%] w-auto text-black drop-shadow-[0_0_24px_rgba(127,29,29,0.28)]">
                  <path
                    d="M58 18 C46 18 39 30 41 44 C42 54 47 61 44 68 L28 118 L24 252 L84 252 L79 116 L69 68 C67 60 72 52 72 42 C72 28 66 18 58 18 Z"
                    fill="#040303"
                  />
                  <circle cx="51" cy="39" r="1.6" fill="#cbd5e1" fillOpacity="0.65" />
                  <circle cx="62" cy="40" r="1.4" fill="#cbd5e1" fillOpacity="0.55" />
                </svg>
              </div>
            )}
            <div className="relative z-10 max-w-md w-full my-auto rounded-lg border border-[#5c4632] bg-[#14100d] p-5 sm:p-6 space-y-4 text-center shadow-2xl">
              <div className="space-y-1">
                <h3 className="text-xl font-editorial font-bold text-amber-200">Tạm Dừng</h3>
                <p className="text-xs text-stone-400">
                  {sceneMeta.title} · Kỷ vật {hudState.collectedKeepsakeIds.length}/
                  {TRUTH_KEEPSAKES.length}
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowPauseSaves(false);
                    setScreenMode('playing');
                  }}
                  className="min-h-[42px] rounded-md bg-amber-800 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Tiếp Tục
                </button>

                <button
                  type="button"
                  data-testid="thanh-minh-pause-quick-save"
                  onClick={() => performSave(activeSaveSlot, false)}
                  className="min-h-[40px] rounded-md border border-amber-700/60 bg-amber-950/45 hover:bg-amber-950/75 text-amber-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Save className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {saveToastText
                      ? `${saveToastText} ✓`
                      : `Lưu Nhanh (${SAVE_SLOT_LABELS[activeSaveSlot]})`}
                  </span>
                </button>

                <button
                  type="button"
                  data-testid="thanh-minh-pause-saves-toggle"
                  onClick={() => {
                    refreshSaveSummaries();
                    setShowPauseSaves((v) => !v);
                  }}
                  className="min-h-[40px] rounded-md border border-[#5c4632] bg-[#1b1511] hover:border-amber-600 text-stone-200 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                  <span>{showPauseSaves ? 'Ẩn Danh Sách Bản Lưu' : 'Quản Lý Ô Lưu & Tải (4 Ô)'}</span>
                </button>

                {showPauseSaves && (
                  <div
                    data-testid="thanh-minh-pause-saves-panel"
                    className="rounded-md border border-[#4a3929] bg-[#0e0b09] p-2.5 space-y-2 text-left max-h-[210px] overflow-y-auto"
                  >
                    {THANH_MINH_SAVE_SLOTS.map((slotId) => {
                      const s = saveSummaries[slotId];
                      return (
                        <div
                          key={slotId}
                          className="flex items-center justify-between gap-2 border-b border-stone-800/80 last:border-b-0 pb-2 last:pb-0"
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-semibold text-amber-200 flex items-center gap-1.5">
                              <span>{SAVE_SLOT_LABELS[slotId]}</span>
                              {activeSaveSlot === slotId && (
                                <span className="text-[9px] font-mono text-emerald-300">
                                  (Đang chọn)
                                </span>
                              )}
                            </div>
                            {s ? (
                              <div className="text-[10px] font-mono text-stone-300 truncate">
                                Hồi {s.act} · {s.sceneTitle} · {s.keepsakesCount}/
                                {TRUTH_KEEPSAKES.length} · {formatSaveTimestamp(s.savedAt)}
                              </div>
                            ) : (
                              <div className="text-[10px] font-mono text-stone-500">Ô trống</div>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {slotId !== 'auto' && (
                              <button
                                type="button"
                                data-testid={`thanh-minh-save-slot-${slotId}`}
                                onClick={() => performSave(slotId, false)}
                                className="min-h-[28px] px-2 rounded border border-emerald-700/60 bg-emerald-950/60 hover:bg-emerald-900 text-[10px] font-semibold text-emerald-200 cursor-pointer"
                              >
                                Lưu
                              </button>
                            )}
                            {s && (
                              <>
                                <button
                                  type="button"
                                  data-testid={`thanh-minh-pause-load-${slotId}`}
                                  onClick={() => continueFromSave(slotId)}
                                  className="min-h-[28px] px-2 rounded border border-amber-700/60 bg-amber-950/60 hover:bg-amber-900 text-[10px] font-semibold text-amber-200 cursor-pointer"
                                >
                                  Tải
                                </button>
                                <button
                                  type="button"
                                  data-testid={`thanh-minh-pause-delete-${slotId}`}
                                  onClick={() => handleDeleteSave(slotId)}
                                  className="min-h-[28px] px-1.5 rounded border border-stone-700 bg-stone-900 hover:border-rose-500 text-stone-400 hover:text-rose-300 cursor-pointer"
                                  aria-label={`Xóa ${SAVE_SLOT_LABELS[slotId]}`}
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => startGame(1)}
                  className="min-h-[42px] rounded-md border border-[#5c4632] bg-[#1d1713] hover:border-amber-600 text-stone-200 text-xs font-semibold cursor-pointer transition-colors"
                >
                  Chơi Lại Từ Đầu
                </button>
              </div>
            </div>
          </div>
        )}

        {/* INTERACTIVE STORY & PUZZLE MODALS */}
        {screenMode === 'playing' && hudState.activeModal !== 'none' && (
          <div className="absolute inset-0 bg-[#070505]/90 flex p-2.5 sm:p-4 z-20 overflow-y-auto">
            {hudState.uiIntrusionTimer > 0 && (
              <div
                aria-hidden="true"
                data-testid="thanh-minh-ui-intrusion"
                className="pointer-events-none fixed sm:absolute inset-0 z-30 overflow-hidden"
                style={{
                  boxShadow:
                    'inset 0 0 90px rgba(127,29,29,0.45), inset 3px 0 18px rgba(185,28,28,0.22), inset -3px 0 18px rgba(56,189,248,0.16)',
                }}
              >
                <div className="absolute inset-x-0 top-[28%] h-1 bg-rose-200/10" />
                <div className="absolute inset-y-0 right-4 flex items-end opacity-35">
                  <svg viewBox="0 0 120 260" className="h-[74%] w-auto">
                    <path
                      d="M64 20 C51 20 44 33 46 47 C47 56 50 63 45 71 L29 124 L26 254 L88 254 L82 119 L72 70 C70 62 76 53 76 42 C76 28 71 20 64 20 Z"
                      fill="#030202"
                    />
                  </svg>
                </div>
              </div>
            )}
            {/* 1. JOURNAL & TRUTH KEEPSAKES + LORE CODEX */}
            {hudState.activeModal === 'journal' && (
              <div className="max-w-2xl w-full m-auto max-h-full flex flex-col rounded-lg border border-[#6a523b] bg-[#15110d] p-3.5 sm:p-5 gap-3 shadow-2xl">
                <div className="flex items-center justify-between gap-2 border-b border-stone-800 pb-2.5 shrink-0">
                  <div className="min-w-0">
                    <h3 className="text-base sm:text-lg font-editorial font-bold text-amber-200 truncate">
                      Hồ Sơ Cô Sơn · Kỷ Vật {hudState.collectedKeepsakeIds.length}/{TRUTH_KEEPSAKES.length} ({keepsakePct}%)
                    </h3>
                    <p className="text-xs text-stone-400 truncate">{currentObjective}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[38px] min-w-[38px] rounded-lg border border-stone-700 bg-stone-900 flex items-center justify-center cursor-pointer shrink-0"
                    aria-label="Đóng nhật ký"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Codex Tabs */}
                <div className="flex flex-wrap items-center gap-2 border-b border-stone-800 pb-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setJournalTab('keepsakes')}
                    className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      journalTab === 'keepsakes'
                        ? 'border-amber-500/70 bg-amber-950/50 text-amber-200'
                        : 'border-stone-800 bg-stone-900/70 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    Kỷ Vật Sự Thật ({hudState.collectedKeepsakeIds.length}/{TRUTH_KEEPSAKES.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setJournalTab('lore')}
                    className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                      journalTab === 'lore'
                        ? 'border-amber-500/70 bg-amber-950/50 text-amber-200'
                        : 'border-stone-800 bg-stone-900/70 text-stone-400 hover:text-stone-200'
                    }`}
                  >
                    Ký Ức & Tư Liệu ({hudState.collectedLoreIds.length}/{STORY_LORE_ENTRIES.length})
                  </button>
                </div>

                {journalTab === 'keepsakes' ? (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
                    {[...TRUTH_KEEPSAKES]
                      .sort((a, b) => {
                        const aOwned = hudState.collectedKeepsakeIds.includes(a.id) ? 0 : 1;
                        const bOwned = hudState.collectedKeepsakeIds.includes(b.id) ? 0 : 1;
                        return aOwned - bOwned;
                      })
                      .map((ks) => {
                      const owned = hudState.collectedKeepsakeIds.includes(ks.id);
                      return (
                        <div
                          key={ks.id}
                          className={`rounded-xl border p-3.5 ${
                            owned
                              ? 'border-amber-600/40 bg-stone-900/90'
                              : 'border-stone-800 bg-stone-950/60 opacity-65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-amber-200">
                              {owned ? ks.title : `Kỷ vật Hồi ${ks.act} — Chưa thu thập`}
                            </span>
                            <span className="text-[11px] font-mono text-stone-400">{ks.subtitle}</span>
                          </div>
                          {owned && (
                            <div className="mt-2 space-y-1.5">
                              <p className="text-xs text-stone-300">{ks.description}</p>
                              <p className="text-sm font-editorial italic text-amber-100/95 rounded-lg border border-stone-800 bg-black/45 p-2.5 leading-relaxed">
                                {ks.diaryText}
                              </p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex-1 min-h-0 overflow-y-auto space-y-2.5 pr-1">
                    {[...STORY_LORE_ENTRIES]
                      .sort((a, b) => {
                        const aOwned = hudState.collectedLoreIds.includes(a.id) ? 0 : 1;
                        const bOwned = hudState.collectedLoreIds.includes(b.id) ? 0 : 1;
                        return aOwned - bOwned;
                      })
                      .map((lore) => {
                      const owned = hudState.collectedLoreIds.includes(lore.id);
                      const showSecret =
                        (lore.id === 'lore-7-darkroom-ledger' &&
                          hudState.flags.darkroom_drawer_opened) ||
                        (lore.id === 'lore-10-to-vien-1986' &&
                          hudState.flags.offered_qingming_tribute);
                      return (
                        <div
                          key={lore.id}
                          className={`rounded-xl border p-3.5 ${
                            owned
                              ? 'border-amber-600/40 bg-stone-900/90'
                              : 'border-stone-800 bg-stone-950/60 opacity-60'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-amber-200">
                              {owned ? lore.title : `Mảnh ký ức Hồi ${lore.act} — Chưa khám phá`}
                            </span>
                            <span className="text-[11px] font-mono text-stone-400">
                              {lore.location}
                            </span>
                          </div>
                          {owned && (
                            <div className="mt-2 space-y-1.5">
                              <p className="text-xs font-editorial italic text-amber-300">
                                {lore.quote}
                              </p>
                              <p className="text-xs text-stone-300 leading-relaxed">{lore.body}</p>
                              {showSecret && lore.secretBody && (
                                <p className="text-xs text-rose-200 rounded-lg border border-rose-900/60 bg-rose-950/30 p-2.5 leading-relaxed">
                                  {lore.secretBody}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {hudState.inventory.length > 0 && (
                  <div className="pt-3 border-t border-stone-800 flex flex-wrap items-center gap-2 text-xs text-stone-300">
                    <span className="font-mono text-stone-400">Vật phẩm:</span>
                    {hudState.inventory.map((id, idx) => (
                      <span key={id}>
                        {idx > 0 && <span className="mx-1 text-stone-600">·</span>}
                        {INVENTORY_ITEMS[id].name}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* 1B. MEMORY ECHO MODAL (ENVIRONMENTAL STORYTELLING & 1986 TO VIEN) */}
            {hudState.activeModal === 'memory_echo' &&
              (() => {
                const entry = STORY_LORE_ENTRIES.find((l) => l.id === hudState.activeLoreId);
                if (!entry) return null;
                const showSecret =
                  (entry.id === 'lore-7-darkroom-ledger' &&
                    hudState.flags.darkroom_drawer_opened) ||
                  (entry.id === 'lore-10-to-vien-1986' &&
                    hudState.flags.offered_qingming_tribute);
                return (
                  <div className="max-w-lg w-full m-auto rounded-2xl border border-amber-700/50 bg-[#15110e] p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3 border-b border-stone-800 pb-3">
                      <div className="space-y-0.5">
                        <div className="text-[11px] font-mono text-amber-400">
                          {entry.location} · {entry.speaker}
                        </div>
                        <h3 className="text-lg font-editorial font-bold text-stone-100">
                          {entry.title}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          commitState({
                            ...stateRef.current,
                            activeModal: 'none',
                            activeLoreId: null,
                          })
                        }
                        className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-700 flex items-center justify-center cursor-pointer shrink-0"
                        aria-label="Đóng ký ức"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <p className="text-sm font-editorial italic text-amber-200 bg-black/50 p-3.5 rounded-xl border border-stone-800 leading-relaxed">
                      {entry.quote}
                    </p>

                    <p className="text-xs sm:text-sm text-stone-200 leading-relaxed">
                      {entry.body}
                    </p>

                    {entry.secretBody && (
                      <div
                        className={`rounded-xl border p-3 text-xs leading-relaxed ${
                          showSecret
                            ? 'border-amber-500/50 bg-amber-950/30 text-amber-100'
                            : 'border-stone-800 bg-stone-950/80 text-stone-400'
                        }`}
                      >
                        {showSecret
                          ? entry.secretBody
                          : entry.id === 'lore-7-darkroom-ledger'
                            ? 'Ngăn kéo dưới khóa chặt. Cần Chìa Khóa Phòng Rửa Ảnh (tìm trong Âm Giới của Phòng Phát Thanh).'
                            : 'Bạn có thể tìm Xấp Tiền Vàng Mã (Sân Trường) hoặc Chén Rượu Tế (Cô Sơn 1986) để dâng hương tại bia đá này.'}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        commitState({
                          ...stateRef.current,
                          activeModal: 'none',
                          activeLoreId: null,
                        })
                      }
                      className="w-full min-h-[42px] rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer transition-colors"
                    >
                      Lưu Vào Sổ Ký Ức
                    </button>
                  </div>
                );
              })()}

            {/* 2. NGŨ HÀNH SPIRIT TABLETS (ACT 1) */}
            {hudState.activeModal === 'wuxing_puzzle' && (
              <div className="max-w-md w-full m-auto rounded-2xl border border-red-800/50 bg-[#150f0d] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-editorial font-bold text-amber-200">
                    Bàn Thờ Ngũ Hành — Hóa Vàng & Thắp Nhang
                  </h3>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-700 flex items-center justify-center cursor-pointer"
                    aria-label="Đóng bàn thờ"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  Lá bùa trên cổng sắt ghi quy luật tương sinh — tương khắc cổ: lần lượt thắp đúng 3 nguyên tố{' '}
                  <em className="text-amber-200">vàng tạo nước, nước dập lửa</em>.
                </p>
                <div className="flex items-center justify-between text-xs font-mono text-stone-300 bg-black/50 px-3 py-2.5 rounded-lg border border-stone-800">
                  <span>Thứ tự đã thắp</span>
                  <span className="text-amber-300 font-bold">
                    {hudState.wuxingSequence.length === 0
                      ? 'Chưa đặt'
                      : hudState.wuxingSequence.join(' → ')}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {(
                    [
                      { el: 'Kim', han: '金' },
                      { el: 'Thủy', han: '水' },
                      { el: 'Hỏa', han: '火' },
                    ] as const
                  ).map(({ el, han }) => (
                    <button
                      key={el}
                      type="button"
                      onClick={() => handleWuxingPick(el)}
                      className="min-h-[64px] rounded-xl border border-amber-700/50 bg-stone-900 hover:bg-amber-950/60 flex flex-col items-center justify-center gap-0.5 cursor-pointer transition-colors"
                    >
                      <span className="text-lg font-editorial text-amber-300">{han}</span>
                      <span className="text-xs font-semibold text-stone-100">{el}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 2B. TEACHERS' OFFICE 3-DIGIT WOODEN CIPHER BOX (4-0-5) */}
            {hudState.activeModal === 'cipher_lock' && (
              <div className="max-w-md w-full m-auto rounded-2xl border border-amber-700/50 bg-[#16110e] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Hộp Khóa Gỗ — Văn Phòng Thầy Trần
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-700 flex items-center justify-center cursor-pointer"
                    aria-label="Đóng hộp khóa"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  Gợi ý khắc dưới đáy nắp hộp:{' '}
                  <em className="text-amber-200">
                    “Ngày Tiết Thanh Minh định ước rời khỏi Cô Sơn — ghép ngày và tháng thành mật mã 3 chữ số.”
                  </em>
                </p>

                <div className="grid grid-cols-3 gap-3 bg-black/55 p-4 rounded-xl border border-stone-800">
                  {([0, 1, 2] as const).map((slot) => {
                    const val = hudState.cipherDigits[slot];
                    const adjustDigit = (delta: number) => {
                      audioRef.current?.unlock();
                      const currentDigit = stateRef.current.cipherDigits[slot];
                      const res = setCipherDigit(stateRef.current, slot, currentDigit + delta);
                      if (res.solved) {
                        audioRef.current?.playAltarChime();
                        rendererRef.current?.triggerShake(4.5);
                      } else {
                        audioRef.current?.playRadioStaticStep(0.3);
                      }
                      commitState(res.next);
                    };
                    return (
                      <div key={slot} className="flex flex-col items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => adjustDigit(1)}
                          aria-label={`Tăng chữ số thứ ${slot + 1}`}
                          className="w-full min-h-[34px] rounded-lg border border-stone-700 bg-stone-900 hover:border-amber-500 flex items-center justify-center cursor-pointer"
                        >
                          <ChevronUp className="w-4 h-4 text-amber-300" />
                        </button>
                        <div className="w-full py-2.5 rounded-lg border border-amber-700/40 bg-stone-950 text-center text-2xl font-mono font-bold text-amber-200 tabular-nums">
                          {val}
                        </div>
                        <button
                          type="button"
                          onClick={() => adjustDigit(-1)}
                          aria-label={`Giảm chữ số thứ ${slot + 1}`}
                          className="w-full min-h-[34px] rounded-lg border border-stone-700 bg-stone-900 hover:border-amber-500 flex items-center justify-center cursor-pointer"
                        >
                          <ChevronDown className="w-4 h-4 text-amber-300" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 3. VINTAGE TRANSISTOR RADIO DIAL (ACT 2: 104.7 MHz & ACT 3 SECRET: 109.2 MHz) */}
            {hudState.activeModal === 'radio_tuner' && (
              <div className="max-w-md w-full m-auto rounded-2xl border border-amber-700/40 bg-[#14110f] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Đài Bán Dẫn ({hudState.act <= 2 ? 'Hồi 2 · Âm Dương' : 'Hồi 3 · Sóng Bí Mật'})
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-700 flex items-center justify-center cursor-pointer"
                    aria-label="Đóng đài bán dẫn"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  {hudState.act <= 2
                    ? 'Xoay núm dò vùng FM cao (>104 MHz) cho tới khi tiếng nhiễu tắt và giọng nói lạ cất lên.'
                    : 'Dò sâu vùng FM cuối (>109 MHz) để bắt lại sóng bí mật của Nhóm Đọc Sách — manh mối mở True Ending.'}
                </p>

                <div className="rounded-xl border border-stone-700 bg-black p-4 space-y-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-mono font-bold text-amber-300 tabular-nums">
                      {hudState.radioFrequency.toFixed(1)} MHz
                    </span>
                    <span className="text-[11px] font-mono text-stone-400 tabular-nums">
                      Tín hiệu {radioSignalStrength}%
                    </span>
                  </div>

                  {/* Signal Strength Bar */}
                  <div className="h-1.5 w-full rounded-sm bg-stone-800 overflow-hidden">
                    <div
                      className={`h-full transition-all ${
                        radioSignalStrength > 85 ? 'bg-amber-400' : 'bg-rose-500'
                      }`}
                      style={{ width: `${radioSignalStrength}%` }}
                    />
                  </div>

                  <input
                    type="range"
                    min={88.0}
                    max={112.0}
                    step={0.1}
                    value={hudState.radioFrequency}
                    onChange={(e) => handleRadioChange(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                    aria-label="Dò tần số radio"
                  />

                  <div className="flex items-center justify-center gap-2">
                    {[-1.0, -0.1, 0.1, 1.0].map((delta) => (
                      <button
                        key={delta}
                        type="button"
                        onClick={() => handleRadioChange(hudState.radioFrequency + delta)}
                        className="min-h-[36px] px-3 rounded-lg border border-stone-700 bg-stone-900 hover:border-amber-500 text-xs font-mono cursor-pointer transition-colors"
                      >
                        {delta > 0 ? `+${delta.toFixed(1)}` : delta.toFixed(1)}
                      </button>
                    ))}
                  </div>
                </div>

                {(hudState.act <= 2 ? hudState.radioTunedAct2 : hudState.radioSecretAct3Solved) && (
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="w-full min-h-[42px] rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Đã Khớp Sóng · Tiếp Tục
                  </button>
                )}
              </div>
            )}

            {/* 4. DARKROOM 35MM NEGATIVE FILM REVEAL (ACT 2 CLIMAX) */}
            {hudState.activeModal === 'darkroom_reveal' && (
              <div className="max-w-lg w-full m-auto rounded-2xl border border-red-800/70 bg-[#1a0507] p-5 space-y-4">
                <h3 className="text-lg font-editorial font-bold text-red-200">
                  Khay Thuốc Hiện Hình — Ánh Đèn Đỏ
                </h3>
                {/* 35mm Film Strip Perforation Frame */}
                <div className="rounded-xl border border-red-900/70 bg-black/80 p-4 space-y-2.5 text-xs text-stone-200 leading-relaxed">
                  <div className="flex justify-between gap-1 opacity-40" aria-hidden="true">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <span key={i} className="w-3 h-1.5 rounded-xs bg-red-300/60" />
                    ))}
                  </div>
                  <p className="pt-1">
                    Dưới ánh sáng đỏ quạch của phòng rửa ảnh, bức ảnh âm bản tự hiện lên bàn tay
                    nữ sinh run rẩy đưa tờ danh sách cho Trương Vệ Quốc.
                  </p>
                  <p className="font-editorial text-sm italic text-red-200">
                    “Không phải bàn tay bị cưỡng ép... Chính sự ghen tuông khi thấy Tô Dao được thầy
                    Trần ưu ái đã đẩy mình đến bước đường này.”
                  </p>
                  <div className="flex justify-between gap-1 pt-1 opacity-40" aria-hidden="true">
                    {Array.from({ length: 12 }).map((_, i) => (
                      <span key={i} className="w-3 h-1.5 rounded-xs bg-red-300/60" />
                    ))}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                  className="w-full min-h-[42px] rounded-xl bg-red-800 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  Đóng & Tiến Vào Hội Trường Lớn (Hồi 3)
                </button>
              </div>
            )}

            {/* 5. SHADOW PUPPET THEATRE (ACT 3) */}
            {hudState.activeModal === 'puppet_theatre' && (
              <div className="max-w-2xl w-full m-auto rounded-2xl border border-amber-700/50 bg-[#16110e] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Sân Khấu Bì Ảnh Hí — Tái Hiện Đêm Phản Bội
                    </h3>
                    <p className="text-xs text-stone-400">
                      Chọn lần lượt 2 màn rối để hoán đổi, khôi phục đúng diễn biến đêm phản bội từ mở màn tới kết cục.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-lg border border-stone-700 flex items-center justify-center cursor-pointer"
                    aria-label="Đóng sân khấu rối"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {hudState.puppetOrder.map((sceneId, idx) => {
                    const card = PUPPET_SCENES[sceneId];
                    const isPicked = selectedPuppetSlot === idx;
                    return (
                      <button
                        key={`${idx}-${sceneId}`}
                        type="button"
                        onClick={() => handlePuppetClick(idx)}
                        className={`text-left rounded-xl border p-3.5 transition-colors cursor-pointer space-y-1 ${
                          isPicked
                            ? 'border-amber-400 bg-amber-950/50'
                            : hudState.puppetsSolved
                              ? 'border-emerald-600/50 bg-emerald-950/30'
                              : 'border-stone-700 bg-stone-900/80 hover:border-amber-600'
                        }`}
                      >
                        <div className="text-[11px] font-mono text-amber-400">
                          Ô #{idx + 1} · Màn {card.roman}
                        </div>
                        <div className="text-xs font-semibold text-stone-100">{card.title}</div>
                        <p className="text-xs text-stone-300 leading-relaxed">{card.detail}</p>
                      </button>
                    );
                  })}
                </div>

                {hudState.puppetsSolved && (
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="w-full min-h-[42px] rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Mở Lối Sang Khu Biệt Giam
                  </button>
                )}
              </div>
            )}

            {/* 2C. INFIRMARY GRANDFATHER CLOCK PUZZLE (02:15) */}
            {hudState.activeModal === 'clock_puzzle' && (
              <div className="max-w-md w-full m-auto rounded-lg border border-[#6a523b] bg-[#16110d] p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Đồng Hồ Quả Lắc Phòng Y Tế
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-md border border-[#5c4838] flex items-center justify-center cursor-pointer"
                    aria-label="Đóng đồng hồ"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  Tủ thuốc khóa bằng cơ cấu quả lắc. Chỉnh kim về đúng thời khắc cầu Cô Sơn bị lũ cuốn trôi ghi trong Sổ Trực Y Tá (tra lại trong Nhật ký [J] nếu quên).
                </p>

                <div className="rounded-lg border border-[#4d3c2d] bg-[#0b0908] p-4 flex flex-col items-center gap-3">
                  <div className="text-3xl font-mono font-bold text-amber-200 tabular-nums tracking-widest">
                    {String(hudState.clockHour).padStart(2, '0')}:
                    {String(hudState.clockMinute).padStart(2, '0')}
                  </div>
                  <div className="flex items-center gap-4">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-mono text-stone-400">Giờ</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            audioRef.current?.unlock();
                            const res = setInfirmaryClock(
                              stateRef.current,
                              stateRef.current.clockHour - 1,
                              stateRef.current.clockMinute
                            );
                            audioRef.current?.playClockTick(res.solved);
                            commitState(res.next);
                          }}
                          className="min-h-[36px] px-3 rounded-md border border-[#5c4838] bg-[#1e1712] hover:border-amber-500 text-xs font-mono cursor-pointer"
                        >
                          -1h
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            audioRef.current?.unlock();
                            const res = setInfirmaryClock(
                              stateRef.current,
                              stateRef.current.clockHour + 1,
                              stateRef.current.clockMinute
                            );
                            audioRef.current?.playClockTick(res.solved);
                            commitState(res.next);
                          }}
                          className="min-h-[36px] px-3 rounded-md border border-[#5c4838] bg-[#1e1712] hover:border-amber-500 text-xs font-mono cursor-pointer"
                        >
                          +1h
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[11px] font-mono text-stone-400">Phút</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            audioRef.current?.unlock();
                            const res = setInfirmaryClock(
                              stateRef.current,
                              stateRef.current.clockHour,
                              stateRef.current.clockMinute - 5
                            );
                            audioRef.current?.playClockTick(res.solved);
                            commitState(res.next);
                          }}
                          className="min-h-[36px] px-3 rounded-md border border-[#5c4838] bg-[#1e1712] hover:border-amber-500 text-xs font-mono cursor-pointer"
                        >
                          -5m
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            audioRef.current?.unlock();
                            const res = setInfirmaryClock(
                              stateRef.current,
                              stateRef.current.clockHour,
                              stateRef.current.clockMinute + 5
                            );
                            audioRef.current?.playClockTick(res.solved);
                            commitState(res.next);
                          }}
                          className="min-h-[36px] px-3 rounded-md border border-[#5c4838] bg-[#1e1712] hover:border-amber-500 text-xs font-mono cursor-pointer"
                        >
                          +5m
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 3B. FORBIDDEN LIBRARY BOOKSHELF CIPHER (ACT 2) */}
            {hudState.activeModal === 'bookshelf_cipher' && (
              <div className="max-w-lg w-full m-auto rounded-lg border border-[#6a523b] bg-[#16110d] p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Library className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Giá Sách Bí Mật Nhóm Đọc Sách
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-md border border-[#5c4838] flex items-center justify-center cursor-pointer"
                    aria-label="Đóng giá sách"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  Chọn lần lượt 2 cuốn sách để hoán đổi vị trí, sắp xếp lại đúng trình tự truyền đọc đêm thứ Bảy theo số tập ghi trên gáy.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {hudState.bookshelfOrder.map((bookId, idx) => {
                    const book = BANNED_BOOKS[bookId];
                    const picked = selectedBookSlot === idx;
                    return (
                      <button
                        key={`${idx}-${bookId}`}
                        type="button"
                        onClick={() => handleBookSlotClick(idx)}
                        className={`text-left rounded-md border p-3 transition-colors cursor-pointer space-y-1 ${
                          picked
                            ? 'border-amber-400 bg-amber-950/60'
                            : hudState.bookshelfSolved
                              ? 'border-emerald-600/60 bg-emerald-950/35'
                              : `${book.spineTone} hover:border-amber-500`
                        }`}
                      >
                        <div className="text-[11px] font-mono text-amber-300">
                          Ngăn #{idx + 1} · Tập {book.roman}
                        </div>
                        <div className="text-xs font-semibold text-stone-100 leading-snug">
                          {book.title}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {hudState.bookshelfSolved && (
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="w-full min-h-[42px] rounded-md bg-amber-800 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    Đã Mở Niêm Phong Phòng Rửa Ảnh · Đóng
                  </button>
                )}
              </div>
            )}

            {/* 5B. UPRIGHT PIANO PUZZLE (ACT 3 — MUSIC CLASSROOM) */}
            {hudState.activeModal === 'piano_puzzle' && (
              <div className="max-w-lg w-full m-auto rounded-lg border border-[#6a523b] bg-[#15110d] p-5 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Music className="w-4 h-4 text-amber-400" aria-hidden="true" />
                    <h3 className="text-lg font-editorial font-bold text-amber-200">
                      Dương Cầm Phòng Nhạc Cũ — “Tiếng Sáo Cô Sơn”
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => commitState({ ...stateRef.current, activeModal: 'none' })}
                    className="min-h-[36px] min-w-[36px] rounded-md border border-[#5c4838] flex items-center justify-center cursor-pointer"
                    aria-label="Đóng đàn dương cầm"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <p className="text-xs text-stone-300 leading-relaxed">
                  {hudState.inventory.includes('music_sheet')
                    ? 'Theo bản nhạc viết tay của Tô Dao nhặt ở Hội Trường: gõ đúng 4 phím mở đầu (Đồ → Mi → Sol → Rê).'
                    : 'Hãy tìm bản nhạc viết tay rơi trên hàng ghế đầu Hội Trường để biết đúng 4 phím mở đầu khúc nhạc thầy Trần và Tô Dao thường đệm.'}
                </p>

                <div className="flex items-center justify-between text-xs font-mono text-stone-300 bg-[#0b0908] px-3 py-2 rounded-md border border-[#4d3c2d]">
                  <span>Nốt đã gõ</span>
                  <span className="text-amber-300 font-bold">
                    {hudState.pianoSequence.length === 0
                      ? 'Chưa gõ'
                      : hudState.pianoSequence.join(' → ')}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-2 pt-1">
                  {PIANO_KEYS.map((k) => (
                    <button
                      key={k.note}
                      type="button"
                      onClick={() => handlePianoKeyClick(k.note, k.freq)}
                      className="min-h-[84px] rounded-b-md border border-[#6a523b] bg-[#ebe2d0] hover:bg-[#faf3e4] active:bg-amber-200 text-[#18130e] flex flex-col items-center justify-end pb-2.5 gap-1 cursor-pointer transition-colors shadow-md"
                    >
                      <span className="w-4 h-8 bg-[#181411] rounded-b-xs mb-auto opacity-85" />
                      <span className="text-xs font-bold font-editorial">{k.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* 6. FINAL INTERROGATION TRIAL (ACT 4 CLIMAX) */}
            {hudState.activeModal === 'interrogation_trial' && (
              <div className="max-w-xl w-full m-auto rounded-lg border border-[#6a523b] bg-[#12100f] p-5 space-y-4 shadow-2xl">
                <div className="space-y-1">
                  <div className="text-xs font-mono text-rose-400">
                    Hồi 4 · Phiên Tòa Của Linh Hồn ({hudState.interrogationStep + 1}/{INTERROGATION_PROMPTS.length})
                  </div>
                  <h3 className="text-lg font-editorial font-bold text-stone-100">
                    Bóng Ma Lâm Tĩnh đối diện qua bàn gỗ hỏi:
                  </h3>
                  <p className="text-xs font-editorial italic text-stone-400">
                    {INTERROGATION_PROMPTS[hudState.interrogationStep].echo}
                  </p>
                </div>

                <p className="text-sm sm:text-base font-editorial text-amber-100 leading-relaxed bg-black/55 p-4 rounded-xl border border-stone-800">
                  “{INTERROGATION_PROMPTS[hudState.interrogationStep].question}”
                </p>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => commitState(answerInterrogationStep(stateRef.current, true))}
                    className="w-full text-left min-h-[48px] px-4 py-3 rounded-xl border border-amber-700/50 bg-stone-900 hover:bg-amber-950/50 text-xs sm:text-sm text-amber-100 cursor-pointer transition-colors"
                  >
                    {INTERROGATION_PROMPTS[hudState.interrogationStep].honestLabel}
                  </button>

                  <button
                    type="button"
                    onClick={() => commitState(answerInterrogationStep(stateRef.current, false))}
                    className="w-full text-left min-h-[48px] px-4 py-3 rounded-xl border border-stone-700 bg-stone-950 hover:bg-rose-950/40 text-xs sm:text-sm text-stone-300 cursor-pointer transition-colors"
                  >
                    {INTERROGATION_PROMPTS[hudState.interrogationStep].denialLabel}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ENDING SUMMARY / GAMEOVER OVERLAY */}
        {screenMode === 'gameover' && (
          <div className="absolute inset-0 bg-[#080606]/92 flex p-3 sm:p-4 overflow-y-auto z-30">
            <div className="max-w-xl w-full m-auto rounded-lg border border-[#6a523b] bg-[#14100d] p-6 space-y-4 shadow-2xl">
              <div className={`inline-block text-[11px] font-mono px-2.5 py-1 rounded border ${endingInfo.accentClass}`}>
                {endingInfo.tag}
              </div>

              <h3 className="text-2xl font-editorial font-bold text-stone-100">
                {endingInfo.title}
              </h3>

              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                {endingInfo.summary}
              </p>

              <div className="rounded-xl border border-stone-800 bg-black/60 p-4 text-sm font-editorial italic text-amber-100 leading-relaxed">
                {endingInfo.epilogue}
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center text-xs tabular-nums">
                <div className="rounded-xl border border-stone-800 bg-stone-950 p-2.5">
                  <div className="text-stone-400 text-[11px]">Kỷ vật Sự thật</div>
                  <div className="font-mono font-bold text-amber-300">
                    {hudState.collectedKeepsakeIds.length}/{TRUTH_KEEPSAKES.length} ({keepsakePct}%)
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-950 p-2.5">
                  <div className="text-stone-400 text-[11px]">Tần số 109.2 MHz</div>
                  <div className="font-mono font-bold text-sky-300">
                    {hudState.radioSecretAct3Solved ? 'Đã giải mã' : 'Chưa mở'}
                  </div>
                </div>
                <div className="rounded-xl border border-stone-800 bg-stone-950 p-2.5">
                  <div className="text-stone-400 text-[11px]">Sụp đổ tâm trí</div>
                  <div className="font-mono font-bold text-rose-300">
                    {hudState.sanityBottomCount} lần
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  startGame(hudState.ending === 'ending_1_loop' ? hudState.loopCount + 1 : 1)
                }
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-600 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                <span>
                  {hudState.ending === 'ending_1_loop'
                    ? `Tỉnh Dậy Trong Vòng Lặp Thứ ${hudState.loopCount + 1}`
                    : 'Chơi Lại Từ Đầu'}
                </span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Interactive Dock */}
      {screenMode === 'playing' && !hudState.deathCutscene?.active && (
        <footer className="flex flex-wrap items-center justify-between gap-2 px-2.5 sm:px-4 py-2 border-t border-[#251e19] bg-[#120e0c]">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.left = true;
              }}
              onPointerUp={stopCanvasPointer}
              onPointerLeave={stopCanvasPointer}
              className="min-h-[40px] min-w-[44px] px-3 rounded-lg border border-stone-700 bg-stone-900 active:bg-stone-800 text-xs font-mono font-semibold cursor-pointer select-none whitespace-nowrap"
              aria-label="Đi sang trái"
            >
              ← Trái
            </button>
            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.right = true;
              }}
              onPointerUp={stopCanvasPointer}
              onPointerLeave={stopCanvasPointer}
              className="min-h-[40px] min-w-[44px] px-3 rounded-lg border border-stone-700 bg-stone-900 active:bg-stone-800 text-xs font-mono font-semibold cursor-pointer select-none whitespace-nowrap"
              aria-label="Đi sang phải"
            >
              Phải →
            </button>
            <button
              type="button"
              data-testid="thanh-minh-sprint-btn"
              onPointerDown={() => {
                keysRef.current.sprint = true;
              }}
              onPointerUp={() => {
                keysRef.current.sprint = false;
              }}
              onPointerLeave={() => {
                keysRef.current.sprint = false;
              }}
              className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap transition-colors ${
                hudState.exhausted
                  ? 'border-red-800/70 bg-red-950/50 text-red-300'
                  : hudState.isRunning
                    ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200'
                    : 'border-stone-700 bg-stone-900 text-stone-200'
              }`}
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{hudState.exhausted ? 'Kiệt sức (Đi bộ)' : 'Chạy [Shift]'}</span>
            </button>
            <button
              type="button"
              onPointerDown={() => {
                keysRef.current.breath = true;
              }}
              onPointerUp={() => {
                keysRef.current.breath = false;
              }}
              onPointerLeave={() => {
                keysRef.current.breath = false;
              }}
              className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap transition-colors ${
                hudState.holdingBreath
                  ? 'border-sky-400 bg-sky-950/70 text-sky-200'
                  : 'border-stone-700 bg-stone-900 text-stone-200'
              }`}
            >
              <Wind className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nín thở</span>
            </button>
          </div>

          <div className="flex items-center gap-2 min-w-0 max-w-full overflow-hidden">
            {nearbyHotspot ? (
              <button
                type="button"
                onClick={triggerInteract}
                className="min-h-[40px] px-3.5 sm:px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer max-w-full min-w-0 overflow-hidden transition-colors"
              >
                <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate min-w-0">[E] {nearbyHotspot.label}</span>
              </button>
            ) : (
              <span className="text-xs text-stone-400 hidden sm:inline truncate">
                {sceneMeta.subtitle}
              </span>
            )}
          </div>
        </footer>
      )}
    </section>
  );
}
