export type BoardProfileGameId = 'xiangqi' | 'chess' | 'go';
export type CardProfileGameId = 'tien_len' | 'phom';

export interface BoardGameProfile {
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  streak: number;
  bestStreak: number;
  clearedAiLevels: number[];
}

export interface CardGameProfile {
  chips: number;
  wins: number;
  roundsPlayed: number;
  streak: number;
  bestStreak: number;
}

export interface AsmrProfile {
  bestStarsByLevel: Record<number, number>;
}

export interface GameHubProfile {
  version: 1;
  boards: Record<BoardProfileGameId, BoardGameProfile>;
  cards: Record<CardProfileGameId, CardGameProfile>;
  asmr: AsmrProfile;
}

const STORAGE_KEY = 'thuan_game_hub_profile_v1';
const DEFAULT_BOARD_ELO = 1200;
const DEFAULT_CARD_CHIPS = 5000;
const BANKRUPT_THRESHOLD = 200;
const BANKRUPT_AID_AMOUNT = 1500;
const ELO_K = 24;

function createDefaultBoardProfile(): BoardGameProfile {
  return {
    elo: DEFAULT_BOARD_ELO,
    wins: 0,
    losses: 0,
    draws: 0,
    streak: 0,
    bestStreak: 0,
    clearedAiLevels: [],
  };
}

function createDefaultCardProfile(): CardGameProfile {
  return {
    chips: DEFAULT_CARD_CHIPS,
    wins: 0,
    roundsPlayed: 0,
    streak: 0,
    bestStreak: 0,
  };
}

export function createDefaultGameHubProfile(): GameHubProfile {
  return {
    version: 1,
    boards: {
      xiangqi: createDefaultBoardProfile(),
      chess: createDefaultBoardProfile(),
      go: createDefaultBoardProfile(),
    },
    cards: {
      tien_len: createDefaultCardProfile(),
      phom: createDefaultCardProfile(),
    },
    asmr: {
      bestStarsByLevel: {},
    },
  };
}

function sanitizeInt(value: unknown, fallback: number, min = 0): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : fallback;
  return Math.max(min, num);
}

function sanitizeBoardProfile(raw: unknown): BoardGameProfile {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const clearedRaw = Array.isArray(src.clearedAiLevels) ? src.clearedAiLevels : [];
  const clearedSet = new Set<number>();
  for (const lvl of clearedRaw) {
    if (typeof lvl === 'number' && Number.isInteger(lvl) && lvl >= 1 && lvl <= 10) {
      clearedSet.add(lvl);
    }
  }
  return {
    elo: sanitizeInt(src.elo, DEFAULT_BOARD_ELO, 100),
    wins: sanitizeInt(src.wins, 0),
    losses: sanitizeInt(src.losses, 0),
    draws: sanitizeInt(src.draws, 0),
    streak: sanitizeInt(src.streak, 0),
    bestStreak: sanitizeInt(src.bestStreak, 0),
    clearedAiLevels: Array.from(clearedSet).sort((a, b) => a - b),
  };
}

function sanitizeCardProfile(raw: unknown): CardGameProfile {
  const src = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    chips: sanitizeInt(src.chips, DEFAULT_CARD_CHIPS, 0),
    wins: sanitizeInt(src.wins, 0),
    roundsPlayed: sanitizeInt(src.roundsPlayed, 0),
    streak: sanitizeInt(src.streak, 0),
    bestStreak: sanitizeInt(src.bestStreak, 0),
  };
}

function sanitizeStarsMap(raw: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const levelId = Number(k);
    if (Number.isInteger(levelId) && levelId > 0 && typeof v === 'number' && Number.isFinite(v)) {
      out[levelId] = Math.max(0, Math.min(3, Math.round(v)));
    }
  }
  return out;
}

export function loadGameHubProfile(): GameHubProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createDefaultGameHubProfile();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultGameHubProfile();
    const parsed = JSON.parse(raw) as Partial<GameHubProfile>;
    return {
      version: 1,
      boards: {
        xiangqi: sanitizeBoardProfile(parsed?.boards?.xiangqi),
        chess: sanitizeBoardProfile(parsed?.boards?.chess),
        go: sanitizeBoardProfile(parsed?.boards?.go),
      },
      cards: {
        tien_len: sanitizeCardProfile(parsed?.cards?.tien_len),
        phom: sanitizeCardProfile(parsed?.cards?.phom),
      },
      asmr: {
        bestStarsByLevel: sanitizeStarsMap(parsed?.asmr?.bestStarsByLevel),
      },
    };
  } catch {
    return createDefaultGameHubProfile();
  }
}

export function saveGameHubProfile(profile: GameHubProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeEloDelta(
  playerElo: number,
  opponentElo: number,
  outcome: 'win' | 'loss' | 'draw'
): number {
  const expected = 1 / (1 + Math.pow(10, (opponentElo - playerElo) / 400));
  const actual = outcome === 'win' ? 1 : outcome === 'draw' ? 0.5 : 0;
  return Math.round(ELO_K * (actual - expected));
}

export function recordBoardMatchResult(
  game: BoardProfileGameId,
  outcome: 'win' | 'loss' | 'draw',
  aiLevel?: number,
  baseProfile?: GameHubProfile
): { profile: GameHubProfile; eloDelta: number } {
  const current = baseProfile ? structuredClone(baseProfile) : loadGameHubProfile();
  const entry = current.boards[game];
  const oppRating = aiLevel ? 800 + aiLevel * 120 : DEFAULT_BOARD_ELO;
  const eloDelta = computeEloDelta(entry.elo, oppRating, outcome);
  entry.elo = Math.max(100, entry.elo + eloDelta);

  if (outcome === 'win') {
    entry.wins += 1;
    entry.streak += 1;
    entry.bestStreak = Math.max(entry.bestStreak, entry.streak);
    if (typeof aiLevel === 'number' && aiLevel >= 1 && aiLevel <= 10) {
      if (!entry.clearedAiLevels.includes(aiLevel)) {
        entry.clearedAiLevels.push(aiLevel);
        entry.clearedAiLevels.sort((a, b) => a - b);
      }
    }
  } else if (outcome === 'loss') {
    entry.losses += 1;
    entry.streak = 0;
  } else {
    entry.draws += 1;
  }

  saveGameHubProfile(current);
  return { profile: current, eloDelta };
}

export function applyCardRoundChips(
  game: CardProfileGameId,
  netPoints: number,
  stakePerPoint: number,
  won: boolean,
  baseProfile?: GameHubProfile
): { profile: GameHubProfile; chipDelta: number } {
  const current = baseProfile ? structuredClone(baseProfile) : loadGameHubProfile();
  const entry = current.cards[game];
  const safeStake = Math.max(1, Math.round(stakePerPoint));
  const rawDelta = Math.round(netPoints * safeStake);
  const nextChips = Math.max(0, entry.chips + rawDelta);
  const chipDelta = nextChips - entry.chips;

  entry.chips = nextChips;
  entry.roundsPlayed += 1;
  if (won) {
    entry.wins += 1;
    entry.streak += 1;
    entry.bestStreak = Math.max(entry.bestStreak, entry.streak);
  } else {
    entry.streak = 0;
  }

  saveGameHubProfile(current);
  return { profile: current, chipDelta };
}

export function claimBankruptAid(
  game: CardProfileGameId,
  baseProfile?: GameHubProfile
): { profile: GameHubProfile; granted: number } {
  const current = baseProfile ? structuredClone(baseProfile) : loadGameHubProfile();
  const entry = current.cards[game];
  if (entry.chips >= BANKRUPT_THRESHOLD) {
    return { profile: current, granted: 0 };
  }
  entry.chips += BANKRUPT_AID_AMOUNT;
  saveGameHubProfile(current);
  return { profile: current, granted: BANKRUPT_AID_AMOUNT };
}

export function recordAsmrLevelStars(
  levelId: number,
  stars: number,
  baseProfile?: GameHubProfile
): GameHubProfile {
  const current = baseProfile ? structuredClone(baseProfile) : loadGameHubProfile();
  const clamped = Math.max(0, Math.min(3, Math.round(stars)));
  const prev = current.asmr.bestStarsByLevel[levelId] ?? 0;
  if (clamped > prev) {
    current.asmr.bestStarsByLevel[levelId] = clamped;
    saveGameHubProfile(current);
  }
  return current;
}

export function formatChips(chips: number): string {
  return Math.max(0, Math.round(chips)).toLocaleString('vi-VN');
}

export const CARD_STAKE_OPTIONS = [50, 100, 250] as const;
export const CARD_BANKRUPT_THRESHOLD = BANKRUPT_THRESHOLD;
export const CARD_BANKRUPT_AID_AMOUNT = BANKRUPT_AID_AMOUNT;

const EXTRA_BACKUP_KEYS = [
  'thuan_site_locale_v1',
  'thuanle-portfolio-theme',
  'thuanle-profile-template',
  'thuanle-cv-template',
  'thuan_cat_finder_save_v1',
  'thuan_cat_finder_save_v2',
  'thuan_thanh_minh_saves_v1',
  'thuan_asmr_completed_v1',
  'thuan_fe_academy_best_xp',
] as const;

export interface GameHubBackupBundle {
  format: 'thuan_game_hub_backup_v1';
  exportedAt: string;
  profile: GameHubProfile;
  extraStorage: Record<string, string>;
}

export function exportAllGameSavesJson(baseProfile?: GameHubProfile): string {
  const profile = baseProfile ? structuredClone(baseProfile) : loadGameHubProfile();
  const extraStorage: Record<string, string> = {};
  if (typeof window !== 'undefined' && window.localStorage) {
    for (const key of EXTRA_BACKUP_KEYS) {
      try {
        const val = window.localStorage.getItem(key);
        if (val !== null) extraStorage[key] = val;
      } catch {
        // Skip unreadable key
      }
    }
  }
  const bundle: GameHubBackupBundle = {
    format: 'thuan_game_hub_backup_v1',
    exportedAt: new Date().toISOString(),
    profile,
    extraStorage,
  };
  return JSON.stringify(bundle, null, 2);
}

export function importAllGameSavesJson(
  rawJson: string
): { ok: true; restoredKeys: number; profile: GameHubProfile } | { ok: false; message: string } {
  try {
    const parsed = JSON.parse(rawJson) as Partial<GameHubBackupBundle>;
    if (!parsed || parsed.format !== 'thuan_game_hub_backup_v1' || !parsed.profile) {
      return { ok: false, message: 'File backup không đúng định dạng thuan_game_hub_backup_v1.' };
    }
    const sanitized: GameHubProfile = {
      version: 1,
      boards: {
        xiangqi: sanitizeBoardProfile(parsed.profile.boards?.xiangqi),
        chess: sanitizeBoardProfile(parsed.profile.boards?.chess),
        go: sanitizeBoardProfile(parsed.profile.boards?.go),
      },
      cards: {
        tien_len: sanitizeCardProfile(parsed.profile.cards?.tien_len),
        phom: sanitizeCardProfile(parsed.profile.cards?.phom),
      },
      asmr: {
        bestStarsByLevel: sanitizeStarsMap(parsed.profile.asmr?.bestStarsByLevel),
      },
    };
    saveGameHubProfile(sanitized);
    let restoredKeys = 1;
    if (
      typeof window !== 'undefined' &&
      window.localStorage &&
      parsed.extraStorage &&
      typeof parsed.extraStorage === 'object'
    ) {
      for (const key of EXTRA_BACKUP_KEYS) {
        const val = parsed.extraStorage[key];
        if (typeof val === 'string') {
          try {
            window.localStorage.setItem(key, val);
            restoredKeys += 1;
          } catch {
            // Skip quota errors
          }
        }
      }
    }
    return { ok: true, restoredKeys, profile: sanitized };
  } catch {
    return { ok: false, message: 'Không đọc được JSON backup. Hãy kiểm tra lại file.' };
  }
}
