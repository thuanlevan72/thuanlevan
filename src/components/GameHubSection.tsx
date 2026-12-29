import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Cat,
  ChevronDown,
  ChevronUp,
  CircleDot,
  Club,
  Code2,
  Cpu,
  Crown,
  FileSearch,
  Gamepad2,
  Ghost,
  Globe,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Network,
  Spade,
  Sparkles,
  Sprout,
  Trophy,
  Zap,
} from 'lucide-react';
import { ThemeMode } from '../utils/portfolioLogic.ts';
import { lazyWithRetry } from '../utils/lazyWithRetry.ts';
import { useLiquidPointer } from '../hooks/useLiquidPointer.ts';
import {
  extractRoomCodeFromInput,
  getGameLabel,
  type OnlineBoardGameType,
} from '../utils/onlineBoardProtocol.ts';
import {
  markResumableAutoResume,
  readLatestResumableOnlineMatch,
} from '../hooks/useOnlineBoardMatch.ts';
import { LazyLoadErrorBoundary } from './LazyLoadErrorBoundary.tsx';
import { PwaInstallButton } from './PwaInstallControls.tsx';
import { GameHubProfileModal } from './GameHubProfileModal.tsx';
import { UnifiedOnlineLobbyModal } from './UnifiedOnlineLobbyModal.tsx';

const AnomalyGameSection = lazyWithRetry(() =>
  import('./AnomalyGameSection.tsx').then((m) => ({ default: m.AnomalyGameSection }))
);
const AsmrOrganizerGameSection = lazyWithRetry(() =>
  import('./AsmrOrganizerGameSection.tsx').then((m) => ({ default: m.AsmrOrganizerGameSection }))
);
const CatFinderGameSection = lazyWithRetry(() =>
  import('./CatFinderGameSection.tsx').then((m) => ({ default: m.CatFinderGameSection }))
);
const FeAcademyGameSection = lazyWithRetry(() =>
  import('./FeAcademyGameSection.tsx').then((m) => ({ default: m.FeAcademyGameSection }))
);
const LinuxHackerGameSection = lazyWithRetry(() =>
  import('./LinuxHackerGameSection.tsx').then((m) => ({ default: m.LinuxHackerGameSection }))
);
const PrismTdGameSection = lazyWithRetry(() =>
  import('./PrismTdGameSection.tsx').then((m) => ({ default: m.PrismTdGameSection }))
);
const TrafficRouterGameSection = lazyWithRetry(() =>
  import('./TrafficRouterGameSection.tsx').then((m) => ({ default: m.TrafficRouterGameSection }))
);
const XiangqiGameSection = lazyWithRetry(() =>
  import('./XiangqiGameSection.tsx').then((m) => ({ default: m.XiangqiGameSection }))
);
const ChessGameSection = lazyWithRetry(() =>
  import('./ChessGameSection.tsx').then((m) => ({ default: m.ChessGameSection }))
);
const GoGameSection = lazyWithRetry(() => import('./GoGameSection.tsx'));
const TienLenGameSection = lazyWithRetry(() => import('./TienLenGameSection.tsx'));
const PhomGameSection = lazyWithRetry(() => import('./PhomGameSection.tsx'));
const ThanhMinhGameSection = lazyWithRetry(() =>
  import('./ThanhMinhGameSection.tsx').then((m) => ({
    default: m.ThanhMinhGameSection,
  }))
);
const CloudValleyGameSection = lazyWithRetry(() =>
  import('./cloudValley/CloudValleyGameSection.tsx').then((m) => ({
    default: m.CloudValleyGameSection,
  }))
);

type GameId =
  | 'cloud_valley'
  | 'xiangqi'
  | 'chess'
  | 'go'
  | 'tien_len'
  | 'phom'
  | 'anomaly'
  | 'thanh_minh'
  | 'asmr_organizer'
  | 'cat_finder'
  | 'prism_td'
  | 'linux_hacker'
  | 'traffic_router'
  | 'fe_academy';

export type GameHubCategoryId = 'all' | 'strategy' | 'cards' | 'casual' | 'tech';

interface GameHubCategoryMeta {
  id: Exclude<GameHubCategoryId, 'all'>;
  label: string;
  shortLabel: string;
  accentClass: string;
}

export const GAME_CATEGORIES: readonly GameHubCategoryMeta[] = [
  {
    id: 'strategy',
    label: 'Chiến Thuật & Đấu Trường',
    shortLabel: 'Chiến Thuật',
    accentClass: 'text-rose-600 dark:text-rose-400',
  },
  {
    id: 'cards',
    label: 'Bài Dân Gian Online',
    shortLabel: 'Bài Dân Gian',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    id: 'casual',
    label: 'Thư Giãn & Suy Luận',
    shortLabel: 'Thư Giãn',
    accentClass: 'text-amber-600 dark:text-amber-400',
  },
  {
    id: 'tech',
    label: 'Học Code & Kỹ Thuật',
    shortLabel: 'Học & Tech',
    accentClass: 'text-emerald-600 dark:text-emerald-400',
  },
];

interface GameCatalogItem {
  id: string;
  category: Exclude<GameHubCategoryId, 'all'>;
  title: string;
  shortTitle: string;
  subtitle: string;
  badge: string;
  playable: boolean;
  gameKey?: GameId;
}

export const GAME_CATALOG: readonly GameCatalogItem[] = [
  {
    id: 'cloud-valley',
    category: 'casual',
    title: 'Thung Lũng Mây',
    shortTitle: 'Thung Lũng Mây',
    subtitle: '2.5D Cozy Farm Sim · Lai tạo thực vật, Xưởng 3 tầng, 4 mùa & Tự động hóa Tinh Linh Đất',
    badge: '2.5D Nông Trại',
    playable: true,
    gameKey: 'cloud_valley',
  },
  {
    id: 'xiangqi',
    category: 'strategy',
    title: 'Cờ Tướng Online & AI',
    shortTitle: 'Cờ Tướng',
    subtitle: '2D Canvas · Đấu Online WebSocket, 2 Người Chơi & 10 Cấp AI (Tân Binh → Kỳ Vương)',
    badge: 'Online · 10 Cấp AI',
    playable: true,
    gameKey: 'xiangqi',
  },
  {
    id: 'chess',
    category: 'strategy',
    title: 'Cờ Vua Online & AI',
    shortTitle: 'Cờ Vua',
    subtitle: '2D Canvas · Chuẩn FIDE · Đấu Online WebSocket, 2 Người Chơi & 10 Cấp AI',
    badge: 'Online · 10 Cấp AI',
    playable: true,
    gameKey: 'chess',
  },
  {
    id: 'go',
    category: 'strategy',
    title: 'Cờ Vây Online & AI',
    shortTitle: 'Cờ Vây',
    subtitle: '9×9 / 13×13 / 19×19 · Luật Ko, Khí, Tính Đất & Komi 6.5 · Đấu Online & AI',
    badge: '9×9–19×19 · Online',
    playable: true,
    gameKey: 'go',
  },
  {
    id: 'tien-len',
    category: 'cards',
    title: 'Tiến Lên Nam & Bắc',
    shortTitle: 'Tiến Lên',
    subtitle: 'Đủ 2 luật Miền Nam (TLMN) & Miền Bắc (TLMB) · Đấu Bot AI & Phòng Online 2–4P',
    badge: '2 Luật · Online',
    playable: true,
    gameKey: 'tien_len',
  },
  {
    id: 'phom',
    category: 'cards',
    title: 'Phỏm (Tá Lả) Online',
    shortTitle: 'Phỏm',
    subtitle: '4 Vòng chuẩn luật · Ăn bài, Hạ phỏm, Gửi bài, Ù/Móm · Phòng Online 2–4P ẩn bài',
    badge: '2–4P · Online',
    playable: true,
    gameKey: 'phom',
  },
  {
    id: 'prism-td',
    category: 'strategy',
    title: 'Thủ Thành Pháo Đài',
    shortTitle: 'Pháo Đài',
    subtitle: 'Pure Gun TD · 19 Màn · Siêu Boss · 28 Súng (20 Công · 4 Hệ Điện · 4 Hỗ Trợ)',
    badge: '28 Súng · 9 Chế Độ',
    playable: true,
    gameKey: 'prism_td',
  },
  {
    id: 'cat-finder',
    category: 'casual',
    title: 'Tìm Mèo & Đồ Xinh',
    shortTitle: 'Tìm Mèo',
    subtitle: '24–27 đồ ngụy trang · +44 đồ giả · 4 mức Khó ×5 → Siêu Thần Ánh Xạ ×20',
    badge: '5 Màn · Khó ×5–×20',
    playable: true,
    gameKey: 'cat_finder',
  },
  {
    id: 'anomaly',
    category: 'casual',
    title: 'Kiểm Duyệt Hồ Sơ',
    shortTitle: 'Hồ Sơ Dị Biệt',
    subtitle: 'Minimalist Document Inspection · 12 Ngày · 60 Hồ Sơ · 3 Chế Độ & Đèn UV Pháp Y',
    badge: '12 Ngày · 3 Chế Độ',
    playable: true,
    gameKey: 'anomaly',
  },
  {
    id: 'thanh-minh',
    category: 'casual',
    title: 'Thanh Minh: Học Viện Cô Sơn (清明)',
    shortTitle: 'Thanh Minh 2.5D',
    subtitle: '2.5D Psychological Horror · Cốt truyện 4 Hồi · 4 Kết Cục · Nín thở & Radio Âm–Dương',
    badge: '2.5D Kinh Dị · 4 Hồi',
    playable: true,
    gameKey: 'thanh_minh',
  },
  {
    id: 'asmr-organizer',
    category: 'casual',
    title: 'Sắp Xếp Góc Nhỏ',
    shortTitle: 'Chuẩn OCD',
    subtitle: 'ASMR Aesthetic Organizer · Kéo xoay xếp góc pastel chuẩn OCD',
    badge: '6 Góc ASMR',
    playable: true,
    gameKey: 'asmr_organizer',
  },
  {
    id: 'fe-academy',
    category: 'tech',
    title: 'Học Viện FE 5-in-1',
    shortTitle: 'Học Viện FE',
    subtitle: 'DOM Sniper · Flex/Grid Heist · Event Loop · DevTools Bug · Component Tree Defense',
    badge: '5 Trạm FE',
    playable: true,
    gameKey: 'fe_academy',
  },
  {
    id: 'traffic-router',
    category: 'tech',
    title: 'Thiết Kế Kiến Trúc',
    shortTitle: 'Kiến Trúc',
    subtitle: '24 Hoàn Cảnh · 5 Chế Độ · CQRS Luật Dây · Kafka Buffer · SRE War-Room',
    badge: '24 Màn · 5 Chế Độ',
    playable: true,
    gameKey: 'traffic_router',
  },
  {
    id: 'linux-hacker',
    category: 'tech',
    title: 'Ubuntu CLI Production',
    shortTitle: 'Ubuntu CLI',
    subtitle: 'Incident Response · 8 Lĩnh Vực Linux → Docker → Cloud DevOps (20 Bài Thực Chiến)',
    badge: '20 Sự Cố',
    playable: true,
    gameKey: 'linux_hacker',
  },
];

interface GameHubSectionProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
}

function renderGameIcon(gameKey: GameId | undefined, isSelected: boolean) {
  if (gameKey === 'cloud_valley') {
    return (
      <Sprout
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'cat_finder') {
    return (
      <Cat
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-rose-200' : 'text-rose-500 dark:text-rose-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'anomaly') {
    return (
      <FileSearch
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-amber-300' : 'text-rose-600 dark:text-rose-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'chess') {
    return (
      <Crown
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-amber-300' : 'text-amber-600 dark:text-amber-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'go') {
    return (
      <CircleDot
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-sky-300' : 'text-slate-700 dark:text-slate-300'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'tien_len') {
    return (
      <Spade
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'phom') {
    return (
      <Club
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-amber-200' : 'text-rose-600 dark:text-rose-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'thanh_minh') {
    return (
      <Ghost
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-rose-200' : 'text-red-700 dark:text-rose-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'asmr_organizer') {
    return (
      <LayoutGrid
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-emerald-200' : 'text-emerald-600 dark:text-emerald-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'prism_td') {
    return (
      <Zap
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-cyan-300' : 'text-cyan-600 dark:text-cyan-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'linux_hacker') {
    return (
      <Code2
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'traffic_router') {
    return (
      <Network
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-sky-300' : 'text-sky-600 dark:text-sky-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  if (gameKey === 'fe_academy') {
    return (
      <Cpu
        className={`w-3.5 h-3.5 shrink-0 ${
          isSelected ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'
        }`}
        aria-hidden="true"
      />
    );
  }
  return <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />;
}

export function GameHubSection({ theme, onToggleTheme }: GameHubSectionProps) {
  const [activeGame, setActiveGame] = useState<GameId>(() => {
    if (typeof window !== 'undefined') {
      const playParam = new URLSearchParams(window.location.search).get('play');
      if (
        playParam === 'cloudvalley' ||
        playParam === 'cloud-valley' ||
        playParam === 'cloud_valley' ||
        playParam === 'thunglungmay' ||
        playParam === 'thung-lung-may' ||
        playParam === 'farm'
      ) {
        return 'cloud_valley';
      }
      if (
        playParam === 'cat' ||
        playParam === 'timmeo' ||
        playParam === 'meo' ||
        playParam === 'taphoa' ||
        playParam === 'doxinh'
      ) {
        return 'cat_finder';
      }
      if (playParam === 'anomaly') return 'anomaly';
      if (
        playParam === 'chess' ||
        playParam === 'covua' ||
        playParam === 'co-vua' ||
        playParam === 'co_vua'
      ) {
        return 'chess';
      }
      if (
        playParam === 'go' ||
        playParam === 'covay' ||
        playParam === 'co-vay' ||
        playParam === 'co_vay' ||
        playParam === 'baduk' ||
        playParam === 'weiqi'
      ) {
        return 'go';
      }
      if (
        playParam === 'tienlen' ||
        playParam === 'tien-len' ||
        playParam === 'tien_len' ||
        playParam === 'tlmn' ||
        playParam === 'tlmb'
      ) {
        return 'tien_len';
      }
      if (
        playParam === 'phom' ||
        playParam === 'tala' ||
        playParam === 'ta-la' ||
        playParam === 'ta_la'
      ) {
        return 'phom';
      }
      if (
        playParam === 'xiangqi' ||
        playParam === 'cotuong' ||
        playParam === 'co-tuong' ||
        playParam === 'co_tuong'
      ) {
        return 'xiangqi';
      }
      if (
        playParam === 'thanhminh' ||
        playParam === 'thanh-minh' ||
        playParam === 'thanh_minh' ||
        playParam === 'coson'
      ) {
        return 'thanh_minh';
      }
      if (playParam === 'asmr' || playParam === 'ocd' || playParam === 'organizer') {
        return 'asmr_organizer';
      }
      if (
        playParam === 'prism' ||
        playParam === 'prism-td' ||
        playParam === 'prism_td' ||
        playParam === 'laser' ||
        playParam === 'gun' ||
        playParam === 'td' ||
        playParam === 'turret'
      ) {
        return 'prism_td';
      }
      if (playParam === 'linux' || playParam === 'ubuntu' || playParam === 'cli' || playParam === 'hacker') {
        return 'linux_hacker';
      }
      if (playParam === 'traffic' || playParam === 'ddos' || playParam === 'arch' || playParam === 'architecture') {
        return 'traffic_router';
      }
      if (
        playParam === 'fe' ||
        playParam === 'frontend' ||
        playParam === 'css' ||
        playParam === 'dom' ||
        playParam === 'hocfe'
      ) {
        return 'fe_academy';
      }
      if (!playParam) {
        const resumable = readLatestResumableOnlineMatch();
        if (resumable?.autoResumeOnReopen) {
          return resumable.gameType;
        }
      }
    }
    return 'xiangqi';
  });

  const [initialTienLenVariant] = useState<'nam' | 'bac'>(() => {
    if (typeof window === 'undefined') return 'nam';
    const playParam = (new URLSearchParams(window.location.search).get('play') ?? '').toLowerCase();
    return playParam === 'tlmb' ? 'bac' : 'nam';
  });

  const [initialOnlineRoom, setInitialOnlineRoom] = useState<{ game: GameId; roomCode: string } | null>(() => {
    if (typeof window === 'undefined') return null;
    const params = new URLSearchParams(window.location.search);
    const cleanCode = extractRoomCodeFromInput(params.get('room') ?? '');
    if (cleanCode.length < 4) return null;
    const playParam = (params.get('play') ?? '').toLowerCase();
    if (playParam === 'chess' || playParam === 'covua' || playParam === 'co-vua' || playParam === 'co_vua') {
      return { game: 'chess', roomCode: cleanCode };
    }
    if (playParam === 'go' || playParam === 'covay' || playParam === 'co-vay' || playParam === 'co_vay' || playParam === 'baduk' || playParam === 'weiqi') {
      return { game: 'go', roomCode: cleanCode };
    }
    if (playParam === 'tienlen' || playParam === 'tien-len' || playParam === 'tien_len' || playParam === 'tlmn' || playParam === 'tlmb') {
      return { game: 'tien_len', roomCode: cleanCode };
    }
    if (playParam === 'phom' || playParam === 'tala' || playParam === 'ta-la' || playParam === 'ta_la') {
      return { game: 'phom', roomCode: cleanCode };
    }
    return { game: 'xiangqi', roomCode: cleanCode };
  });

  const [backgroundResumable, setBackgroundResumable] = useState(() =>
    readLatestResumableOnlineMatch()
  );

  useEffect(() => {
    setBackgroundResumable(readLatestResumableOnlineMatch());
  }, [activeGame]);

  const handleSwitchGameWithRoom = useCallback(
    (targetGame: OnlineBoardGameType, roomCode: string) => {
      const cleanCode = extractRoomCodeFromInput(roomCode);
      if (cleanCode.length >= 4) {
        setInitialOnlineRoom({ game: targetGame, roomCode: cleanCode });
      }
      setActiveGame(targetGame);
    },
    []
  );

  const [selectedCategory, setSelectedCategory] = useState<GameHubCategoryId>('all');
  const [hubExpanded, setHubExpanded] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [lobbyOpen, setLobbyOpen] = useState<boolean>(false);
  const liquidPointer = useLiquidPointer();

  // Listen to Spotlight / global cross-route game jump events
  useEffect(() => {
    const onSelectGame = (ev: Event) => {
      const detail = (ev as CustomEvent<{ gameKey?: string }>).detail;
      const gk = detail?.gameKey as GameId | undefined;
      if (gk && GAME_CATALOG.some((g) => g.gameKey === gk)) {
        setActiveGame(gk);
      }
    };
    window.addEventListener('thuan:select-game', onSelectGame);
    return () => window.removeEventListener('thuan:select-game', onSelectGame);
  }, []);
  const gameViewportRef = useRef<HTMLDivElement | null>(null);

  const visibleCategories =
    selectedCategory === 'all'
      ? GAME_CATEGORIES
      : GAME_CATEGORIES.filter((cat) => cat.id === selectedCategory);

  const playableGames = GAME_CATALOG.filter((g) => g.playable && g.gameKey);
  const activeGameMeta = GAME_CATALOG.find((g) => g.gameKey === activeGame);

  const exitFullscreen = useCallback(() => {
    setIsFullscreen(false);
    try {
      const orientation = screen.orientation as ScreenOrientation & { unlock?: () => void };
      orientation?.unlock?.();
    } catch {
      // Ignore unsupported orientation unlock
    }
    if (typeof document !== 'undefined' && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  }, []);

  const enterFullscreen = useCallback(() => {
    setIsFullscreen(true);
    const target = gameViewportRef.current;
    if (target && typeof target.requestFullscreen === 'function') {
      try {
        const res = target.requestFullscreen();
        if (res && typeof res.then === 'function') {
          void res
            .then(() => {
              try {
                const orientation = screen.orientation as ScreenOrientation & {
                  lock?: (mode: string) => Promise<void>;
                };
                if (typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches) {
                  void orientation?.lock?.('landscape')?.catch(() => {});
                }
              } catch {
                // Ignore orientation lock failures on browsers that restrict it
              }
            })
            .catch(() => {});
        }
      } catch {
        // Fallback smoothly to fixed viewport overlay
      }
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (isFullscreen) {
      exitFullscreen();
    } else {
      enterFullscreen();
    }
  }, [isFullscreen, enterFullscreen, exitFullscreen]);

  useEffect(() => {
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen || typeof document === 'undefined') return;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isFullscreen]);

  const tabRefs = useRef<Partial<Record<GameId, HTMLButtonElement | null>>>({});
  const hasMountedTabScrollRef = useRef(false);

  useEffect(() => {
    if (!hasMountedTabScrollRef.current) {
      hasMountedTabScrollRef.current = true;
      return;
    }
    const activeBtn = tabRefs.current[activeGame];
    if (activeBtn) {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [activeGame]);

  useEffect(() => {
    const onKeyCapture = (e: KeyboardEvent) => {
      if (e.key === 'F11') {
        e.preventDefault();
        e.stopImmediatePropagation();
        toggleFullscreen();
        return;
      }
      if (e.key === 'Escape' && isFullscreen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        exitFullscreen();
      }
    };
    window.addEventListener('keydown', onKeyCapture, { capture: true });
    return () => window.removeEventListener('keydown', onKeyCapture, { capture: true });
  }, [isFullscreen, toggleFullscreen, exitFullscreen]);

  return (
    <div id="game-hub" className="pt-2 sm:pt-3 mobile-ls:pt-0.5 pb-6 mobile-ls:pb-1 space-y-2 mobile-ls:space-y-1">
      {/* Compact Multi-Game Hub Switcher Bar */}
      <div
        role="region"
        aria-label="Kho Trò Chơi 2D Theo Danh Mục"
        {...liquidPointer}
        className="ux-liquid-glass ux-liquid-interactive rounded-xl px-2.5 py-2 sm:px-3.5 mobile-ls:px-1.5 mobile-ls:py-0.5 space-y-2 mobile-ls:space-y-1 transition-colors"
      >
        {/* Responsive 2-Tier on Mobile / Single Row on sm+ */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 mobile-ls:flex-row mobile-ls:gap-1 min-w-0">
          {/* Mobile Row 1 (icon + active game + actions) / Desktop contents */}
          <div className="flex items-center justify-between gap-2 sm:contents">
            <div className="flex items-center gap-2 shrink-0 min-w-0">
              <div
                aria-hidden="true"
                className="w-8 h-8 mobile-ls:w-6 mobile-ls:h-6 rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] flex items-center justify-center shrink-0 shadow-[0_6px_16px_-6px_rgba(22,156,104,0.48)]"
              >
                <Gamepad2 className="w-4 h-4 mobile-ls:w-3.5 mobile-ls:h-3.5" />
              </div>
              <div className="sm:block mobile-ls:hidden min-w-0 max-w-[140px] sm:max-w-[175px]">
                <p className="hidden sm:block text-[10px] font-mono uppercase tracking-[0.1em] text-[var(--ux-accent)] leading-tight">
                  Game Hub · {playableGames.length} Trò
                </p>
                <p className="text-xs font-semibold text-[var(--ux-ink)] leading-tight truncate">
                  {activeGameMeta?.shortTitle ?? 'Kho Game'}
                </p>
              </div>
            </div>

            {/* Right Action Controls: Profile + Unified Online Lobby + PWA Install + Catalog Drawer + Fullscreen */}
            <div className="flex items-center gap-1.5 mobile-ls:gap-1 shrink-0 sm:order-last">
              <button
                type="button"
                data-testid="hub-unified-lobby-btn"
                onClick={() => setLobbyOpen(true)}
                title="Sảnh Online tập trung 5 game"
                className="min-h-[40px] mobile-ls:min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 mobile-ls:px-2 mobile-ls:py-0.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 cursor-pointer whitespace-nowrap"
              >
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Sảnh Online</span>
              </button>
              <button
                type="button"
                data-testid="hub-profile-btn"
                onClick={() => setProfileOpen(true)}
                title="Hồ sơ thành tích & Backup JSON"
                className="min-h-[40px] mobile-ls:min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 mobile-ls:px-2 mobile-ls:py-0.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-[11px] font-bold text-amber-800 dark:text-amber-300 cursor-pointer whitespace-nowrap"
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Hồ Sơ</span>
              </button>
              <div className="hidden sm:block">
                <PwaInstallButton compact className="min-h-[40px] mobile-ls:min-h-[30px] px-2.5 mobile-ls:px-2 text-[11px]" />
              </div>
              <button
                type="button"
                data-testid="hub-catalog-toggle"
                onClick={() => setHubExpanded((v) => !v)}
                aria-expanded={hubExpanded}
                title="Mở / Thu gọn danh mục phân loại"
                className="min-h-[40px] mobile-ls:min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 mobile-ls:px-2 mobile-ls:py-0.5 rounded-lg border border-[var(--ux-line)] bg-[var(--ux-surface-2)] text-[11px] font-semibold text-[var(--ux-ink-2)] hover:border-[var(--ux-accent)] hover:text-[var(--ux-ink)] cursor-pointer whitespace-nowrap transition-colors"
              >
                <span className="hidden md:inline">{hubExpanded ? 'Thu gọn' : 'Danh mục'}</span>
                <span className="hidden min-[400px]:inline md:hidden">{hubExpanded ? 'Đóng' : 'Menu'}</span>
                {hubExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                data-testid="hub-fullscreen-btn"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Toàn màn hình (F11)'}
                title={isFullscreen ? 'Thoát toàn màn hình (Esc)' : 'Toàn màn hình (F11)'}
                className="ux-liquid-pill ux-btn-tactile min-h-[40px] mobile-ls:min-h-[30px] inline-flex items-center gap-1 px-2.5 py-1 mobile-ls:px-2 mobile-ls:py-0.5 rounded-lg text-[var(--ux-accent)] text-[11px] font-mono font-bold cursor-pointer whitespace-nowrap"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                <span className="hidden lg:inline">{isFullscreen ? 'Esc' : 'F11'}</span>
                <span className="hidden min-[400px]:inline lg:hidden">{isFullscreen ? 'Thu nhỏ' : 'Toàn Màn'}</span>
              </button>
            </div>
          </div>

          {/* Mobile Row 2 / Desktop Middle: 1-Row Horizontal Scrollable Quick Switcher */}
          <div
            role="tablist"
            aria-label="Chuyển nhanh trò chơi"
            className="order-last sm:order-none flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto no-scrollbar snap-x snap-proximity py-0.5"
          >
            {playableGames.map((item) => {
              const isSelected = activeGame === item.gameKey;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    if (item.gameKey) tabRefs.current[item.gameKey] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  data-testid={`hub-quick-${item.id}`}
                  title={item.subtitle}
                  onClick={() => setActiveGame(item.gameKey!)}
                  className={`snap-start inline-flex items-center gap-1.5 min-h-[40px] sm:min-h-[38px] mobile-ls:min-h-[30px] px-2.5 py-1 mobile-ls:px-2 mobile-ls:py-0.5 rounded-lg border text-xs mobile-ls:text-[11px] font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--ux-ink)] dark:bg-[var(--ux-accent)] text-[var(--ux-surface)] dark:text-[var(--ux-accent-ink)] border-transparent shadow-xs'
                      : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] border-[var(--ux-line)] hover:border-[var(--ux-accent)] hover:text-[var(--ux-ink)]'
                  }`}
                >
                  {renderGameIcon(item.gameKey, isSelected)}
                  <span>{item.shortTitle}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Collapsible Categorized Game Drawer */}
        {hubExpanded && (
          <div className="ux-drawer-down pt-2 border-t border-[var(--ux-line)] space-y-2.5">
            <div
              role="group"
              aria-label="Lọc theo danh mục game"
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                data-testid="hub-cat-all"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[var(--ux-ink)] dark:bg-[var(--ux-accent)] text-[var(--ux-surface)] dark:text-[var(--ux-accent-ink)] border-transparent'
                    : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] border-[var(--ux-line)] hover:border-[var(--ux-accent)]'
                }`}
              >
                Tất Cả ({playableGames.length})
              </button>
              {GAME_CATEGORIES.map((cat) => {
                const count = GAME_CATALOG.filter((g) => g.category === cat.id && g.playable).length;
                const active = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    data-testid={`hub-cat-${cat.id}`}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--ux-ink)] dark:bg-[var(--ux-accent)] text-[var(--ux-surface)] dark:text-[var(--ux-accent-ink)] border-transparent'
                        : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)] border-[var(--ux-line)] hover:border-[var(--ux-accent)]'
                    }`}
                  >
                    <span className="sm:hidden">{cat.shortLabel}</span>
                    <span className="hidden sm:inline">{cat.label}</span>
                    <span className="ml-1 opacity-75 font-mono">({count})</span>
                  </button>
                );
              })}
            </div>

            <div
              aria-label="Danh sách trò chơi phân theo danh mục"
              className={`grid gap-2.5 ${
                selectedCategory === 'all' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {visibleCategories.map((cat) => {
                const items = GAME_CATALOG.filter((g) => g.category === cat.id);
                return (
                  <div
                    key={cat.id}
                    data-testid={`hub-group-${cat.id}`}
                    className="rounded-xl border border-[var(--ux-line)] bg-[var(--ux-surface-2)] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 px-0.5">
                      <span
                        className={`text-[11px] font-mono font-bold uppercase tracking-[0.08em] ${cat.accentClass}`}
                      >
                        {cat.label}
                      </span>
                      <span className="text-[10px] font-mono text-[var(--ux-ink-3)]">
                        {items.filter((i) => i.playable).length} game
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {items.map((item) => {
                        if (!item.playable || !item.gameKey) return null;
                        const isSelected = activeGame === item.gameKey;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            title={item.subtitle}
                            onClick={() => {
                              setActiveGame(item.gameKey!);
                              setHubExpanded(false);
                            }}
                            className={`max-w-full min-w-0 inline-flex flex-wrap items-center gap-1.5 min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-[var(--ux-ink)] dark:bg-[var(--ux-accent)] text-[var(--ux-surface)] dark:text-[var(--ux-accent-ink)] border-transparent shadow-xs'
                                : 'bg-[var(--ux-surface)] text-[var(--ux-ink)] border-[var(--ux-line)] hover:border-[var(--ux-accent)]'
                            }`}
                          >
                            {renderGameIcon(item.gameKey, isSelected)}
                            <span className="text-xs font-semibold leading-snug break-words">{item.title}</span>
                            <span
                              className={`text-[10px] font-mono px-1.5 py-0.5 rounded whitespace-nowrap shrink-0 ${
                                isSelected
                                  ? 'bg-white/15 dark:bg-black/15 text-amber-200 dark:text-[#0B0C12]'
                                  : 'bg-[var(--ux-surface-2)] text-[var(--ux-ink-2)]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {backgroundResumable && activeGame !== backgroundResumable.gameType && (
        <div
          data-testid="hub-background-resumable-banner"
          className="rounded-xl border border-[var(--ux-accent)]/40 bg-[var(--ux-accent-soft)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
        >
          <span className="font-medium text-[var(--ux-ink)]">
            Bạn đang có ván{' '}
            <strong>{getGameLabel(backgroundResumable.gameType)} Online</strong>{' '}
            đánh dở tại phòng <span className="font-mono font-bold">#{backgroundResumable.roomCode}</span>
            {backgroundResumable.opponentName ? ` (vs ${backgroundResumable.opponentName})` : ''}.
          </span>
          <button
            type="button"
            onClick={() => {
              markResumableAutoResume(backgroundResumable.gameType, true);
              setInitialOnlineRoom({
                game: backgroundResumable.gameType,
                roomCode: backgroundResumable.roomCode,
              });
              setActiveGame(backgroundResumable.gameType);
            }}
            className="min-h-[32px] px-3 py-1 rounded-lg bg-[var(--ux-accent)] text-[var(--ux-accent-ink)] font-bold text-xs cursor-pointer"
          >
            Quay Lại Đánh Tiếp
          </button>
        </div>
      )}

      {/* Active Game Viewport (supports native + CSS fallback Fullscreen via F11 / Esc) */}
      <div
        ref={gameViewportRef}
        data-testid="game-viewport"
        data-fullscreen={isFullscreen ? 'true' : 'false'}
        data-edge-to-edge={isFullscreen && activeGame === 'cat_finder' ? 'true' : undefined}
        className={
          isFullscreen
            ? activeGame === 'cat_finder'
              ? 'fixed inset-0 z-50 bg-[#FFF9F2] overflow-hidden overscroll-none p-0 flex flex-col'
              : 'fixed inset-0 z-50 w-full h-[100dvh] bg-[#050811] overflow-y-auto overscroll-none p-1 sm:p-2 flex flex-col'
            : 'relative overscroll-none'
        }
      >
        {isFullscreen &&
          activeGame !== 'prism_td' &&
          activeGame !== 'traffic_router' &&
          activeGame !== 'cat_finder' &&
          activeGame !== 'thanh_minh' &&
          activeGame !== 'cloud_valley' && (
          <button
            type="button"
            data-testid="hub-exit-fullscreen-btn"
            onClick={exitFullscreen}
            style={{
              top: 'max(0.5rem, env(safe-area-inset-top, 0px))',
              right: 'max(0.625rem, env(safe-area-inset-right, 0px))',
            }}
            className="fixed z-[60] min-h-[40px] px-3 py-1.5 rounded-lg bg-slate-900/95 hover:bg-slate-800 border border-sky-400/60 text-sky-200 text-xs font-mono font-bold inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden lg:inline">Esc · Thoát Toàn Màn Hình</span>
            <span className="lg:hidden">Thoát</span>
          </button>
        )}

        <div className={isFullscreen ? 'game-fs-inner w-full flex-1 flex flex-col min-h-0' : undefined}>
          <LazyLoadErrorBoundary resetKey={activeGame} label={activeGameMeta?.title ?? 'trò chơi'}>
            <Suspense
              fallback={
                <div className="min-h-[340px] rounded-2xl border border-[var(--ux-line)] bg-[var(--ux-surface)] flex flex-col items-center justify-center gap-2.5 p-6 text-center shadow-[var(--ux-shadow)]">
                  <div className="w-8 h-8 rounded-full border-2 border-[var(--ux-accent)] border-t-transparent animate-spin" />
                  <p className="text-xs font-mono text-[var(--ux-ink-2)]">
                    Đang mở {activeGameMeta?.title ?? 'trò chơi'}...
                  </p>
                </div>
              }
            >
              {activeGame === 'cloud_valley' && (
                <CloudValleyGameSection
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
              )}
              {activeGame === 'xiangqi' && (
                <XiangqiGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  initialOnlineRoomCode={
                    initialOnlineRoom?.game === 'xiangqi' ? initialOnlineRoom.roomCode : null
                  }
                  onSwitchGameWithRoom={handleSwitchGameWithRoom}
                />
              )}
              {activeGame === 'chess' && (
                <ChessGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  initialOnlineRoomCode={
                    initialOnlineRoom?.game === 'chess' ? initialOnlineRoom.roomCode : null
                  }
                  onSwitchGameWithRoom={handleSwitchGameWithRoom}
                />
              )}
              {activeGame === 'go' && (
                <GoGameSection
                  onBackHub={() => setHubExpanded(true)}
                  initialOnlineRoomCode={
                    initialOnlineRoom?.game === 'go' ? initialOnlineRoom.roomCode : null
                  }
                  onSwitchOnlineGame={handleSwitchGameWithRoom}
                />
              )}
              {activeGame === 'tien_len' && (
                <TienLenGameSection
                  onBackHub={() => setHubExpanded(true)}
                  defaultVariant={initialTienLenVariant}
                  initialOnlineRoomCode={
                    initialOnlineRoom?.game === 'tien_len' ? initialOnlineRoom.roomCode : null
                  }
                />
              )}
              {activeGame === 'phom' && (
                <PhomGameSection
                  onBackHub={() => setHubExpanded(true)}
                  initialOnlineRoomCode={
                    initialOnlineRoom?.game === 'phom' ? initialOnlineRoom.roomCode : null
                  }
                />
              )}
              {activeGame === 'cat_finder' && (
                <CatFinderGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  onExitFullscreen={exitFullscreen}
                />
              )}
              {activeGame === 'anomaly' && <AnomalyGameSection theme={theme} onToggleTheme={onToggleTheme} />}
              {activeGame === 'thanh_minh' && (
                <ThanhMinhGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  onExitFullscreen={exitFullscreen}
                />
              )}
              {activeGame === 'asmr_organizer' && (
                <AsmrOrganizerGameSection theme={theme} onToggleTheme={onToggleTheme} />
              )}
              {activeGame === 'prism_td' && (
                <PrismTdGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                  onExitFullscreen={exitFullscreen}
                />
              )}
              {activeGame === 'linux_hacker' && (
                <LinuxHackerGameSection theme={theme} onToggleTheme={onToggleTheme} />
              )}
              {activeGame === 'traffic_router' && (
                <TrafficRouterGameSection
                  theme={theme}
                  onToggleTheme={onToggleTheme}
                  isFullscreen={isFullscreen}
                  onToggleFullscreen={toggleFullscreen}
                />
              )}
              {activeGame === 'fe_academy' && (
                <FeAcademyGameSection theme={theme} onToggleTheme={onToggleTheme} />
              )}
            </Suspense>
          </LazyLoadErrorBoundary>
        </div>
      </div>

      <GameHubProfileModal open={profileOpen} onClose={() => setProfileOpen(false)} />
      <UnifiedOnlineLobbyModal
        open={lobbyOpen}
        onClose={() => setLobbyOpen(false)}
        onJoinRoom={(gt, code) => {
          const cleanCode = extractRoomCodeFromInput(code);
          if (cleanCode.length >= 4) {
            setInitialOnlineRoom({ game: gt, roomCode: cleanCode });
          }
          setActiveGame(gt);
        }}
        onOpenGameOnline={(gt) => {
          setActiveGame(gt);
        }}
      />
    </div>
  );
}
