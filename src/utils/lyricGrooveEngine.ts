import { Chord, Interval, Note, Scale } from 'tonal';

export type MoodStyleId =
  | 'pop-ballad'
  | 'neo-soul'
  | 'lofi-chill'
  | 'rnb'
  | 'acoustic';

export type BackingInstrumentId = 'rhodes' | 'guitar-strum' | 'piano-ballad';
export type TimeSignatureId = '4/4' | '2/4' | '3/4' | '6/8';

export type CoreArpeggioPatternId =
  | 'arp-ballad-1'
  | 'arp-ballad-2'
  | 'arp-ballad-3'
  | 'arp-country-folk'
  | 'arp-ballad-drive'
  | 'arp-percussive-slap'
  | 'arp-valse-even'
  | 'arp-valse-boom-chat'
  | 'arp-slow-rock-68'
  | 'arp-bossa-funky';

export type ConcreteArpeggioPatternId =
  | CoreArpeggioPatternId
  | 'ballad-wave'
  | 'lofi-broken'
  | 'rising-arp'
  | 'falling-arp'
  | 'pinch-plucked'
  | 'rich-block'
  | 'pop-comp';
export type ArpeggioPatternId = 'auto-song' | ConcreteArpeggioPatternId;
export type BackingPatternId = 'ballad-arpeggio' | ArpeggioPatternId;

export type RhythmStyle20Id =
  | 'pop-ballad-44'
  | 'ballad-24'
  | 'slow-ballad-44'
  | 'slow-surf-44'
  | 'blue-44'
  | 'fox-24'
  | 'march-24'
  | 'bolero-44'
  | 'rumba-44'
  | 'habenera-44'
  | 'tango-44'
  | 'bossa-nova-44'
  | 'disco-44'
  | 'pop-rock-44'
  | 'funk-44'
  | 'reggae-44'
  | 'chachacha-44'
  | 'twist-44'
  | 'valse-34'
  | 'boston-34'
  | 'slow-rock-68';

export type DrumPatternId = 'none' | 'lofi' | 'boombap' | 'ballad' | RhythmStyle20Id;
export type MelodyInstrumentId = 'piano' | 'synth' | 'guitar';
export type SectionKind =
  | 'Intro'
  | 'Verse'
  | 'Pre-Chorus'
  | 'Chorus'
  | 'Interlude'
  | 'Bridge'
  | 'Outro';

export interface SectionChordBeatItem {
  symbol: string;
  startBeat: number;
  durationBeats: number;
  arpPattern?: ConcreteArpeggioPatternId;
}

export interface SongSection {
  id: string;
  kind: SectionKind;
  label: string;
  bars: 2 | 4 | 8;
  text: string;
  chordSchedule?: SectionChordBeatItem[];
}

export interface MelodyNote {
  id: string;
  sectionId: string;
  midi: number;
  startBeat: number;
  durationBeats: number;
  velocity: number;
}

export type MelodyPlaybackMode = 'all' | 'intro-only' | 'off';

export interface SketchpadDraft {
  id: string;
  title: string;
  keyRoot: string;
  scaleMode: 'major' | 'minor';
  timeSignature?: TimeSignatureId;
  mood: MoodStyleId;
  bpm: number;
  backingInstrument: BackingInstrumentId;
  backingPattern?: BackingPatternId;
  chordArpStyles?: Record<string, ConcreteArpeggioPatternId>;
  sustainPedal?: boolean;
  metronomeEnabled?: boolean;
  drumPattern: DrumPatternId;
  melodyInstrument: MelodyInstrumentId;
  melodyMuted?: boolean;
  melodyPlaybackMode?: MelodyPlaybackMode;
  mutedMelodySectionIds?: string[];
  scaleSnap: boolean;
  sections: SongSection[];
  melodyNotes: MelodyNote[];
  updatedAt: number;
}

export function resolveBeatsPerBar(timeSignature?: TimeSignatureId | null): number {
  switch (timeSignature) {
    case '2/4':
      return 2;
    case '3/4':
    case '6/8':
      return 3;
    case '4/4':
    default:
      return 4;
  }
}

export function resolveMelodyPlaybackMode(
  draft: Pick<SketchpadDraft, 'melodyPlaybackMode' | 'melodyMuted'>
): MelodyPlaybackMode {
  if (
    draft.melodyPlaybackMode === 'all' ||
    draft.melodyPlaybackMode === 'intro-only' ||
    draft.melodyPlaybackMode === 'off'
  ) {
    return draft.melodyPlaybackMode;
  }
  return draft.melodyMuted ? 'intro-only' : 'all';
}

export function isSectionMelodyMuted(
  section: Pick<SongSection, 'id' | 'kind'>,
  mode: MelodyPlaybackMode,
  mutedSectionIds?: string[]
): boolean {
  if (mode === 'off') return true;
  if (Array.isArray(mutedSectionIds) && mutedSectionIds.includes(section.id)) {
    return true;
  }
  if (
    mode === 'intro-only' &&
    section.kind !== 'Intro' &&
    section.kind !== 'Interlude'
  ) {
    return true;
  }
  return false;
}

export interface AnchoredChord {
  symbol: string;
  charIndex: number;
  wordIndex: number;
  beatOffset: number;
  voicingShift: number;
}

export interface AnalyzedLyricWord {
  raw: string;
  clean: string;
  toneClass: 'bang' | 'trac';
  rhymeKey: string;
  rhymeGroupId: number | null;
  isDoubleRhyme: boolean;
}

export interface AnalyzedLyricLine {
  lineIndex: number;
  rawLine: string;
  lyricOnlyLine: string;
  syllableCount: number;
  chords: AnchoredChord[];
  words: AnalyzedLyricWord[];
}

export interface RhymeFamilySummary {
  groupId: number;
  rhymeKey: string;
  toneClass: 'bang' | 'trac';
  words: string[];
  count: number;
}

export interface ChordSuggestion {
  symbol: string;
  roleLabel: string;
  reason: string;
  notes: string[];
  colorLevel: 'Cơ bản' | 'Hợp âm màu' | 'II-V-I' | 'Hợp âm mượn';
}

export interface ScheduledChordEvent {
  sectionId: string;
  eventIndexInSection: number;
  symbol: string;
  startBeat: number;
  durationBeats: number;
  arpPattern: ConcreteArpeggioPatternId;
  notes: string[];
  bassNote: string;
  rightHandMidis?: number[];
  bassMidis?: number[];
}

export interface ArpeggioPatternMetaItem {
  id: ConcreteArpeggioPatternId;
  order?: number;
  group: 'Nhóm 4/4' | 'Nhóm 3/4 & 6/8' | 'Studio mở rộng';
  recommendedMeter?: TimeSignatureId;
  formula: string;
  shortLabel: string;
  label: string;
  desc: string;
  isCore: boolean;
}

export const ARPEGGIO_PATTERN_META: ArpeggioPatternMetaItem[] = [
  // 10 kiểu rải hợp âm cốt lõi — Nhóm 4/4 (6 kiểu)
  {
    id: 'arp-ballad-1',
    order: 1,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B - 3 - 2 - 1',
    shortLabel: 'Ballad 1',
    label: '1. Rải xuôi cơ bản (Ballad 1)',
    desc: 'B - 3 - 2 - 1 · 4 nốt đen chậm rãi, dùng cho đoạn mở đầu sâu lắng',
    isCore: true,
  },
  {
    id: 'arp-ballad-2',
    order: 2,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B - 3 - 2 - 3 - 1 - 3 - 2 - 3',
    shortLabel: 'Ballad 2',
    label: '2. Rải tiến – lùi (Ballad 2 / V-Pop)',
    desc: 'B - 3 - 2 - 3 - 1 - 3 - 2 - 3 · 8 nốt móc đơn quốc dân cho hầu hết nhạc trẻ ballad',
    isCore: true,
  },
  {
    id: 'arp-ballad-3',
    order: 3,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B - 3 - (2+1) - 3 - (2+1) - 3',
    shortLabel: 'Ballad 3',
    label: '3. Rải chập dây (Ballad 3)',
    desc: 'B - 3 - (2+1) - 3 - (2+1) - 3 · Móc cùng lúc dây 1 & 2 tạo độ dày ấm',
    isCore: true,
  },
  {
    id: 'arp-country-folk',
    order: 4,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B1 - (3+2+1) - B2 - (3+2+1)',
    shortLabel: 'Country/Folk',
    label: '4. Rải tách bass – chập nhịp (Country / Folk)',
    desc: 'B1 - (3+2+1) - B2 - (3+2+1) · Đánh luân phiên 2 nốt bass xen kẽ chập hợp âm',
    isCore: true,
  },
  {
    id: 'arp-ballad-drive',
    order: 5,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B - 3 - 2 - 1 - 2 - 3 - 2 - 1',
    shortLabel: 'Móc kép dồn',
    label: '5. Rải móc kép dồn (Ballad cao trào)',
    desc: 'B - 3 - 2 - 1 - 2 - 3 - 2 - 1 · Tiết tấu nhanh, dày tiếng trước khi vào điệp khúc',
    isCore: true,
  },
  {
    id: 'arp-percussive-slap',
    order: 6,
    group: 'Nhóm 4/4',
    recommendedMeter: '4/4',
    formula: 'B - 3 - 2 - [Đập] - 3 - 2 - 1 - [Đập]',
    shortLabel: 'Đập thùng',
    label: '6. Rải kết hợp đập thùng (Percussive / Slap)',
    desc: 'B - 3 - 2 - [Đập] - 3 - 2 - 1 - [Đập] · Tạo tiếng trống giả nhịp 2 & 4 ngay trên đàn',
    isCore: true,
  },
  // 10 kiểu rải hợp âm cốt lõi — Nhóm 3/4 & 6/8 (4 kiểu)
  {
    id: 'arp-valse-even',
    order: 7,
    group: 'Nhóm 3/4 & 6/8',
    recommendedMeter: '3/4',
    formula: 'B - 3 - 2 - 1 - 2 - 3',
    shortLabel: 'Valse 3 đều',
    label: '7. Rải 3 phách đều (Valse / Boston chậm)',
    desc: 'B - 3 - 2 - 1 - 2 - 3 · 6 nốt móc đơn đều nhau cho nhịp 3/4 trữ tình',
    isCore: true,
  },
  {
    id: 'arp-valse-boom-chat',
    order: 8,
    group: 'Nhóm 3/4 & 6/8',
    recommendedMeter: '3/4',
    formula: 'B - (3+2+1) - (3+2+1)',
    shortLabel: 'Bùm-Chát-Chát',
    label: '8. Rải Valse truyền thống (Bùm - Chát - Chát)',
    desc: 'B - (3+2+1) - (3+2+1) · 1 phách trầm ấm, 2 phách cao nhẹ bay bổng',
    isCore: true,
  },
  {
    id: 'arp-slow-rock-68',
    order: 9,
    group: 'Nhóm 3/4 & 6/8',
    recommendedMeter: '6/8',
    formula: 'B - 3 - 2 - 1 - 2 - 3 (6/8)',
    shortLabel: 'Slow Rock 6/8',
    label: '9. Rải Slow Rock chuẩn (nhịp 6/8)',
    desc: 'B - 3 - 2 - 1 - 2 - 3 · Nhấn mạnh vào phách 1 và phách 4 dập dìu',
    isCore: true,
  },
  {
    id: 'arp-bossa-funky',
    order: 10,
    group: 'Nhóm 3/4 & 6/8',
    recommendedMeter: '4/4',
    formula: 'Đảo phách · Ngắt tiếng (Mute)',
    shortLabel: 'Đảo phách',
    label: '10. Rải đảo phách / ngắt tiếng (Bossa / Funky)',
    desc: 'Rải nốt xen kẽ ngắt tiếng (staccato/mute), tạo độ nảy và groove phóng khoáng',
    isCore: true,
  },
  // Kiểu rải Piano / Studio mở rộng (tương thích ngược)
  {
    id: 'ballad-wave',
    group: 'Studio mở rộng',
    formula: '1 - 5 - 8 - 10',
    shortLabel: 'Sóng 1-5-8',
    label: 'Rải Sóng Ballad (1-5-8-10)',
    desc: 'Tay trái rải Bass–5–8, tay phải buông giai điệu đệm mượt',
    isCore: false,
  },
  {
    id: 'lofi-broken',
    group: 'Studio mở rộng',
    formula: 'Bass · Trì hoãn',
    shortLabel: 'Rải Lofi',
    label: 'Rải Lofi Trì Hoãn (Đan xen)',
    desc: 'Bass trầm ấm kết hợp nốt đệm rải nhẹ có khoảng nghỉ lofi',
    isCore: false,
  },
  {
    id: 'rising-arp',
    group: 'Studio mở rộng',
    formula: 'Bass → Ngọn',
    shortLabel: 'Móc lên',
    label: 'Rải Móc Lên (Bass → Ngọn)',
    desc: 'Đánh nối tiếp từng nốt từ trầm lên cao kiểu đàn dây / piano mở đầu',
    isCore: false,
  },
  {
    id: 'falling-arp',
    group: 'Studio mở rộng',
    formula: 'Cao → Trầm',
    shortLabel: 'Buông xuống',
    label: 'Rải Buông Xuống (Cao → Trầm)',
    desc: 'Ngân nốt cao sáng rồi rải rơi dần xuống giữ độ sâu lắng',
    isCore: false,
  },
  {
    id: 'pinch-plucked',
    group: 'Studio mở rộng',
    formula: 'Bass + Đôi',
    shortLabel: 'Móc đôi',
    label: 'Móc Đôi Acoustic (Bass + Đôi)',
    desc: 'Móc đồng thời bass + nốt cao ở phách mạnh, xen kẽ nốt giữa nhịp',
    isCore: false,
  },
  {
    id: 'rich-block',
    group: 'Studio mở rộng',
    formula: 'Chặn 2 tay',
    shortLabel: 'Dày 2 tay',
    label: 'Chặn Hợp Âm Dày (2 Tay)',
    desc: 'Bấm trọn khối hợp âm mở rộng, giàu lực cho điệp khúc cao trào',
    isCore: false,
  },
  {
    id: 'pop-comp',
    group: 'Studio mở rộng',
    formula: 'Chập Pop/R&B',
    shortLabel: 'Pop/R&B',
    label: 'Nhấn Nhịp Pop/R&B',
    desc: 'Đệm chập nhịp hiện đại, giữ groove chắc và có độ nảy',
    isCore: false,
  },
];

export interface RhythmStyleMetaItem {
  id: RhythmStyle20Id;
  order: number;
  group:
    | 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ'
    | 'Nhóm 2 · Nhạc Bolero & Nhạc xưa'
    | 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh'
    | 'Nhóm 4 · Nhạc 3 phách & 6 phách';
  label: string;
  meter: TimeSignatureId;
  characteristic: string;
  genres: string;
  recommendedBpm: number;
  recommendedArp: ConcreteArpeggioPatternId;
}

export const RHYTHM_STYLE_META: RhythmStyleMetaItem[] = [
  // Nhóm 1: Nhạc nhẹ, Trữ tình & Nhạc trẻ
  {
    id: 'pop-ballad-44',
    order: 1,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '1. Ballad (Pop Ballad)',
    meter: '4/4',
    characteristic: 'Êm ái, tự sự, dễ biến tấu rải hoặc quạt',
    genres: 'Nhạc trẻ V-Pop, US-UK trữ tình',
    recommendedBpm: 74,
    recommendedArp: 'arp-ballad-2',
  },
  {
    id: 'ballad-24',
    order: 2,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '1B. Ballad 2/4',
    meter: '2/4',
    characteristic: 'Ballad nhịp 2/4 êm ái, dìu dặt (Bùm - Chát - lơi nhẹ)',
    genres: 'Ballad V-Pop 2/4, Mùa Hoa Chưa Kịp Nói',
    recommendedBpm: 72,
    recommendedArp: 'arp-ballad-2',
  },
  {
    id: 'slow-ballad-44',
    order: 2,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '2. Slow (Slow Ballad)',
    meter: '4/4',
    characteristic: 'Rất chậm, thưa nốt, dàn trải sâu lắng',
    genres: 'Nhạc tình ca buồn, tiền chiến chậm',
    recommendedBpm: 62,
    recommendedArp: 'arp-ballad-1',
  },
  {
    id: 'slow-surf-44',
    order: 3,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '3. Surf (Slow Surf)',
    meter: '4/4',
    characteristic: 'Đánh móc đơn đều (8 phách nhỏ), nhẹ nhàng',
    genres: 'Nhạc Trịnh, nhạc xưa êm dịu',
    recommendedBpm: 78,
    recommendedArp: 'arp-ballad-2',
  },
  {
    id: 'blue-44',
    order: 4,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '4. Blue',
    meter: '4/4',
    characteristic: 'Có độ luyến láy swing, nhấn vào phách 2 và 4',
    genres: 'Nhạc trữ tình sâu lắng, Jazz nhẹ',
    recommendedBpm: 76,
    recommendedArp: 'arp-ballad-3',
  },
  {
    id: 'fox-24',
    order: 5,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '5. Fox',
    meter: '2/4',
    characteristic: 'Nhịp đi đều 2 phách (Bùm - Chát)',
    genres: 'Nhạc thiếu nhi, nhạc vui tươi đơn giản',
    recommendedBpm: 108,
    recommendedArp: 'arp-country-folk',
  },
  {
    id: 'march-24',
    order: 6,
    group: 'Nhóm 1 · Nhạc nhẹ, Trữ tình & Nhạc trẻ',
    label: '6. March (Hành khúc)',
    meter: '2/4',
    characteristic: 'Mạnh mẽ, dứt khoát, rộn ràng',
    genres: 'Nhạc cách mạng, cổ động',
    recommendedBpm: 116,
    recommendedArp: 'arp-country-folk',
  },
  // Nhóm 2: Nhạc Bolero & Nhạc xưa
  {
    id: 'bolero-44',
    order: 7,
    group: 'Nhóm 2 · Nhạc Bolero & Nhạc xưa',
    label: '7. Bolero',
    meter: '4/4',
    characteristic: 'Tiết tấu đặc trưng "Bùm - chát - bùm - bùm - chát"',
    genres: 'Nhạc vàng, Bolero trữ tình',
    recommendedBpm: 74,
    recommendedArp: 'arp-ballad-3',
  },
  {
    id: 'rumba-44',
    order: 8,
    group: 'Nhóm 2 · Nhạc Bolero & Nhạc xưa',
    label: '8. Rumba',
    meter: '4/4',
    characteristic: 'Tương tự Bolero nhưng nhấn phách mềm và lơi hơn',
    genres: 'Nhạc trữ tình, nhạc Pháp lời Việt',
    recommendedBpm: 82,
    recommendedArp: 'arp-ballad-3',
  },
  {
    id: 'habenera-44',
    order: 9,
    group: 'Nhóm 2 · Nhạc Bolero & Nhạc xưa',
    label: '9. Habenera',
    meter: '4/4',
    characteristic: 'Nốt bass chấm dôi tạo cảm giác lả lướt (3+3+2)',
    genres: 'Nhạc cổ điển, trữ tình sang trọng',
    recommendedBpm: 84,
    recommendedArp: 'arp-bossa-funky',
  },
  {
    id: 'tango-44',
    order: 10,
    group: 'Nhóm 2 · Nhạc Bolero & Nhạc xưa',
    label: '10. Tango',
    meter: '4/4',
    characteristic: 'Dứt khoát, ngắt tiếng đột ngột, kịch tính',
    genres: 'Nhạc xưa, nhạc khiêu vũ cổ điển',
    recommendedBpm: 112,
    recommendedArp: 'arp-bossa-funky',
  },
  {
    id: 'bossa-nova-44',
    order: 11,
    group: 'Nhóm 2 · Nhạc Bolero & Nhạc xưa',
    label: '11. Bossa Nova',
    meter: '4/4',
    characteristic: 'Đảo phách tinh tế, thư giãn, phóng khoáng',
    genres: 'Nhạc chill, Acoustic quán cà phê',
    recommendedBpm: 94,
    recommendedArp: 'arp-bossa-funky',
  },
  // Nhóm 3: Nhạc sôi động, Tiết tấu nhanh
  {
    id: 'disco-44',
    order: 12,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '12. Disco',
    meter: '4/4',
    characteristic: 'Sôi động, kick 4/4 đều tay, mở hi-hat phách và',
    genres: 'Nhạc dance, pop sôi động, remix',
    recommendedBpm: 120,
    recommendedArp: 'pop-comp',
  },
  {
    id: 'pop-rock-44',
    order: 13,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '13. Pop Rock',
    meter: '4/4',
    characteristic: 'Trống chắc khỏe, snare dồn phách 2 & 4, quạt dày',
    genres: 'Pop Rock, Rock Ballad sôi nổi',
    recommendedBpm: 114,
    recommendedArp: 'arp-ballad-drive',
  },
  {
    id: 'funk-44',
    order: 14,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '14. Funk / Funky',
    meter: '4/4',
    characteristic: 'Nhấn móc kép đảo phách, ngắt tiếng nảy giàu năng lượng',
    genres: 'Funk Pop, Nu-Disco, R&B Groove',
    recommendedBpm: 106,
    recommendedArp: 'arp-bossa-funky',
  },
  {
    id: 'reggae-44',
    order: 15,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '15. Reggae',
    meter: '4/4',
    characteristic: 'Đánh nghịch phách (phách và), trống one-drop phách 3',
    genres: 'Reggae chill, Acoustic biển đảo',
    recommendedBpm: 88,
    recommendedArp: 'arp-bossa-funky',
  },
  {
    id: 'chachacha-44',
    order: 16,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '16. Cha-cha-cha',
    meter: '4/4',
    characteristic: 'Nhịp Latin 1 - 2 - 3 - cha-cha-1 rộn rã',
    genres: 'Nhạc khiêu vũ Latin, nhạc xuân sôi nổi',
    recommendedBpm: 116,
    recommendedArp: 'arp-percussive-slap',
  },
  {
    id: 'twist-44',
    order: 17,
    group: 'Nhóm 3 · Nhạc sôi động, Tiết tấu nhanh',
    label: '17. Twist / Rock & Roll',
    meter: '4/4',
    characteristic: 'Sôi động cổ điển, nhấn snare 2 & 4 + 8th cuốn hút',
    genres: 'Rock & Roll, nhạc retro thập niên 60-70',
    recommendedBpm: 132,
    recommendedArp: 'arp-country-folk',
  },
  // Nhóm 4: Nhạc 3 phách & 6 phách
  {
    id: 'valse-34',
    order: 18,
    group: 'Nhóm 4 · Nhạc 3 phách & 6 phách',
    label: '18. Valse (Waltz)',
    meter: '3/4',
    characteristic: 'Nhịp 3/4 "Bùm - Chát - Chát" nhẹ nhàng bay bổng',
    genres: 'Nhạc trữ tình 3/4, khiêu vũ cổ điển',
    recommendedBpm: 92,
    recommendedArp: 'arp-valse-boom-chat',
  },
  {
    id: 'boston-34',
    order: 19,
    group: 'Nhóm 4 · Nhạc 3 phách & 6 phách',
    label: '19. Boston',
    meter: '3/4',
    characteristic: 'Valse chậm trữ tình, thưa và sâu lắng',
    genres: 'Tình ca 3/4 chậm, nhạc tiền chiến',
    recommendedBpm: 72,
    recommendedArp: 'arp-valse-even',
  },
  {
    id: 'slow-rock-68',
    order: 20,
    group: 'Nhóm 4 · Nhạc 3 phách & 6 phách',
    label: '20. Slow Rock',
    meter: '6/8',
    characteristic: 'Nhịp 6/8 dập dìu 6 phách, nhấn phách 1 và phách 4',
    genres: 'Slow Rock Việt, Ballad 6/8 cổ điển',
    recommendedBpm: 68,
    recommendedArp: 'arp-slow-rock-68',
  },
];

export function resolveConcreteArpPattern(
  pattern?: BackingPatternId | null
): ConcreteArpeggioPatternId | null {
  if (!pattern || pattern === 'auto-song') return null;
  if (pattern === 'ballad-arpeggio') return 'ballad-wave';
  return pattern;
}

export function resolveAutoArpeggioForChord(opts: {
  sectionKind: SectionKind;
  durationBeats: number;
  eventIndexInSection: number;
  totalEventsInSection: number;
  songMood?: MoodStyleId;
  explicitItemArp?: ConcreteArpeggioPatternId;
}): ConcreteArpeggioPatternId {
  if (opts.explicitItemArp) return opts.explicitItemArp;

  const { sectionKind, durationBeats, eventIndexInSection, totalEventsInSection, songMood } = opts;
  const isFinalCadence =
    totalEventsInSection > 1 && eventIndexInSection >= totalEventsInSection - 1;

  if (durationBeats <= 1.75) {
    return eventIndexInSection % 2 === 0 ? 'pinch-plucked' : 'falling-arp';
  }

  if (songMood === 'lofi-chill') {
    if (sectionKind === 'Intro') {
      const cycle: ConcreteArpeggioPatternId[] = [
        'rising-arp',
        'lofi-broken',
        'falling-arp',
        'ballad-wave',
      ];
      return cycle[eventIndexInSection % cycle.length];
    }
    if (sectionKind === 'Chorus') {
      if (isFinalCadence) return 'rich-block';
      const cycle: ConcreteArpeggioPatternId[] = [
        'ballad-wave',
        'lofi-broken',
        'rich-block',
        'pop-comp',
      ];
      return cycle[eventIndexInSection % cycle.length];
    }
    if (sectionKind === 'Interlude' || sectionKind === 'Outro') {
      const cycle: ConcreteArpeggioPatternId[] = ['falling-arp', 'lofi-broken', 'rising-arp'];
      return cycle[eventIndexInSection % cycle.length];
    }
    const cycle: ConcreteArpeggioPatternId[] = ['lofi-broken', 'pinch-plucked', 'ballad-wave'];
    return cycle[eventIndexInSection % cycle.length];
  }

  if (songMood === 'neo-soul' || songMood === 'rnb') {
    const cycle: ConcreteArpeggioPatternId[] = [
      'lofi-broken',
      'pop-comp',
      'rich-block',
      'falling-arp',
    ];
    return cycle[eventIndexInSection % cycle.length];
  }

  switch (sectionKind) {
    case 'Intro': {
      const cycle: ConcreteArpeggioPatternId[] = ['rising-arp', 'falling-arp', 'ballad-wave'];
      return cycle[eventIndexInSection % cycle.length];
    }
    case 'Verse': {
      const cycle: ConcreteArpeggioPatternId[] = [
        'ballad-wave',
        'pinch-plucked',
        'falling-arp',
        'rising-arp',
      ];
      return cycle[eventIndexInSection % cycle.length];
    }
    case 'Pre-Chorus': {
      if (isFinalCadence) return 'rich-block';
      const cycle: ConcreteArpeggioPatternId[] = ['rising-arp', 'ballad-wave', 'pop-comp'];
      return cycle[eventIndexInSection % cycle.length];
    }
    case 'Chorus': {
      if (isFinalCadence) return 'rich-block';
      const cycle: ConcreteArpeggioPatternId[] = [
        'rich-block',
        'ballad-wave',
        'rising-arp',
        'pinch-plucked',
      ];
      return cycle[eventIndexInSection % cycle.length];
    }
    case 'Bridge': {
      if (isFinalCadence) return 'rich-block';
      const cycle: ConcreteArpeggioPatternId[] = ['pinch-plucked', 'rising-arp', 'ballad-wave'];
      return cycle[eventIndexInSection % cycle.length];
    }
    case 'Interlude':
    case 'Outro': {
      const cycle: ConcreteArpeggioPatternId[] = ['falling-arp', 'rising-arp', 'ballad-wave'];
      return cycle[eventIndexInSection % cycle.length];
    }
    default:
      return 'ballad-wave';
  }
}

export interface PianistVoicing {
  valid: boolean;
  normalizedSymbol: string;
  bassMidis: number[];
  rightHandMidis: number[];
  bassNote: string;
  notes: string[];
}

export interface ProgressionPreset {
  id: string;
  label: string;
  desc: string;
  moodHint: MoodStyleId;
  buildChords: (keyRoot: string, scaleMode: 'major' | 'minor') => string[];
}

export interface PitchFrame {
  timeSec: number;
  freqHz: number;
  clarity: number;
}

export const MOOD_STYLE_OPTIONS: Array<{
  id: MoodStyleId;
  label: string;
  desc: string;
  defaultBpm: number;
  defaultBacking: BackingInstrumentId;
  defaultDrums: DrumPatternId;
}> = [
  {
    id: 'lofi-chill',
    label: 'Lo-fi Chill',
    desc: 'Ấm áp, maj7 & m9 thư giãn',
    defaultBpm: 82,
    defaultBacking: 'rhodes',
    defaultDrums: 'lofi',
  },
  {
    id: 'pop-ballad',
    label: 'Pop Ballad',
    desc: 'Dễ nghe, add9 & sus4 truyền cảm',
    defaultBpm: 74,
    defaultBacking: 'piano-ballad',
    defaultDrums: 'none',
  },
  {
    id: 'neo-soul',
    label: 'Neo-Soul / Jazz',
    desc: 'Vòng II-V-I, m9, 13th giàu màu sắc',
    defaultBpm: 88,
    defaultBacking: 'rhodes',
    defaultDrums: 'boombap',
  },
  {
    id: 'rnb',
    label: 'R&B',
    desc: 'Groove mượt, hợp âm mượn & m7',
    defaultBpm: 92,
    defaultBacking: 'rhodes',
    defaultDrums: 'boombap',
  },
  {
    id: 'acoustic',
    label: 'Acoustic',
    desc: 'Guitar rải mộc mạc, gần gũi',
    defaultBpm: 96,
    defaultBacking: 'guitar-strum',
    defaultDrums: 'none',
  },
];

export const KEY_ROOT_OPTIONS = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
] as const;

export function normalizeKeyRoot(rawKey: string): string {
  const trimmed = rawKey.trim();
  const direct = KEY_ROOT_OPTIONS.find((k) => k === trimmed);
  if (direct) return direct;
  const chroma = Note.chroma(trimmed);
  if (typeof chroma === 'number') {
    return KEY_ROOT_OPTIONS[chroma] ?? 'C';
  }
  return 'C';
}

export const SECTION_KIND_OPTIONS: SectionKind[] = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Interlude',
  'Bridge',
  'Outro',
];

const SHARP_TO_FLAT: Record<string, string> = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb',
};

const PITCH_NAMES_SHARP = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
];

export function stripChordTags(line: string): string {
  return line
    .replace(/\[[^\]]+\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeChordInput(raw: string): string {
  return raw.trim().replace(/\s+/g, '');
}

/**
 * Counts spoken syllables in a line (optimized for Vietnamese where each word token = 1 syllable,
 * while ignoring inline [Am7] chord markers and punctuation).
 */
export function countVietnameseSyllables(rawLine: string): number {
  const cleanLine = stripChordTags(rawLine);
  if (!cleanLine) return 0;
  const tokens = cleanLine
    .replace(/[.,!?;:"'()\-–—…/\\@#$%^&*~`+=<>[\]{}|]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((token) => /[\p{L}\p{N}]/u.test(token));
  return tokens.length;
}

const TRAC_CODEPOINTS = /[\u0301\u0309\u0303\u0323]/; // acute, hook above, tilde, dot below

/**
 * Classifies a Vietnamese syllable into Thanh Bằng (ngang / huyền) or Thanh Trắc (sắc / hỏi / ngã / nặng).
 */
export function classifyVietnameseTone(word: string): 'bang' | 'trac' {
  const nfd = word.normalize('NFD');
  return TRAC_CODEPOINTS.test(nfd) ? 'trac' : 'bang';
}

const VIET_VOWEL_BASE_MAP: Record<string, string> = {
  á: 'a', à: 'a', ả: 'a', ã: 'a', ạ: 'a',
  ă: 'a', ắ: 'a', ằ: 'a', ẳ: 'a', ẵ: 'a', ặ: 'a',
  â: 'â', ấ: 'â', ầ: 'â', ẩ: 'â', ẫ: 'â', ậ: 'â',
  é: 'e', è: 'e', ẻ: 'e', ẽ: 'e', ẹ: 'e',
  ê: 'ê', ế: 'ê', ề: 'ê', ể: 'ê', ễ: 'ê', ệ: 'ê',
  í: 'i', ì: 'i', ỉ: 'i', ĩ: 'i', ị: 'i',
  ó: 'o', ò: 'o', ỏ: 'o', õ: 'o', ọ: 'o',
  ô: 'ô', ố: 'ô', ồ: 'ô', ổ: 'ô', ỗ: 'ô', ộ: 'ô',
  ơ: 'ơ', ớ: 'ơ', ờ: 'ơ', ở: 'ơ', ỡ: 'ơ', ợ: 'ơ',
  ú: 'u', ù: 'u', ủ: 'u', ũ: 'u', ụ: 'u',
  ư: 'ư', ứ: 'ư', ừ: 'ư', ử: 'ư', ữ: 'ư', ự: 'ư',
  ý: 'i', ỳ: 'i', ỷ: 'i', ỹ: 'i', ỵ: 'i', y: 'i',
};

function stripToneMarksKeepQuality(input: string): string {
  return input
    .toLowerCase()
    .split('')
    .map((ch) => VIET_VOWEL_BASE_MAP[ch] ?? ch)
    .join('');
}

/**
 * Extracts the rhyme tail ("vần") from a Vietnamese (or Latin) word by removing initial onset consonants
 * and neutralizing tonal diacritics while preserving vowel quality (â/ê/ô/ơ/ư).
 */
export function extractVietnameseRhymeKey(rawWord: string): string {
  const cleaned = rawWord
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (!cleaned) return '';

  const normalized = stripToneMarksKeepQuality(cleaned);
  // Handle special Vietnamese onsets: qu, gi, ngh, ng, nh, ch, kh, ph, th, tr, gh
  let body = normalized;
  if (body.startsWith('qu') && body.length > 2) {
    body = 'u' + body.slice(2);
  } else if (body.startsWith('gi') && body.length > 2 && /[aâeêioôơuư]/.test(body[2])) {
    body = body.slice(2);
  } else {
    body = body.replace(/^(ngh|ng|nh|ch|kh|ph|th|tr|gh|[bcdfghklmnpqrstvwxzđ])+/u, '');
  }

  if (!body) {
    // Words like "gì" or single vowel
    const vowels = normalized.match(/[aâeêioôơuư]+$/);
    body = vowels ? vowels[0] : normalized;
  }

  // In Vietnamese rhyming (vần thông), medial glide 'o'/'u' before a/e/ê/i rhymes cleanly with the core vowel
  // e.g. "nhòa" / "xa" / "hoa" / "ta" -> "a", "quên" / "bên" -> "ên"
  if (/^[ou][aeêi]/.test(body) && body !== 'oi' && body !== 'ui') {
    body = body.slice(1);
  }

  return body;
}

export function parseChordsFromLine(rawLine: string, lineBeats = 4): {
  lyricOnlyLine: string;
  chords: AnchoredChord[];
} {
  const chords: AnchoredChord[] = [];
  let lyricOnly = '';
  const regex = /\[([^\]]+)\]/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(rawLine)) !== null) {
    lyricOnly += rawLine.slice(lastIndex, match.index);
    const symbol = normalizeChordInput(match[1]);
    if (symbol) {
      const wordsBefore = lyricOnly
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0).length;
      chords.push({
        symbol,
        charIndex: lyricOnly.length,
        wordIndex: wordsBefore,
        beatOffset: 0,
        voicingShift: 0,
      });
    }
    lastIndex = match.index + match[0].length;
  }
  lyricOnly += rawLine.slice(lastIndex);

  const totalChars = Math.max(1, lyricOnly.trim().length);
  chords.forEach((chord, idx) => {
    if (lyricOnly.trim().length === 0) {
      chord.beatOffset = Number(((idx / Math.max(1, chords.length)) * lineBeats).toFixed(2));
    } else {
      const ratio = Math.min(0.95, chord.charIndex / totalChars);
      // Quantize cleanly to half-beat grid
      chord.beatOffset = Math.round(ratio * lineBeats * 2) / 2;
    }
  });

  return {
    lyricOnlyLine: lyricOnly.replace(/\s+/g, ' ').trim(),
    chords,
  };
}

export function analyzeSectionLyrics(
  section: SongSection,
  beatsPerBar = 4
): {
  lines: AnalyzedLyricLine[];
  rhymeFamilies: RhymeFamilySummary[];
  totalChords: number;
  totalSyllables: number;
} {
  const rawLines = section.text.split(/\r?\n/);
  const beatsPerLine = Math.max(
    2,
    (section.bars * beatsPerBar) /
      Math.max(1, rawLines.filter((l) => l.trim().length > 0).length)
  );

  const parsedLines = rawLines.map((rawLine, lineIndex) => {
    const { lyricOnlyLine, chords } = parseChordsFromLine(rawLine, beatsPerLine);
    const wordsRaw = lyricOnlyLine
      ? lyricOnlyLine.split(/\s+/).filter(Boolean)
      : [];
    const words: AnalyzedLyricWord[] = wordsRaw.map((raw) => {
      const clean = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
      return {
        raw,
        clean,
        toneClass: classifyVietnameseTone(clean),
        rhymeKey: extractVietnameseRhymeKey(clean),
        rhymeGroupId: null,
        isDoubleRhyme: false,
      };
    });

    return {
      lineIndex,
      rawLine,
      lyricOnlyLine,
      syllableCount: countVietnameseSyllables(rawLine),
      chords,
      words,
    };
  });

  // Collect frequency of rhyme keys (prioritizing line-ending words + repeated cadence words)
  const rhymeBuckets = new Map<string, { words: Set<string>; count: number; toneClass: 'bang' | 'trac'; hasLineEnd: boolean }>();

  parsedLines.forEach((line) => {
    line.words.forEach((word, wIdx) => {
      if (!word.rhymeKey || word.rhymeKey.length < 1) return;
      const isLineEnd = wIdx === line.words.length - 1;
      const existing = rhymeBuckets.get(word.rhymeKey);
      if (existing) {
        existing.count += 1;
        existing.words.add(word.clean.toLowerCase());
        if (isLineEnd) existing.hasLineEnd = true;
      } else {
        rhymeBuckets.set(word.rhymeKey, {
          words: new Set([word.clean.toLowerCase()]),
          count: 1,
          toneClass: word.toneClass,
          hasLineEnd: isLineEnd,
        });
      }
    });
  });

  // Detect double rhymes (vần đôi) at the last 2 words of lines
  const doubleRhymeCounts = new Map<string, number>();
  parsedLines.forEach((line) => {
    if (line.words.length >= 2) {
      const a = line.words[line.words.length - 2].rhymeKey;
      const b = line.words[line.words.length - 1].rhymeKey;
      if (a && b) {
        const pairKey = `${a}+${b}`;
        doubleRhymeCounts.set(pairKey, (doubleRhymeCounts.get(pairKey) ?? 0) + 1);
      }
    }
  });

  // Rank qualifying rhyme families (appear >= 2 times, preferring line-endings)
  const rankedFamilies = Array.from(rhymeBuckets.entries())
    .filter(([, bucket]) => bucket.count >= 2 && (bucket.hasLineEnd || bucket.words.size >= 2))
    .sort((a, b) => {
      if (a[1].hasLineEnd !== b[1].hasLineEnd) return a[1].hasLineEnd ? -1 : 1;
      return b[1].count - a[1].count;
    })
    .slice(0, 6);

  const keyToGroupId = new Map<string, number>();
  const rhymeFamilies: RhymeFamilySummary[] = rankedFamilies.map(([rhymeKey, bucket], idx) => {
    const groupId = idx + 1;
    keyToGroupId.set(rhymeKey, groupId);
    return {
      groupId,
      rhymeKey,
      toneClass: bucket.toneClass,
      words: Array.from(bucket.words),
      count: bucket.count,
    };
  });

  parsedLines.forEach((line) => {
    line.words.forEach((word, idx) => {
      const gid = keyToGroupId.get(word.rhymeKey) ?? null;
      word.rhymeGroupId = gid;
      if (idx >= line.words.length - 2 && line.words.length >= 2) {
        const pairKey = `${line.words[line.words.length - 2].rhymeKey}+${line.words[line.words.length - 1].rhymeKey}`;
        if ((doubleRhymeCounts.get(pairKey) ?? 0) >= 2) {
          word.isDoubleRhyme = true;
        }
      }
    });
  });

  const totalChords = parsedLines.reduce((acc, l) => acc + l.chords.length, 0);
  const totalSyllables = parsedLines.reduce((acc, l) => acc + l.syllableCount, 0);

  return {
    lines: parsedLines,
    rhymeFamilies,
    totalChords,
    totalSyllables,
  };
}

export interface KaraokeSegment {
  chordSymbol: string | null;
  lyricText: string;
  startBeat: number;
  endBeat: number;
}

export interface KaraokeLine {
  lineIndex: number;
  startBeat: number;
  endBeat: number;
  segments: KaraokeSegment[];
}

/**
 * Splits a section's chord-annotated lyrics into beat-accurate karaoke segments
 * aligned identically with buildChordTimeline() so UI can light up every [Chord] + lyric slice live.
 */
export function parseSectionKaraokeLines(
  section: SongSection,
  beatsPerBar = 4
): KaraokeLine[] {
  const rawLines = section.text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (rawLines.length === 0) return [];
  const sectionBeats = section.bars * beatsPerBar;
  const beatsPerLine = sectionBeats / rawLines.length;
  const schedule = section.chordSchedule;
  let globalChordIdx = 0;

  // Pre-scan all lines to extract chord matches and optional schedule alignment
  const lineSpecs = rawLines.map((line, lineIdx) => {
    const regex = /\[([^\]]+)\]/g;
    const matches: Array<{
      symbol: string;
      index: number;
      end: number;
      schedStart?: number;
      schedDur?: number;
    }> = [];
    let m: RegExpExecArray | null;
    while ((m = regex.exec(line)) !== null) {
      const clean = normalizeChordInput(m[1]);
      if (clean) {
        const schedItem = schedule?.[globalChordIdx];
        globalChordIdx++;
        matches.push({
          symbol: clean,
          index: m.index,
          end: m.index + m[0].length,
          schedStart: schedItem?.startBeat,
          schedDur: schedItem?.durationBeats,
        });
      }
    }
    return { line, lineIdx, matches };
  });

  return lineSpecs.map((spec, idx) => {
    const { line, lineIdx, matches } = spec;
    const defaultStart = lineIdx * beatsPerLine;
    const defaultEnd = defaultStart + beatsPerLine;

    const estimatePickupStart = (
      schedBeat: number,
      rawLine: string,
      firstIdx: number,
      fallbackFloor: number
    ) => {
      const prefixWords = rawLine
        .slice(0, firstIdx)
        .trim()
        .split(/\s+/)
        .filter(Boolean).length;
      if (prefixWords === 0) return schedBeat;
      const estimatedLead = Math.max(0.5, prefixWords * 0.65);
      return Math.max(0, fallbackFloor, Math.min(schedBeat, schedBeat - estimatedLead));
    };

    // If section.chordSchedule matches chords, derive line boundaries smoothly from schedule
    const firstSched = matches.find((c) => typeof c.schedStart === 'number')?.schedStart;
    const nextSpec = lineSpecs[idx + 1];
    const nextFirstSched = nextSpec?.matches.find(
      (c) => typeof c.schedStart === 'number'
    )?.schedStart;

    const lineStart =
      typeof firstSched === 'number'
        ? estimatePickupStart(firstSched, line, matches[0].index, defaultStart)
        : defaultStart;
    const lineEnd =
      typeof nextFirstSched === 'number'
        ? Math.max(
            lineStart + 0.5,
            estimatePickupStart(
              nextFirstSched,
              nextSpec.line,
              nextSpec.matches[0].index,
              (idx + 1) * beatsPerLine
            )
          )
        : idx === lineSpecs.length - 1
        ? sectionBeats
        : defaultEnd;

    if (matches.length === 0) {
      return {
        lineIndex: lineIdx,
        startBeat: lineStart,
        endBeat: lineEnd,
        segments: [
          {
            chordSymbol: null,
            lyricText: line.trim(),
            startBeat: lineStart,
            endBeat: lineEnd,
          },
        ],
      };
    }

    const totalLen = Math.max(1, line.length);
    const lineSpan = Math.max(0.5, lineEnd - lineStart);
    const segments: KaraokeSegment[] = [];

    if (matches[0].index > 0) {
      const prefix = line.slice(0, matches[0].index);
      const firstChordBeat =
        typeof matches[0].schedStart === 'number'
          ? matches[0].schedStart
          : lineStart + (matches[0].index / totalLen) * lineSpan;
      if (prefix.trim().length > 0) {
        const prefixStart = Math.max(0, Math.min(lineStart, firstChordBeat));
        segments.push({
          chordSymbol: null,
          lyricText: prefix,
          startBeat: prefixStart,
          endBeat: Math.max(prefixStart + 0.1, firstChordBeat),
        });
      }
    }

    for (let i = 0; i < matches.length; i++) {
      const cur = matches[i];
      const next = i + 1 < matches.length ? matches[i + 1] : null;
      const nextStartIdx = next ? next.index : totalLen;
      const segText = line.slice(cur.end, nextStartIdx);
      const segStart =
        typeof cur.schedStart === 'number'
          ? cur.schedStart
          : i === 0 && cur.index < 3
          ? lineStart
          : lineStart + (cur.index / totalLen) * lineSpan;
      const segEnd = next
        ? typeof next.schedStart === 'number'
          ? next.schedStart
          : lineStart + (next.index / totalLen) * lineSpan
        : lineEnd;

      segments.push({
        chordSymbol: cur.symbol,
        lyricText: segText,
        startBeat: segStart,
        endBeat: Math.max(segStart + 0.1, segEnd),
      });
    }

    const computedStart = segments[0]?.startBeat ?? lineStart;
    const computedEnd = segments[segments.length - 1]?.endBeat ?? lineEnd;

    return {
      lineIndex: lineIdx,
      startBeat: computedStart,
      endBeat: computedEnd,
      segments,
    };
  });
}

export interface SynchronizedLyricWord {
  text: string;
  chordSymbol: string | null;
  sectionId: string;
  lineIndex: number;
  segIndex: number;
  wordIndex: number;
  startBeat: number;
  endBeat: number;
  absStart: number;
  absEnd: number;
}

/**
 * Aligns every Vietnamese word/syllable inside a section directly onto its MelodyNote beat slots
 * within each [Chord] segment so Audio, Chords, Piano Roll, and Timeline Lyrics stay 100% locked.
 */
export function alignSectionLyricsToMelody(
  section: SongSection,
  sectionMelodyNotes: MelodyNote[],
  sectionAbsStartBeat = 0,
  beatsPerBar = 4
): SynchronizedLyricWord[] {
  const karaokeLines = parseSectionKaraokeLines(section, beatsPerBar);
  if (karaokeLines.length === 0) return [];

  const sortedNotes = [...sectionMelodyNotes]
    .filter((n) => n.sectionId === section.id)
    .sort((a, b) => a.startBeat - b.startBeat);

  const sectionLimit = section.bars * beatsPerBar;
  const wordsOut: SynchronizedLyricWord[] = [];

  karaokeLines.forEach((line) => {
    line.segments.forEach((seg, segIndex) => {
      const tokens = seg.lyricText
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0);
      if (tokens.length === 0) return;

      const segStart = Math.max(0, Math.min(sectionLimit, seg.startBeat));
      const segEnd = Math.max(segStart + 0.25, Math.min(sectionLimit, seg.endBeat));
      const notesInSeg = sortedNotes.filter(
        (n) => n.startBeat >= segStart - 0.15 && n.startBeat < segEnd - 0.04
      );

      // Pure descriptive parenthetical cues like "(Dạo: Chủ đề điệp khúc)" stay intact on segment start
      const isCueLabel =
        seg.lyricText.trim().startsWith('(') && seg.lyricText.trim().includes(')');
      if (isCueLabel) {
        const startBeat = notesInSeg[0]?.startBeat ?? segStart;
        wordsOut.push({
          text: seg.lyricText.trim(),
          chordSymbol: seg.chordSymbol,
          sectionId: section.id,
          lineIndex: line.lineIndex,
          segIndex,
          wordIndex: 0,
          startBeat,
          endBeat: segEnd,
          absStart: sectionAbsStartBeat + startBeat,
          absEnd: sectionAbsStartBeat + segEnd,
        });
        return;
      }

      if (notesInSeg.length > 0) {
        for (let wIdx = 0; wIdx < tokens.length; wIdx++) {
          const mappedIdx =
            tokens.length === 1
              ? 0
              : notesInSeg.length === tokens.length
              ? wIdx
              : Math.min(
                  notesInSeg.length - 1,
                  Math.floor((wIdx * notesInSeg.length) / tokens.length)
                );
          const anchorNote = notesInSeg[mappedIdx];
          const nextMappedIdx =
            wIdx + 1 < tokens.length
              ? notesInSeg.length === tokens.length
                ? wIdx + 1
                : Math.min(
                    notesInSeg.length - 1,
                    Math.floor(((wIdx + 1) * notesInSeg.length) / tokens.length)
                  )
              : -1;

          let wStart = anchorNote.startBeat;
          if (wIdx > 0 && wordsOut.length > 0) {
            const prevSameSeg = wordsOut[wordsOut.length - 1];
            if (
              prevSameSeg.sectionId === section.id &&
              prevSameSeg.lineIndex === line.lineIndex &&
              prevSameSeg.segIndex === segIndex &&
              wStart <= prevSameSeg.startBeat + 0.05
            ) {
              // Spread evenly within remaining slot when multiple words share 1 sustained note
              const remainingSpan = Math.max(0.25, segEnd - prevSameSeg.startBeat);
              const remainingWords = tokens.length - wIdx + 1;
              wStart = prevSameSeg.startBeat + remainingSpan / remainingWords;
              prevSameSeg.endBeat = wStart;
              prevSameSeg.absEnd = sectionAbsStartBeat + wStart;
            }
          }

          const rawEnd =
            nextMappedIdx >= 0 && notesInSeg[nextMappedIdx].startBeat > wStart + 0.05
              ? notesInSeg[nextMappedIdx].startBeat
              : Math.min(segEnd, Math.max(wStart + 0.25, anchorNote.startBeat + anchorNote.durationBeats));

          wordsOut.push({
            text: tokens[wIdx],
            chordSymbol: wIdx === 0 ? seg.chordSymbol : null,
            sectionId: section.id,
            lineIndex: line.lineIndex,
            segIndex,
            wordIndex: wIdx,
            startBeat: wStart,
            endBeat: Math.max(wStart + 0.15, rawEnd),
            absStart: sectionAbsStartBeat + wStart,
            absEnd: sectionAbsStartBeat + Math.max(wStart + 0.15, rawEnd),
          });
        }
      } else {
        const span = Math.max(0.25, segEnd - segStart);
        const step = span / tokens.length;
        tokens.forEach((word, wIdx) => {
          const wStart = segStart + wIdx * step;
          const wEnd = wStart + step;
          wordsOut.push({
            text: word,
            chordSymbol: wIdx === 0 ? seg.chordSymbol : null,
            sectionId: section.id,
            lineIndex: line.lineIndex,
            segIndex,
            wordIndex: wIdx,
            startBeat: wStart,
            endBeat: wEnd,
            absStart: sectionAbsStartBeat + wStart,
            absEnd: sectionAbsStartBeat + wEnd,
          });
        });
      }
    });
  });

  return wordsOut;
}

/**
 * Builds song-wide word/syllable events locked to melody notes across all ordered sections.
 */
export function buildSynchronizedLyricEvents(
  sections: SongSection[],
  melodyNotes: MelodyNote[],
  beatsPerBar = 4
): SynchronizedLyricWord[] {
  const allWords: SynchronizedLyricWord[] = [];
  let cursor = 0;
  sections.forEach((sec) => {
    allWords.push(...alignSectionLyricsToMelody(sec, melodyNotes, cursor, beatsPerBar));
    cursor += sec.bars * beatsPerBar;
  });
  return allWords;
}

/**
 * Resolves two-hand Concert Grand Piano voicings with optional smooth voice leading
 * against the previous chord's right-hand MIDI positions.
 */
export function resolvePianistVoicing(
  symbol: string,
  voicingShift = 0,
  previousRightHandMidis?: number[]
): PianistVoicing {
  const clean = normalizeChordInput(symbol);
  if (!clean) {
    return {
      valid: false,
      normalizedSymbol: '',
      bassMidis: [48],
      rightHandMidis: [],
      bassNote: 'C3',
      notes: [],
    };
  }

  const [rawMainPart, slashBass] = clean.split('/');
  const mainPart = rawMainPart.replace(/°/g, 'dim');
  const parsed = Chord.get(mainPart);
  if (!parsed || parsed.empty || parsed.notes.length === 0) {
    return {
      valid: false,
      normalizedSymbol: clean,
      bassMidis: [48],
      rightHandMidis: [],
      bassNote: 'C3',
      notes: [],
    };
  }

  const pitchClasses = parsed.notes.map((n) => SHARP_TO_FLAT[n] ?? n);
  const chromas = pitchClasses
    .map((pc) => Note.chroma(pc))
    .filter((c): c is number => typeof c === 'number');

  // Left hand bass: C2–B2 (MIDI 36..47) + gentle fifth strictly below C3-F#3 so it stays beneath RH harmony
  const rootPc = slashBass ? SHARP_TO_FLAT[slashBass] ?? slashBass : pitchClasses[0];
  let bassRootMidi = Note.midi(`${rootPc}2`) ?? Note.midi(`${rootPc}3`) ?? 48;
  while (bassRootMidi < 36) bassRootMidi += 12;
  while (bassRootMidi > 47) bassRootMidi -= 12;

  const bassMidis = [bassRootMidi, bassRootMidi + 7];

  // Right hand chord backing built 1 full octave below melody (C3..D4 / MIDI 48..62)
  const buildInversionMidis = (invIndex: number): number[] => {
    const base: number[] = [];
    const oct = 3;
    let last = 0;
    pitchClasses.forEach((pc, idx) => {
      let m = Note.midi(`${pc}${oct}`) ?? 48;
      if (idx === 0 && m > 56) m -= 12;
      if (idx > 0) {
        while (m <= last) m += 12;
      }
      while (m < 46) m += 12;
      base.push(m);
      last = m;
    });

    const shift = ((invIndex % 4) + 4) % 4;
    if (shift === 1 && base.length > 1) {
      base[0] += 12;
    } else if (shift === 2 && base.length > 2) {
      base[0] += 12;
      base[1] += 12;
    } else if (shift === 3 && base.length >= 3) {
      // Open Drop-2 spread voicing within backing octave
      base[1] += 12;
    }
    base.sort((a, b) => a - b);

    // Keep backing chord register cleanly ~1 octave below melody (MIDI 44..62, avg 49..57)
    let positioned = [...base];
    if (shift > 0 && Math.max(...positioned) > 62 && Math.min(...positioned) - 12 >= 41) {
      positioned = positioned.map((m) => m - 12);
    }
    let guard = 0;
    while (
      guard++ < 8 &&
      (positioned.reduce((s, v) => s + v, 0) / Math.max(1, positioned.length) > 57 ||
        Math.max(...positioned) > 62)
    ) {
      const highest = positioned[positioned.length - 1];
      if (highest - 12 >= 45 && !positioned.includes(highest - 12)) {
        positioned[positioned.length - 1] = highest - 12;
        positioned.sort((a, b) => a - b);
      } else if (Math.min(...positioned) - 12 >= 41) {
        positioned = positioned.map((m) => m - 12);
      } else {
        break;
      }
    }
    const avg = positioned.reduce((s, v) => s + v, 0) / Math.max(1, positioned.length);
    if (avg < 49) {
      positioned = positioned.map((m) => m + 12);
    }
    return positioned;
  };

  let rightHandMidis = buildInversionMidis(voicingShift);

  // Automatic smooth voice leading when previous chord is provided and shift == 0
  if (
    voicingShift === 0 &&
    previousRightHandMidis &&
    previousRightHandMidis.length > 0 &&
    chromas.length > 0
  ) {
    const prevAvg =
      previousRightHandMidis.reduce((s, v) => s + v, 0) /
      previousRightHandMidis.length;
    const prevSet = new Set(previousRightHandMidis);
    let bestCandidate = rightHandMidis;
    let bestScore = Infinity;

    for (let inv = 0; inv < 4; inv++) {
      const cand = buildInversionMidis(inv);
      const candAvg = cand.reduce((s, v) => s + v, 0) / Math.max(1, cand.length);
      const candMax = Math.max(...cand);
      const commonTones = cand.filter((m) => prevSet.has(m)).length;
      const rangePenalty = (candAvg < 49 || candAvg > 58 ? 8 : 0) + (candMax > 62 ? 6 : 0);
      const score = Math.abs(candAvg - prevAvg) - commonTones * 2.2 + rangePenalty;
      if (score < bestScore) {
        bestScore = score;
        bestCandidate = cand;
      }
    }
    rightHandMidis = bestCandidate;
  }

  const notes = rightHandMidis.map((m) => Note.fromMidi(m) || 'C4');
  const bassNote = Note.fromMidi(bassRootMidi) || 'C3';

  return {
    valid: true,
    normalizedSymbol: clean,
    bassMidis,
    rightHandMidis,
    bassNote,
    notes,
  };
}

/**
 * Resolves playable piano/synth MIDI note names (e.g. ['A3', 'C4', 'E4', 'G4']) for any chord symbol.
 * Supports voicing shifts (0 = root, 1 = 1st inv, 2 = 2nd inv, 3 = drop-2 wide).
 */
export function resolveChordVoicingNotes(symbol: string, voicingShift = 0): {
  valid: boolean;
  notes: string[];
  bassNote: string;
  normalizedSymbol: string;
} {
  const res = resolvePianistVoicing(symbol, voicingShift);
  return {
    valid: res.valid,
    notes: res.notes,
    bassNote: res.bassNote,
    normalizedSymbol: res.normalizedSymbol,
  };
}

export function getScaleNotes(keyRoot: string, scaleMode: 'major' | 'minor'): string[] {
  const scaleName = `${keyRoot} ${scaleMode}`;
  const scale = Scale.get(scaleName);
  return scale.notes.length > 0 ? scale.notes : ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
}

export function getDiatonicChordsForKey(
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  mood: MoodStyleId
): string[] {
  const notes = getScaleNotes(keyRoot, scaleMode);
  if (notes.length < 7) return ['Cmaj7', 'Am7', 'Fmaj7', 'G7'];

  const [n1, n2, n3, n4, n5, n6, n7] = notes;
  const isColorful = mood === 'neo-soul' || mood === 'lofi-chill' || mood === 'rnb';

  if (scaleMode === 'major') {
    if (isColorful) {
      return [
        `${n1}maj7`,
        `${n2}m9`,
        `${n3}m7`,
        `${n4}maj7`,
        `${n5}13`,
        `${n6}m7`,
        `${n7}m7b5`,
      ];
    }
    if (mood === 'pop-ballad') {
      return [
        `${n1}add9`,
        `${n2}m7`,
        `${n3}m7`,
        `${n4}maj7`,
        `${n5}sus4`,
        `${n6}m7`,
        `${n5}/${n7}`,
      ];
    }
    return [n1, `${n2}m`, `${n3}m`, n4, n5, `${n6}m`, `${n7}dim`];
  }

  // Minor key diatonic palette
  if (isColorful) {
    return [
      `${n1}m9`,
      `${n2}m7b5`,
      `${n3}maj7`,
      `${n4}m7`,
      `${n5}m7`,
      `${n6}maj7`,
      `${n7}7`,
    ];
  }
  return [`${n1}m7`, `${n2}m7b5`, `${n3}maj7`, `${n4}m7`, `${n5}m`, `${n6}maj7`, `${n7}`];
}

/**
 * Suggests 5 harmonically strong next chords based on key, mood style, and current chord.
 */
export function suggestNextChords(
  currentChordSymbol: string,
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  mood: MoodStyleId
): ChordSuggestion[] {
  const notes = getScaleNotes(keyRoot, scaleMode);
  const [n1, n2, n3, n4, n5, n6, n7] = notes;
  const cleanCurrent = normalizeChordInput(currentChordSymbol).toLowerCase();

  const candidateSpecs: Array<{
    symbol: string;
    roleLabel: string;
    reason: string;
    colorLevel: ChordSuggestion['colorLevel'];
  }> = [];

  const isDominant =
    cleanCurrent.includes('7') &&
    !cleanCurrent.includes('maj7') &&
    !cleanCurrent.includes('m7');
  const isTwo = cleanCurrent.startsWith(n2.toLowerCase());
  const isFour = cleanCurrent.startsWith(n4.toLowerCase());
  const isSix = cleanCurrent.startsWith(n6.toLowerCase());

  if (scaleMode === 'major') {
    if (isTwo) {
      candidateSpecs.push(
        {
          symbol: mood === 'neo-soul' ? `${n5}13` : `${n5}7`,
          roleLabel: 'V (II-V-I)',
          reason: `Hoàn thiện vòng II-V-I dẫn về chủ âm ${n1}`,
          colorLevel: 'II-V-I',
        },
        {
          symbol: `${n5}sus4`,
          roleLabel: 'V treo',
          reason: 'Tạo độ mở êm ái trước khi giải quyết về I',
          colorLevel: 'Hợp âm màu',
        }
      );
    } else if (isDominant) {
      candidateSpecs.push(
        {
          symbol: mood === 'acoustic' ? `${n1}add9` : `${n1}maj7`,
          roleLabel: 'Giải quyết về I',
          reason: `Về chủ âm ${n1} êm mượt theo chuỗi V → I`,
          colorLevel: 'II-V-I',
        },
        {
          symbol: `${n6}m9`,
          roleLabel: 'Giải quyết giả (VI)',
          reason: 'Đánh lừa tai nghe sang bậc VI đầy sâu lắng',
          colorLevel: 'Hợp âm màu',
        }
      );
    } else if (isFour) {
      candidateSpecs.push(
        {
          symbol: `${n4}m6`,
          roleLabel: 'IV thứ mượn',
          reason: 'Hợp âm mượn bậc IV thứ — cực hợp câu kết cảm xúc',
          colorLevel: 'Hợp âm mượn',
        },
        {
          symbol: mood === 'neo-soul' ? `${n5}9sus4` : `${n5}/${n7}`,
          roleLabel: 'Dẫn sang V',
          reason: 'Nâng cao trào từ IV lên V',
          colorLevel: 'Hợp âm màu',
        }
      );
    } else if (isSix) {
      candidateSpecs.push(
        {
          symbol: `${n4}maj7`,
          roleLabel: 'IV ấm áp',
          reason: 'Chuyển tiếp quen thuộc VI → IV trong Pop & Lo-fi',
          colorLevel: 'Hợp âm màu',
        },
        {
          symbol: `${n2}m9`,
          roleLabel: 'II (Mở II-V-I)',
          reason: 'Khởi động chuỗi chuyển II-V-I giàu chất Jazz',
          colorLevel: 'II-V-I',
        }
      );
    }

    // Mood-flavored universal options to fill up to 5 distinct suggestions
    const pool: typeof candidateSpecs =
      mood === 'neo-soul'
        ? [
            { symbol: `${n2}m9`, roleLabel: 'Bậc II9', reason: 'Màu Neo-Soul mềm mại chuẩn bị V', colorLevel: 'II-V-I' },
            { symbol: `${n5}13`, roleLabel: 'Bậc V13', reason: 'Mở rộng nốt 13 đậm chất Jazz/R&B', colorLevel: 'II-V-I' },
            { symbol: `${n3}m7`, roleLabel: 'Bậc III7', reason: 'Nối giữa chủ âm I sang VI mượt mà', colorLevel: 'Hợp âm màu' },
            { symbol: `${n6}m9`, roleLabel: 'Bậc VI9', reason: 'Chiều sâu trầm lắng cho câu verse', colorLevel: 'Hợp âm màu' },
            { symbol: `${n4}maj7`, roleLabel: 'Bậc IVmaj7', reason: 'Tạo không gian bay bổng sáng sủa', colorLevel: 'Hợp âm màu' },
            { symbol: `${n4}m7`, roleLabel: 'IVm7 mượn', reason: 'Chuyển màu buồn ngọt ngào khi hết điệp khúc', colorLevel: 'Hợp âm mượn' },
          ]
        : mood === 'lofi-chill'
        ? [
            { symbol: `${n4}maj7`, roleLabel: 'IVmaj7 chill', reason: 'Hợp âm đặc trưng của Lo-fi chill ban đêm', colorLevel: 'Hợp âm màu' },
            { symbol: `${n3}m7`, roleLabel: 'IIIm7 êm', reason: 'Giữ mạch hòa âm trôi nhẹ không gắt', colorLevel: 'Hợp âm màu' },
            { symbol: `${n6}m7`, roleLabel: 'VIm7 sâu', reason: 'Cân bằng sáng tối tinh tế', colorLevel: 'Cơ bản' },
            { symbol: `${n2}m9`, roleLabel: 'IIm9', reason: 'Thêm nốt bậc 9 tạo độ mờ ảo Rhodes', colorLevel: 'II-V-I' },
            { symbol: `${n5}13`, roleLabel: 'V13 dẫn', reason: 'Quay vòng mượt lại ô nhịp đầu', colorLevel: 'II-V-I' },
            { symbol: `${n1}maj7`, roleLabel: 'Imaj7 chủ âm', reason: 'Trở về điểm tựa êm ái nhất của bài', colorLevel: 'Hợp âm màu' },
            { symbol: `${n4}m6`, roleLabel: 'IVm6 mượn', reason: 'Tạo dư âm hoài niệm kiểu Lo-fi Tokyo', colorLevel: 'Hợp âm mượn' },
          ]
        : mood === 'rnb'
        ? [
            { symbol: `${n4}maj7`, roleLabel: 'IVmaj7', reason: 'Bệ phóng groove R&B hiện đại', colorLevel: 'Hợp âm màu' },
            { symbol: `${n3}7`, roleLabel: 'III7 mượn', reason: 'Át phụ dẫn cực hút sang VIm7', colorLevel: 'Hợp âm mượn' },
            { symbol: `${n6}m9`, roleLabel: 'VIm9', reason: 'Tạo điểm nhấn vocal run / ngân giọng', colorLevel: 'Hợp âm màu' },
            { symbol: `${n2}m7`, roleLabel: 'IIm7', reason: 'Mở đầu Turnaround R&B kinh điển', colorLevel: 'II-V-I' },
            { symbol: `${n5}9sus4`, roleLabel: 'V9sus4', reason: 'Lơ lửng tinh tế trước khi vào Chorus', colorLevel: 'Hợp âm màu' },
            { symbol: `${n1}maj7`, roleLabel: 'Imaj7', reason: 'Điểm dừng mượt trên phách mạnh', colorLevel: 'Hợp âm màu' },
          ]
        : mood === 'acoustic'
        ? [
            { symbol: `${n5}`, roleLabel: 'Bậc V', reason: 'Mộc mạc, rõ nhịp rải guitar', colorLevel: 'Cơ bản' },
            { symbol: `${n6}m7`, roleLabel: 'Bậc VIm7', reason: 'Giữ dây buông vang tự nhiên trên đàn', colorLevel: 'Cơ bản' },
            { symbol: `${n4}add9`, roleLabel: 'IVadd9', reason: 'Sáng dây treble khi rải arpeggio', colorLevel: 'Hợp âm màu' },
            { symbol: `${n1}add9`, roleLabel: 'Iadd9', reason: 'Chủ âm mở rộng thoáng đãng', colorLevel: 'Hợp âm màu' },
            { symbol: `${n2}m7`, roleLabel: 'IIm7', reason: 'Chuyển đoạn nhẹ trước Pre-Chorus', colorLevel: 'Cơ bản' },
            { symbol: `${n3}m7`, roleLabel: 'IIIm7', reason: 'Bậc III chuyển nhẹ sang IV hoặc VI', colorLevel: 'Cơ bản' },
          ]
        : [
            { symbol: `${n5}`, roleLabel: 'Bậc V', reason: 'Mở rộng cao trào Pop Ballad', colorLevel: 'Cơ bản' },
            { symbol: `${n6}m`, roleLabel: 'Bậc VI', reason: 'Chuyển cảm xúc sang hồi ức sâu lắng', colorLevel: 'Cơ bản' },
            { symbol: `${n4}maj7`, roleLabel: 'IVmaj7', reason: 'Nâng tông dịu dàng trước điệp khúc', colorLevel: 'Hợp âm màu' },
            { symbol: `${n2}m7`, roleLabel: 'IIm7', reason: 'Bước đệm cổ điển trước V', colorLevel: 'II-V-I' },
            { symbol: `${n4}m`, roleLabel: 'IV thứ mượn', reason: 'Điểm nhấn day dứt cuối đoạn', colorLevel: 'Hợp âm mượn' },
            { symbol: `${n1}add9`, roleLabel: 'Iadd9 chủ âm', reason: 'Khép câu hát sáng và dễ nhớ', colorLevel: 'Hợp âm màu' },
          ];

    candidateSpecs.push(...pool);
  } else {
    // Minor scale suggestions
    candidateSpecs.push(
      { symbol: `${n6}maj7`, roleLabel: 'bVImaj7', reason: 'Mở rộng không gian rộng lớn từ hợp âm thứ', colorLevel: 'Hợp âm màu' },
      { symbol: `${n3}maj7`, roleLabel: 'bIIImaj7', reason: 'Điểm sáng song song (Relative Major)', colorLevel: 'Hợp âm màu' },
      { symbol: mood === 'neo-soul' ? `${n4}m9` : `${n4}m7`, roleLabel: 'IVm', reason: 'Màu trầm buồn chuẩn Ballad / Lo-fi thứ', colorLevel: 'Hợp âm màu' },
      { symbol: `${n7}7`, roleLabel: 'bVII7', reason: 'Backdoor dominant dẫn quay lại Im7', colorLevel: 'Hợp âm mượn' },
      { symbol: `${n5}7`, roleLabel: 'V7 hòa âm', reason: 'Át trưởng mượn tạo lực hút cực mạnh về chủ âm', colorLevel: 'Hợp âm mượn' },
      { symbol: `${n2}m7b5`, roleLabel: 'IIm7b5', reason: 'Nửa giảm mở đầu vòng II-V-I thứ', colorLevel: 'II-V-I' }
    );
  }

  const seen = new Set<string>([cleanCurrent]);
  const finalSuggestions: ChordSuggestion[] = [];

  for (const spec of candidateSpecs) {
    const norm = spec.symbol.toLowerCase();
    if (seen.has(norm)) continue;
    const voicing = resolveChordVoicingNotes(spec.symbol);
    if (!voicing.valid) continue;
    seen.add(norm);
    finalSuggestions.push({
      ...spec,
      notes: voicing.notes,
    });
    if (finalSuggestions.length === 5) break;
  }

  return finalSuggestions;
}

/**
 * Extracts a linear beat-aligned chord schedule across sections with smooth pianist voice leading.
 */
export function buildChordTimeline(
  sections: SongSection[],
  options?: {
    backingPattern?: BackingPatternId;
    chordArpStyles?: Record<string, ConcreteArpeggioPatternId>;
    songMood?: MoodStyleId;
    melodyNotes?: MelodyNote[];
    beatsPerBar?: number;
  }
): {
  events: ScheduledChordEvent[];
  totalBeats: number;
} {
  const events: ScheduledChordEvent[] = [];
  let cursorBeat = 0;
  let prevRightHandMidis: number[] | undefined;
  const forcedPattern = resolveConcreteArpPattern(options?.backingPattern);
  const beatsPerBar = options?.beatsPerBar ?? 4;

  sections.forEach((section) => {
    const sectionBeats = section.bars * beatsPerBar;
    const sectionChords: Array<{
      symbol: string;
      rawBeat: number;
      explicitDuration?: number;
      explicitItemArp?: ConcreteArpeggioPatternId;
    }> = [];

    if (section.chordSchedule && section.chordSchedule.length > 0) {
      section.chordSchedule.forEach((item) => {
        const clean = normalizeChordInput(item.symbol);
        if (clean) {
          sectionChords.push({
            symbol: clean,
            rawBeat: item.startBeat,
            explicitDuration: item.durationBeats,
            explicitItemArp: item.arpPattern,
          });
        }
      });
    } else {
      const rawLines = section.text.split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (rawLines.length > 0) {
        const beatsPerLine = sectionBeats / rawLines.length;
        rawLines.forEach((line, lineIdx) => {
          const parsed = parseChordsFromLine(line, beatsPerLine);
          parsed.chords.forEach((ch) => {
            sectionChords.push({
              symbol: ch.symbol,
              rawBeat: lineIdx * beatsPerLine + ch.beatOffset,
            });
          });
        });
      }
      sectionChords.sort((a, b) => a.rawBeat - b.rawBeat);
      if (sectionChords.length > 0 && sectionChords[0].rawBeat < 1) {
        sectionChords[0].rawBeat = 0;
      }
    }

    if (sectionChords.length === 0) {
      cursorBeat += sectionBeats;
      return;
    }

    sectionChords.sort((a, b) => a.rawBeat - b.rawBeat);

    for (let i = 0; i < sectionChords.length; i++) {
      const startLocal = Math.max(0, Math.min(sectionBeats - 0.5, sectionChords[i].rawBeat));
      const nextLocal =
        i + 1 < sectionChords.length
          ? Math.max(startLocal + 0.5, sectionChords[i + 1].rawBeat)
          : sectionBeats;
      const durationBeats =
        typeof sectionChords[i].explicitDuration === 'number'
          ? Math.max(0.5, Math.min(sectionBeats - startLocal, sectionChords[i].explicitDuration!))
          : Math.max(0.5, nextLocal - startLocal);

      const overrideKey = `${section.id}:${i}`;
      const arpPattern: ConcreteArpeggioPatternId =
        options?.chordArpStyles?.[overrideKey] ??
        forcedPattern ??
        resolveAutoArpeggioForChord({
          sectionKind: section.kind,
          durationBeats,
          eventIndexInSection: i,
          totalEventsInSection: sectionChords.length,
          songMood: options?.songMood,
          explicitItemArp: sectionChords[i].explicitItemArp,
        });

      const voicing = resolvePianistVoicing(
        sectionChords[i].symbol,
        0,
        prevRightHandMidis
      );
      if (voicing.valid) {
        let adjustedRightMidis = [...voicing.rightHandMidis];
        if (options?.melodyNotes && options.melodyNotes.length > 0) {
          const overlapping = options.melodyNotes.filter(
            (n) =>
              n.sectionId === section.id &&
              n.startBeat + n.durationBeats > startLocal &&
              n.startBeat < startLocal + durationBeats
          );
          if (overlapping.length > 0) {
            const minMel = Math.min(...overlapping.map((n) => n.midi));
            const ceiling = Math.max(52, minMel - 2);
            adjustedRightMidis = adjustedRightMidis
              .map((m) => (m > ceiling && m - 12 >= 44 ? m - 12 : m))
              .sort((a, b) => a - b)
              .filter((m, idx, arr) => idx === 0 || m !== arr[idx - 1]);
          }
        }
        const adjustedNotes = adjustedRightMidis.map(
          (m) => Note.fromMidi(m) || 'C3'
        );
        prevRightHandMidis = adjustedRightMidis;
        events.push({
          sectionId: section.id,
          eventIndexInSection: i,
          symbol: sectionChords[i].symbol,
          startBeat: cursorBeat + startLocal,
          durationBeats,
          arpPattern,
          notes: adjustedNotes,
          bassNote: voicing.bassNote,
          rightHandMidis: adjustedRightMidis,
          bassMidis: voicing.bassMidis,
        });
      }
    }

    cursorBeat += sectionBeats;
  });

  return { events, totalBeats: Math.max(4, cursorBeat) };
}

export function freqToExactMidi(freqHz: number): number {
  if (!Number.isFinite(freqHz) || freqHz <= 0) return 60;
  return 69 + 12 * Math.log2(freqHz / 440);
}

export function midiToNoteName(midi: number): string {
  const rounded = Math.round(midi);
  const octave = Math.floor(rounded / 12) - 1;
  const pc = PITCH_NAMES_SHARP[((rounded % 12) + 12) % 12];
  return `${pc}${octave}`;
}

export const PIANO_MIN_MIDI = 36; // C2
export const PIANO_MAX_MIDI = 84; // C6 (covers C2..B5..C6)

/**
 * Snaps a raw MIDI number to the nearest pitch belonging to the active Song Scale.
 */
export function snapMidiToScale(
  rawMidi: number,
  keyRoot: string,
  scaleMode: 'major' | 'minor'
): number {
  const rounded = Math.round(rawMidi);
  const scaleNotes = getScaleNotes(keyRoot, scaleMode);
  const allowedSemitones = new Set(
    scaleNotes
      .map((n) => Note.chroma(n))
      .filter((c): c is number => typeof c === 'number')
  );
  if (allowedSemitones.size === 0) return rounded;

  let bestMidi = rounded;
  let bestDiff = Infinity;
  for (let delta = -2; delta <= 2; delta++) {
    const candidate = rounded + delta;
    const chroma = ((candidate % 12) + 12) % 12;
    if (allowedSemitones.has(chroma)) {
      const diff = Math.abs(rawMidi - candidate);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestMidi = candidate;
      }
    }
  }
  return Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, bestMidi));
}

export function snapFrequencyToScaleMidi(
  freqHz: number,
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  scaleSnap: boolean
): number {
  const rawMidi = freqToExactMidi(freqHz);
  const clamped = Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, rawMidi));
  return scaleSnap ? snapMidiToScale(clamped, keyRoot, scaleMode) : Math.round(clamped);
}

/**
 * Quantizes continuous pitch frames captured from Pitchy autocorrelation into discrete
 * rhythmic Piano Roll MIDI notes snapped to 1/4 beat (16th-note) steps and active scale.
 */
export function quantizePitchFramesToNotes(
  frames: PitchFrame[],
  bpm: number,
  sectionId: string,
  totalSectionBeats: number,
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  scaleSnap: boolean
): MelodyNote[] {
  if (frames.length === 0) return [];
  const beatsPerSec = bpm / 60;
  const gridStep = 0.25; // 16th note quantization

  interface BucketNote {
    midi: number;
    startBeat: number;
    endBeat: number;
  }

  const rawBuckets: BucketNote[] = [];

  for (const frame of frames) {
    if (frame.clarity < 0.72 || frame.freqHz < 75 || frame.freqHz > 1100) continue;
    const snappedMidi = snapFrequencyToScaleMidi(
      frame.freqHz,
      keyRoot,
      scaleMode,
      scaleSnap
    );
    const beatPos = (frame.timeSec * beatsPerSec) % totalSectionBeats;
    const qBeat = Math.floor(beatPos / gridStep) * gridStep;

    const last = rawBuckets[rawBuckets.length - 1];
    if (
      last &&
      last.midi === snappedMidi &&
      qBeat >= last.startBeat &&
      qBeat - last.endBeat <= 0.5
    ) {
      last.endBeat = Math.max(last.endBeat, qBeat + gridStep);
    } else {
      rawBuckets.push({
        midi: snappedMidi,
        startBeat: qBeat,
        endBeat: qBeat + gridStep,
      });
    }
  }

  // Filter ultra-tiny transient blips < 0.25 beat and cap overlaps
  const result: MelodyNote[] = [];
  rawBuckets.forEach((b, idx) => {
    const dur = Math.max(0.25, Math.min(4, Number((b.endBeat - b.startBeat).toFixed(2))));
    if (dur >= 0.25) {
      result.push({
        id: `hum-${sectionId}-${idx}-${Math.round(b.startBeat * 100)}`,
        sectionId,
        midi: b.midi,
        startBeat: Number(b.startBeat.toFixed(2)),
        durationBeats: dur,
        velocity: 0.85,
      });
    }
  });

  return result;
}

export function reorderSongSections(
  sections: SongSection[],
  fromIndex: number,
  toIndex: number
): SongSection[] {
  if (
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= sections.length ||
    toIndex >= sections.length ||
    fromIndex === toIndex
  ) {
    return sections;
  }
  const copy = [...sections];
  const [moved] = copy.splice(fromIndex, 1);
  copy.splice(toIndex, 0, moved);
  return copy;
}

function writeVarLen(value: number): number[] {
  let buffer = value & 0x7f;
  const bytes: number[] = [];
  while ((value >>= 7) > 0) {
    buffer <<= 8;
    buffer |= (value & 0x7f) | 0x80;
  }
  while (true) {
    bytes.push(buffer & 0xff);
    if (buffer & 0x80) buffer >>= 8;
    else break;
  }
  return bytes;
}

/**
 * Generates a valid Standard MIDI File (SMF Format 0) byte array containing
 * tempo, chords, and vocal melody notes so users can drop it straight into any DAW.
 */
export function buildMidiFileBytes(draft: SketchpadDraft): Uint8Array {
  const ticksPerBeat = 480;
  const mpqn = Math.round(60_000_000 / Math.max(40, Math.min(240, draft.bpm)));

  interface MidiEvent {
    tick: number;
    data: number[];
  }

  const events: MidiEvent[] = [
    {
      tick: 0,
      data: [0xff, 0x51, 0x03, (mpqn >> 16) & 0xff, (mpqn >> 8) & 0xff, mpqn & 0xff],
    },
  ];

  const beatsPerBar = resolveBeatsPerBar(draft.timeSignature);
  // Channel 0: Backing Chords (strictly below melody register)
  const { events: chordEvents } = buildChordTimeline(draft.sections, {
    backingPattern: draft.backingPattern,
    chordArpStyles: draft.chordArpStyles,
    songMood: draft.mood,
    melodyNotes: draft.melodyNotes,
    beatsPerBar,
  });
  chordEvents.forEach((ch) => {
    const startTick = Math.round(ch.startBeat * ticksPerBeat);
    const endTick = Math.round((ch.startBeat + ch.durationBeats) * ticksPerBeat);
    const midis = ch.notes
      .map((n) => Note.midi(n))
      .filter((m): m is number => typeof m === 'number');
    midis.forEach((m) => {
      events.push({ tick: startTick, data: [0x90, m & 0x7f, 74] });
      events.push({ tick: endTick, data: [0x80, m & 0x7f, 0] });
    });
  });

  // Channel 1: Melody Notes mapped by section offset
  let sectionBeatOffset = 0;
  draft.sections.forEach((sec) => {
    const notes = draft.melodyNotes.filter((n) => n.sectionId === sec.id);
    notes.forEach((note) => {
      const startTick = Math.round((sectionBeatOffset + note.startBeat) * ticksPerBeat);
      const endTick = Math.round(
        (sectionBeatOffset + note.startBeat + note.durationBeats) * ticksPerBeat
      );
      events.push({
        tick: startTick,
        data: [0x91, note.midi & 0x7f, Math.round(note.velocity * 110)],
      });
      events.push({ tick: endTick, data: [0x81, note.midi & 0x7f, 0] });
    });
    sectionBeatOffset += sec.bars * beatsPerBar;
  });

  events.sort((a, b) => a.tick - b.tick);

  const trackBytes: number[] = [];
  let prevTick = 0;
  for (const ev of events) {
    const delta = Math.max(0, ev.tick - prevTick);
    trackBytes.push(...writeVarLen(delta), ...ev.data);
    prevTick = ev.tick;
  }
  // End of track meta event
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const trackLen = trackBytes.length;
  const header = [
    0x4d, 0x54, 0x68, 0x64, // MThd
    0x00, 0x00, 0x00, 0x06, // len 6
    0x00, 0x00, // format 0
    0x00, 0x01, // 1 track
    (ticksPerBeat >> 8) & 0xff, ticksPerBeat & 0xff,
    0x4d, 0x54, 0x72, 0x6b, // MTrk
    (trackLen >> 24) & 0xff,
    (trackLen >> 16) & 0xff,
    (trackLen >> 8) & 0xff,
    trackLen & 0xff,
  ];

  return new Uint8Array([...header, ...trackBytes]);
}

/**
 * Encodes stereo/mono Float32 PCM channel arrays into a 16-bit PCM WAV binary buffer.
 */
export function encodePcmToWav(
  channels: Float32Array[],
  sampleRate: number
): Uint8Array {
  const numChannels = Math.max(1, Math.min(2, channels.length));
  const length = channels[0]?.length ?? 0;
  const dataBytes = length * numChannels * 2;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataBytes, true);

  let offset = 44;
  for (let i = 0; i < length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Uint8Array(buffer);
}

const CLEAN_NOTE_NAMES_BY_CHROMA = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];

function transposePitchClassClean(pc: string, semitones: number): string {
  const chroma = Note.chroma(pc);
  if (typeof chroma !== 'number') {
    return Note.transpose(pc, Interval.fromSemitones(semitones)) || pc;
  }
  const targetChroma = (((chroma + semitones) % 12) + 12) % 12;
  return CLEAN_NOTE_NAMES_BY_CHROMA[targetChroma];
}

export function transposeChordSymbol(symbol: string, semitones: number): string {
  const clean = normalizeChordInput(symbol);
  if (!clean || semitones === 0) return clean;
  const [mainPart, slashBass] = clean.split('/');
  const rootMatch = mainPart.match(/^([A-Ga-g])([#b]?)(.*)$/);
  if (!rootMatch) return clean;

  const root = `${rootMatch[1].toUpperCase()}${rootMatch[2]}`;
  const quality = rootMatch[3];
  const nextRoot = transposePitchClassClean(root, semitones);

  if (slashBass) {
    const bassMatch = slashBass.match(/^([A-Ga-g])([#b]?)$/);
    if (bassMatch) {
      const nextBass = transposePitchClassClean(
        `${bassMatch[1].toUpperCase()}${bassMatch[2]}`,
        semitones
      );
      return `${nextRoot}${quality}/${nextBass}`;
    }
  }
  return `${nextRoot}${quality}`;
}

export function transposeDraftAll(
  draft: SketchpadDraft,
  semitones: number
): SketchpadDraft {
  if (semitones === 0) return draft;
  const currentChroma = Note.chroma(draft.keyRoot) ?? 0;
  const nextChroma = (((currentChroma + semitones) % 12) + 12) % 12;
  const nextKeyRoot =
    KEY_ROOT_OPTIONS.find((k) => Note.chroma(k) === nextChroma) ??
    CLEAN_NOTE_NAMES_BY_CHROMA[nextChroma];

  return {
    ...draft,
    keyRoot: nextKeyRoot,
    sections: draft.sections.map((sec) => ({
      ...sec,
      text: sec.text.replace(/\[([^\]]+)\]/g, (_m, inner) => {
        return `[${transposeChordSymbol(String(inner), semitones)}]`;
      }),
      chordSchedule: sec.chordSchedule?.map((item) => ({
        ...item,
        symbol: transposeChordSymbol(item.symbol, semitones),
      })),
    })),
    melodyNotes: draft.melodyNotes.map((n) => ({
      ...n,
      midi: Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, n.midi + semitones)),
    })),
  };
}

/**
 * Transposes the entire song draft (keyRoot, inline [Chord] tags, chordSchedule, and melodyNotes)
 * to a target key root using the shortest musical semitone distance in [-6, +6].
 */
export function transposeDraftToKey(
  draft: SketchpadDraft,
  targetKeyRoot: string
): { draft: SketchpadDraft; semitones: number } {
  const canonicalTarget = normalizeKeyRoot(targetKeyRoot);
  const fromChroma = Note.chroma(draft.keyRoot);
  const toChroma = Note.chroma(canonicalTarget);

  if (typeof fromChroma !== 'number' || typeof toChroma !== 'number') {
    return {
      draft: { ...draft, keyRoot: canonicalTarget },
      semitones: 0,
    };
  }

  const rawDiff = (((toChroma - fromChroma) % 12) + 12) % 12;
  if (rawDiff === 0) {
    return {
      draft: { ...draft, keyRoot: canonicalTarget },
      semitones: 0,
    };
  }

  let semitones = rawDiff > 6 ? rawDiff - 12 : rawDiff;
  if (rawDiff === 6 && draft.melodyNotes.length > 0) {
    const avgMidi =
      draft.melodyNotes.reduce((sum, n) => sum + n.midi, 0) / draft.melodyNotes.length;
    semitones = avgMidi > 71 ? -6 : 6;
  }

  const transposed = transposeDraftAll(draft, semitones);
  return {
    draft: {
      ...transposed,
      keyRoot: canonicalTarget,
    },
    semitones,
  };
}

export const PROGRESSION_PRESETS: ProgressionPreset[] = [
  {
    id: 'vpop-ballad',
    label: 'Ballad Việt Quốc Dân',
    desc: 'VIm7 – IVmaj7 – Iadd9 – V/VII',
    moodHint: 'pop-ballad',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [`${n[0]}m7`, `${n[5]}maj7`, `${n[2]}maj7`, `${n[6]}7`];
      }
      return [`${n[5]}m7`, `${n[3]}maj7`, `${n[0]}add9`, `${n[4]}/${n[6]}`];
    },
  },
  {
    id: 'royal-road',
    label: 'City Pop / Lofi (Royal Road)',
    desc: 'IVmaj7 – V13 – IIIm7 – VIm9',
    moodHint: 'lofi-chill',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [`${n[3]}m9`, `${n[6]}13`, `${n[2]}maj7`, `${n[0]}m9`];
      }
      return [`${n[3]}maj7`, `${n[4]}13`, `${n[2]}m7`, `${n[5]}m9`];
    },
  },
  {
    id: 'neosoul-251',
    label: 'Neo-Soul II–V–I–VI',
    desc: 'IIm9 – V13 – Imaj7 – VI7',
    moodHint: 'neo-soul',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [`${n[1]}m7b5`, `${n[4]}7`, `${n[0]}m9`, `${n[5]}maj7`];
      }
      return [`${n[1]}m9`, `${n[4]}13`, `${n[0]}maj7`, `${n[5]}7`];
    },
  },
  {
    id: 'canon-modern',
    label: 'Canon Ballad 8 Nhịp',
    desc: 'I – V/VII – VIm7 – IIIm7 – IVmaj7 – I/III – IIm7 – Vsus4',
    moodHint: 'pop-ballad',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [
          `${n[0]}m7`,
          `${n[4]}/${n[6]}`,
          `${n[5]}maj7`,
          `${n[2]}maj7`,
          `${n[3]}m7`,
          `${n[0]}m7`,
          `${n[1]}m7b5`,
          `${n[4]}7`,
        ];
      }
      return [
        `${n[0]}add9`,
        `${n[4]}/${n[6]}`,
        `${n[5]}m7`,
        `${n[2]}m7`,
        `${n[3]}maj7`,
        `${n[0]}/${n[2]}`,
        `${n[1]}m7`,
        `${n[4]}sus4`,
      ];
    },
  },
  {
    id: 'rnb-borrowed',
    label: 'R&B Sâu Lắng (IVm6)',
    desc: 'IVmaj7 – IVm6 – IIIm7 – VIm9',
    moodHint: 'rnb',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [`${n[5]}maj7`, `${n[3]}m6`, `${n[2]}maj7`, `${n[4]}7`];
      }
      return [`${n[3]}maj7`, `${n[3]}m6`, `${n[2]}m7`, `${n[5]}m9`];
    },
  },
  {
    id: 'jazz-turnaround',
    label: 'Vòng Quán Cũ (I–VI–II–V)',
    desc: 'Imaj7 – VIm9 – IIm9 – V13',
    moodHint: 'lofi-chill',
    buildChords: (keyRoot, scaleMode) => {
      const n = getScaleNotes(keyRoot, scaleMode);
      if (scaleMode === 'minor') {
        return [`${n[0]}m9`, `${n[5]}maj7`, `${n[1]}m7b5`, `${n[4]}7`];
      }
      return [`${n[0]}maj7`, `${n[5]}m9`, `${n[1]}m9`, `${n[4]}13`];
    },
  },
];

export const COMPUTER_KEY_TO_MIDI: Record<string, number> = {
  z: 48, // C3
  s: 49,
  x: 50,
  d: 51,
  c: 52,
  v: 53,
  g: 54,
  b: 55,
  h: 56,
  n: 57,
  j: 58,
  m: 59, // B3
  q: 60, // C4
  '2': 61,
  w: 62,
  '3': 63,
  e: 64,
  r: 65,
  '5': 66,
  t: 67,
  '6': 68,
  y: 69,
  '7': 70,
  u: 71, // B4
  i: 72, // C5
  '9': 73,
  o: 74,
  '0': 75,
  p: 76, // E5
};

/**
 * Resolves a computer keystroke into a playable MIDI note within C2 (36) .. C6 (84),
 * shifting by octaveOffset (-1 = C2..E4, 0 = C3..E5, +1 = C4..C6).
 */
export function resolveComputerKeyToMidi(
  key: string,
  octaveOffset = 0
): number | null {
  const baseMidi = COMPUTER_KEY_TO_MIDI[key.toLowerCase()];
  if (typeof baseMidi !== 'number') return null;
  const clampedOffset = Math.max(-1, Math.min(1, Math.round(octaveOffset)));
  const shifted = baseMidi + clampedOffset * 12;
  if (shifted < PIANO_MIN_MIDI || shifted > PIANO_MAX_MIDI) return null;
  return shifted;
}

export function getShortcutLabelsForOctave(
  octaveOffset = 0
): Record<number, string> {
  const labels: Record<number, string> = {};
  Object.keys(COMPUTER_KEY_TO_MIDI).forEach((key) => {
    const midi = resolveComputerKeyToMidi(key, octaveOffset);
    if (midi !== null && !labels[midi]) {
      labels[midi] = key.toUpperCase();
    }
  });
  return labels;
}

export interface SectionBarSlot {
  barIndex: number;
  primaryChord: string;
  secondaryChord: string | null;
  hasExplicitChord: boolean;
  arpPattern: ConcreteArpeggioPatternId;
  eventIndex: number;
}

export function extractSectionBarSlots(
  section: SongSection,
  fallbackChord = 'Cmaj7',
  options?: {
    backingPattern?: BackingPatternId;
    chordArpStyles?: Record<string, ConcreteArpeggioPatternId>;
    songMood?: MoodStyleId;
    beatsPerBar?: number;
  }
): SectionBarSlot[] {
  const beatsPerBar = options?.beatsPerBar ?? 4;
  const { events } = buildChordTimeline([section], options);
  const slots: SectionBarSlot[] = [];
  let runningChord = events[0]?.symbol ?? fallbackChord;
  let runningArp: ConcreteArpeggioPatternId =
    events[0]?.arpPattern ?? resolveConcreteArpPattern(options?.backingPattern) ?? 'ballad-wave';

  for (let b = 0; b < section.bars; b++) {
    const barStart = b * beatsPerBar;
    const barEnd = (b + 1) * beatsPerBar;
    const inBar = events.filter(
      (ev) => ev.startBeat >= barStart - 0.01 && ev.startBeat < barEnd - 0.01
    );
    if (inBar.length > 0) {
      runningChord = inBar[0].symbol;
      runningArp = inBar[0].arpPattern;
      slots.push({
        barIndex: b,
        primaryChord: inBar[0].symbol,
        secondaryChord: inBar[1]?.symbol ?? null,
        hasExplicitChord: true,
        arpPattern: inBar[0].arpPattern,
        eventIndex: inBar[0].eventIndexInSection,
      });
    } else {
      slots.push({
        barIndex: b,
        primaryChord: runningChord,
        secondaryChord: null,
        hasExplicitChord: false,
        arpPattern: runningArp,
        eventIndex: -1,
      });
    }
  }
  return slots;
}

/**
 * Replaces or inserts the primary chord for a given bar index cleanly inside section.text
 * without disturbing surrounding Vietnamese lyrics.
 */
export function updateBarChordInSectionText(
  section: SongSection,
  barIndex: number,
  newChord: string,
  beatsPerBar = 4
): string {
  const cleanChord = normalizeChordInput(newChord);
  if (!cleanChord) return section.text;

  const lines = section.text.split(/\r?\n/);
  const nonEmptyIndices = lines
    .map((l, idx) => (l.trim().length > 0 ? idx : -1))
    .filter((i) => i >= 0);

  if (nonEmptyIndices.length === 0) {
    const built: string[] = [];
    for (let b = 0; b < section.bars; b++) {
      built.push(b === barIndex ? `[${cleanChord}]Viết lời tại đây` : '[...]');
    }
    return built.join('\n');
  }

  const beatsPerLine = (section.bars * beatsPerBar) / nonEmptyIndices.length;
  const barStartBeat = barIndex * beatsPerBar;
  const barEndBeat = barStartBeat + beatsPerBar;

  // Locate first chord tag whose timeline beat falls in [barStartBeat, barEndBeat)
  let targetLineIdx = -1;
  let targetMatchStart = -1;
  let targetMatchLen = 0;

  for (let posIdx = 0; posIdx < nonEmptyIndices.length; posIdx++) {
    const lineIdx = nonEmptyIndices[posIdx];
    const lineText = lines[lineIdx];
    const lineBaseBeat = posIdx * beatsPerLine;
    const parsed = parseChordsFromLine(lineText, beatsPerLine);

    const chordInBarIdx = parsed.chords.findIndex((c) => {
      const globalBeat = lineBaseBeat + c.beatOffset;
      return globalBeat >= barStartBeat - 0.01 && globalBeat < barEndBeat - 0.01;
    });

    if (chordInBarIdx >= 0) {
      let count = 0;
      const regex = /\[([^\]]+)\]/g;
      let m: RegExpExecArray | null;
      while ((m = regex.exec(lineText)) !== null) {
        if (count === chordInBarIdx) {
          targetLineIdx = lineIdx;
          targetMatchStart = m.index;
          targetMatchLen = m[0].length;
          break;
        }
        count += 1;
      }
      if (targetLineIdx >= 0) break;
    }
  }

  if (targetLineIdx >= 0 && targetMatchStart >= 0) {
    const line = lines[targetLineIdx];
    lines[targetLineIdx] =
      line.slice(0, targetMatchStart) +
      `[${cleanChord}]` +
      line.slice(targetMatchStart + targetMatchLen);
    return lines.join('\n');
  }

  // Otherwise prepend [newChord] at the best matching line for that bar
  const approxPosIdx = Math.min(
    nonEmptyIndices.length - 1,
    Math.floor(barStartBeat / Math.max(0.5, beatsPerLine))
  );
  const insertLineIdx = nonEmptyIndices[approxPosIdx] ?? 0;
  lines[insertLineIdx] = `[${cleanChord}]${lines[insertLineIdx]}`;
  return lines.join('\n');
}

/**
 * Maps any piano MIDI note to the lush diatonic chord at that scale degree (for 1-Key Chord Mode).
 */
export function getDiatonicChordForPianoKey(
  midi: number,
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  mood: MoodStyleId
): string {
  const scaleNotes = getScaleNotes(keyRoot, scaleMode);
  const diatonicChords = getDiatonicChordsForKey(keyRoot, scaleMode, mood);
  const chroma = ((midi % 12) + 12) % 12;

  let bestDegreeIdx = 0;
  let bestDist = Infinity;
  scaleNotes.forEach((pc, idx) => {
    const c = Note.chroma(pc);
    if (typeof c !== 'number') return;
    const rawDiff = Math.abs(chroma - c);
    const dist = Math.min(rawDiff, 12 - rawDiff);
    if (dist < bestDist) {
      bestDist = dist;
      bestDegreeIdx = idx;
    }
  });

  return diatonicChords[bestDegreeIdx] ?? diatonicChords[0] ?? 'Cmaj7';
}

const MELODY_RHYTHM_PATTERNS: Array<
  Array<{ offset: number; dur: number; chordTonePrefer: number }>
> = [
  [
    { offset: 0, dur: 1.5, chordTonePrefer: 2 },
    { offset: 1.5, dur: 0.5, chordTonePrefer: 1 },
    { offset: 2, dur: 1, chordTonePrefer: 3 },
    { offset: 3, dur: 1, chordTonePrefer: 0 },
  ],
  [
    { offset: 0, dur: 1, chordTonePrefer: 1 },
    { offset: 1, dur: 1, chordTonePrefer: 2 },
    { offset: 2, dur: 1.5, chordTonePrefer: 0 },
    { offset: 3.5, dur: 0.5, chordTonePrefer: 1 },
  ],
  [
    { offset: 0, dur: 2, chordTonePrefer: 2 },
    { offset: 2, dur: 1, chordTonePrefer: 1 },
    { offset: 3, dur: 1, chordTonePrefer: 0 },
  ],
  [
    { offset: 0, dur: 1, chordTonePrefer: 0 },
    { offset: 1, dur: 0.5, chordTonePrefer: 1 },
    { offset: 1.5, dur: 1.5, chordTonePrefer: 2 },
    { offset: 3, dur: 1, chordTonePrefer: 1 },
  ],
];

/**
 * Generates an expressive, singable Piano/Vocal melody aligned with the section's chords & key scale.
 */
export function generateHarmonicMelodyForSection(
  section: SongSection,
  keyRoot: string,
  scaleMode: 'major' | 'minor',
  variationSeed = 0,
  beatsPerBar = 4
): MelodyNote[] {
  const { events } = buildChordTimeline([section], { beatsPerBar });
  const totalBeats = section.bars * beatsPerBar;
  const fallbackVoicing = resolvePianistVoicing(
    scaleMode === 'minor' ? `${keyRoot}m7` : `${keyRoot}maj7`,
    0
  );

  const notes: MelodyNote[] = [];
  let prevMidi = 69;

  for (let b = 0; b < section.bars; b++) {
    const barStart = b * beatsPerBar;
    const isLastBar = b === section.bars - 1;
    const pattern =
      MELODY_RHYTHM_PATTERNS[(b + Math.abs(variationSeed)) % MELODY_RHYTHM_PATTERNS.length];

    pattern.forEach((step, sIdx) => {
      if (step.offset >= beatsPerBar) return;
      const beat = barStart + step.offset;
      if (beat >= totalBeats) return;
      // Leave graceful vocal breath at end of final bar
      if (isLastBar && sIdx === pattern.length - 1 && step.offset >= beatsPerBar - 1.5) {
        return;
      }

      const activeChord =
        [...events]
          .reverse()
          .find((ev) => ev.startBeat <= beat + 0.05) ?? null;

      const poolMidis =
        activeChord?.rightHandMidis && activeChord.rightHandMidis.length > 0
          ? activeChord.rightHandMidis
          : fallbackVoicing.rightHandMidis;

      const rawPick =
        poolMidis[(step.chordTonePrefer + variationSeed) % poolMidis.length] ?? 67;
      let targetMidi = rawPick;
      while (targetMidi < 62) targetMidi += 12;
      while (targetMidi > 77) targetMidi -= 12;

      // Smooth contour: avoid wide jumps > 7 semitones
      if (Math.abs(targetMidi - prevMidi) > 7) {
        if (targetMidi > prevMidi && targetMidi - 12 >= 60) targetMidi -= 12;
        else if (targetMidi < prevMidi && targetMidi + 12 <= 79) targetMidi += 12;
      }

      // Snap passing weak-beat note cleanly inside active scale
      const finalMidi = snapMidiToScale(targetMidi, keyRoot, scaleMode);
      prevMidi = finalMidi;

      const dur = isLastBar && beat >= totalBeats - 2 ? Math.min(2, totalBeats - beat) : step.dur;
      notes.push({
        id: `auto-${section.id}-${b}-${sIdx}-${variationSeed}`,
        sectionId: section.id,
        midi: finalMidi,
        startBeat: beat,
        durationBeats: Math.max(0.5, dur),
        velocity: sIdx === 0 ? 0.88 : sIdx === 2 ? 0.84 : 0.76,
      });
    });
  }

  return notes;
}

export interface SongIdeaTemplate {
  id: string;
  label: string;
  subtitle: string;
  keyRoot: string;
  scaleMode: 'major' | 'minor';
  mood: MoodStyleId;
  bpm: number;
  backingInstrument: BackingInstrumentId;
  backingPattern: BackingPatternId;
  drumPattern: DrumPatternId;
  sectionText: string;
}

export const SONG_IDEA_TEMPLATES: SongIdeaTemplate[] = [
  {
    id: 'idea-ballad-mua',
    label: 'Ballad Đêm Mưa',
    subtitle: 'Grand Piano rải · C Trưởng · 72 BPM',
    keyRoot: 'C',
    scaleMode: 'major',
    mood: 'pop-ballad',
    bpm: 72,
    backingInstrument: 'piano-ballad',
    backingPattern: 'ballad-arpeggio',
    drumPattern: 'none',
    sectionText:
      '[Am9]Ngoài hiên mưa rơi [Fmaj7]nhẹ phím đàn\n' +
      '[Cadd9]Gửi theo câu hát [G/B]chút mơ màng\n' +
      '[Dm9]Bàn tay khẽ chạm [G13]nỗi nhớ sang\n' +
      '[Cmaj7]Dịu dàng khép lại [G7]ánh đèn vàng',
  },
  {
    id: 'idea-citypop-lofi',
    label: 'City Pop Phố Khuya',
    subtitle: 'Grand Piano dày · F Trưởng · 86 BPM',
    keyRoot: 'F',
    scaleMode: 'major',
    mood: 'lofi-chill',
    bpm: 86,
    backingInstrument: 'piano-ballad',
    backingPattern: 'pop-comp',
    drumPattern: 'lofi',
    sectionText:
      '[Bbmaj7]Chuyến xe đêm lướt [C13]qua ánh đèn\n' +
      '[Am7]Phố quen bỗng hóa [Dm9]giấc mơ êm\n' +
      '[Gm9]Còn lại dư âm [C9sus4]giữa nhịp tim\n' +
      '[Fmaj7]Vài dòng thư gửi [F7]gió đi tìm',
  },
  {
    id: 'idea-neosoul-smooth',
    label: 'Neo-Soul Hoàng Hôn',
    subtitle: 'Rhodes + Hợp âm màu · Eb Trưởng · 88 BPM',
    keyRoot: 'Eb',
    scaleMode: 'major',
    mood: 'neo-soul',
    bpm: 88,
    backingInstrument: 'rhodes',
    backingPattern: 'rich-block',
    drumPattern: 'boombap',
    sectionText:
      '[Fm9]Nắng nghiêng qua góc [Bb13]quán quen rồi\n' +
      '[Ebmaj7]Khẽ ngân giai điệu [Cm9]ấm bờ môi\n' +
      '[Fm9]Chậm lại một nhịp [Bb7]để thấy thôi\n' +
      '[Ebmaj7]Bình yên tan nhẹ [G7]giữa mây trôi',
  },
  {
    id: 'idea-acoustic-chieu',
    label: 'Acoustic Tự Sự',
    subtitle: 'Guitar Mộc & Piano · G Trưởng · 94 BPM',
    keyRoot: 'G',
    scaleMode: 'major',
    mood: 'acoustic',
    bpm: 94,
    backingInstrument: 'guitar-strum',
    backingPattern: 'ballad-arpeggio',
    drumPattern: 'none',
    sectionText:
      '[Gadd9]Chiều buông tiếng gió [D/F#]hát bên đồi\n' +
      '[Em7]Kể lại chuyện cũ [Bm7]tháng năm trôi\n' +
      '[Cmaj7]Bật dây đàn sáng [G/B]ấm lưng trời\n' +
      '[Am7]Hát câu mộc mạc [Dsus4]chẳng đổi dời',
  },
];

export function createStarterDrafts(): SketchpadDraft[] {
  const now = Date.now();
  return [
    {
      id: 'draft-lang-le-sau-vai-em',
      title: 'Lặng Lẽ Sau Vai Em (Ballad Piano · Fm → F#m)',
      keyRoot: 'F',
      scaleMode: 'minor',
      mood: 'pop-ballad',
      bpm: 72,
      backingInstrument: 'piano-ballad',
      backingPattern: 'auto-song',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'ballad',
      melodyInstrument: 'piano',
      melodyMuted: false,
      melodyPlaybackMode: 'all',
      mutedMelodySectionIds: [],
      scaleSnap: true,
      updatedAt: now + 60_000,
      sections: [
        {
          id: 'sec-llsv-intro',
          kind: 'Intro',
          label: 'Intro — Piano Chủ Đề (Tone Fm · 4/4)',
          bars: 8,
          text:
            '[Dbmaj7](Dạo Piano: F5-G5-Ab5-Eb5) [Eb]... [Cm7]... [Fm7]...\n' +
            '[Bbm7](Hòa âm lặng lẽ) [Cm7]... [Fm7]... Đã bao',
          chordSchedule: [
            { symbol: 'Dbmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Eb', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Cm7', startBeat: 8, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Fm7', startBeat: 12, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Bbm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Cm7', startBeat: 20, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Fm7', startBeat: 24, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Fm7', startBeat: 28, durationBeats: 4, arpPattern: 'pinch-plucked' },
          ],
        },
        {
          id: 'sec-llsv-verse-1',
          kind: 'Verse',
          label: 'Verse — Đã Bao Đêm Anh Muốn Nói',
          bars: 8,
          text:
            '[Dbmaj7]đêm anh muốn nói hết nỗi [Eb]lòng giấu kín bấy\n' +
            '[Fm7]lâu... Ngồi bên\n' +
            '[Bbm7]nhau nghe em nhắc tên người [C7]ấy ánh mắt rạng\n' +
            '[Fm7]ngời... Đôi',
          chordSchedule: [
            { symbol: 'Dbmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Eb', startBeat: 4, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Fm7', startBeat: 8, durationBeats: 8, arpPattern: 'ballad-wave' },
            { symbol: 'Bbm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'C7', startBeat: 20, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Fm7', startBeat: 24, durationBeats: 8, arpPattern: 'ballad-wave' },
          ],
        },
        {
          id: 'sec-llsv-pre',
          kind: 'Pre-Chorus',
          label: 'Pre-Chorus — Sợ Chạm Vào Nỗi Buồn',
          bars: 8,
          text:
            '[Bbm7]khi em quay đi tránh ánh mắt [Eb] anh sợ chạm vào nỗi\n' +
            '[Abmaj7] buồn chưa kịp giấu trong tim. [Dbmaj7] Chẳng\n' +
            '[Gm7b5]dám bước tới càng chẳng [C7]dám để giọt nước mắt chạm\n' +
            '[Fm7]mi. Nên anh chọn',
          chordSchedule: [
            { symbol: 'Bbm7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'Eb', startBeat: 4, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Abmaj7', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'Dbmaj7', startBeat: 12, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Gm7b5', startBeat: 16, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'C7', startBeat: 20, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Fm7', startBeat: 24, durationBeats: 8, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-llsv-chorus-1',
          kind: 'Chorus',
          label: 'Điệp Khúc 1 — Cả Bầu Trời Thu Nhỏ Lại',
          bars: 8,
          text:
            '[Dbmaj7]đứng sau vai, để [Eb]gió thôi chạm em để có thể\n' +
            '[Cm7]dõi theo bình yên êm [Fm7]ấm hơn. Cả bầu\n' +
            '[Bbm7]trời bỗng dưng thu nhỏ lại [C7] chỉ vừa hình bóng\n' +
            '[Fm7]em. [Eb] Nên anh nguyện',
          chordSchedule: [
            { symbol: 'Dbmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Eb', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Cm7', startBeat: 8, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Fm7', startBeat: 12, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Bbm7', startBeat: 16, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'C7', startBeat: 20, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Fm7', startBeat: 24, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Eb', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-llsv-chorus-2',
          kind: 'Chorus',
          label: 'Điệp Khúc 2 — Thế Giới Anh Dịu Dàng',
          bars: 8,
          text:
            '[Dbmaj7]mãi đi bên [Eb] đời, dù không chung\n' +
            '[Cm7]lối nhưng lòng chưa cách [Fm7]xa. [Fm7] Từ ngày\n' +
            '[Bbm7]ấy thế giới anh dịu [Cm7]dàng đến\n' +
            '[Fm7]lạ.',
          chordSchedule: [
            { symbol: 'Dbmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Eb', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Cm7', startBeat: 8, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Fm7', startBeat: 12, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Fm7', startBeat: 16, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Bbm7', startBeat: 20, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Cm7', startBeat: 24, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Fm7', startBeat: 28, durationBeats: 4, arpPattern: 'rising-arp' },
          ],
        },
        {
          id: 'sec-llsv-bridge',
          kind: 'Bridge',
          label: 'Giang Tấu — Chuyển Tông Fm → F#m (+½ Cung)',
          bars: 4,
          text:
            '[Bbm] (Dạo chuyển tông)\n' +
            '[Cm] (Dâng cao trào)\n' +
            '[Bm7] (Nâng tông F#m)\n' +
            '[C#7] Nên anh chọn',
          chordSchedule: [
            { symbol: 'Bbm', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Cm', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'Bm7', startBeat: 8, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'C#7', startBeat: 12, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
          ],
        },
        {
          id: 'sec-llsv-chorus-up-1',
          kind: 'Chorus',
          label: 'Điệp Khúc Cao Trào (Tone F#m) — Đứng Sau Vai',
          bars: 8,
          text:
            '[Dmaj7]đứng sau vai, để [E]gió thôi chạm em để có thể\n' +
            '[C#m7]dõi theo bình yên êm [F#m7]ấm hơn. Cả bầu\n' +
            '[Bm7]trời bỗng dưng thu nhỏ lại [C#7] chỉ vừa hình bóng\n' +
            '[F#m7]em. [E] Nên anh nguyện',
          chordSchedule: [
            { symbol: 'Dmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'E', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C#m7', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'F#m7', startBeat: 12, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Bm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C#7', startBeat: 20, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'F#m7', startBeat: 24, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'E', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-llsv-chorus-up-2',
          kind: 'Chorus',
          label: 'Điệp Khúc Cuối (Tone F#m) — Dịu Dàng Đến Lạ',
          bars: 8,
          text:
            '[Dmaj7]mãi đi bên [E] đời, dù không chung\n' +
            '[C#m7]lối nhưng lòng chưa cách [F#m7]xa. [F#m7] Từ ngày\n' +
            '[Bm7]ấy thế giới anh dịu [C#m7]dàng đến\n' +
            '[F#m7]lạ.',
          chordSchedule: [
            { symbol: 'Dmaj7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'E', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C#m7', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'F#m7', startBeat: 12, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'F#m7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'Bm7', startBeat: 20, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'C#m7', startBeat: 24, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'F#m7', startBeat: 28, durationBeats: 4, arpPattern: 'falling-arp' },
          ],
        },
        {
          id: 'sec-llsv-outro',
          kind: 'Outro',
          label: 'Outro — Ước Mình Gặp Nhau Sớm Hơn',
          bars: 4,
          text: '[C#7] Giờ [Dmaj7]chỉ ước mình gặp được nhau [E]sớm hơn [F#m]thôi.',
          chordSchedule: [
            { symbol: 'C#7', startBeat: 0, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Dmaj7', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'E', startBeat: 8, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'F#m', startBeat: 12, durationBeats: 4, arpPattern: 'arp-ballad-1' },
          ],
        },
      ],
      melodyNotes: [
        // 1. Intro (8 bars = 32 beats, Tone Fm — lyrical F5-G5-Ab5-Eb5 motif)
        { id: 'llsvi-1', sectionId: 'sec-llsv-intro', midi: 77, startBeat: 0.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'llsvi-2', sectionId: 'sec-llsv-intro', midi: 79, startBeat: 1.0, durationBeats: 0.5, velocity: 0.77 },
        { id: 'llsvi-3', sectionId: 'sec-llsv-intro', midi: 80, startBeat: 1.5, durationBeats: 1.5, velocity: 0.81 },
        { id: 'llsvi-4', sectionId: 'sec-llsv-intro', midi: 75, startBeat: 3.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'llsvi-5', sectionId: 'sec-llsv-intro', midi: 77, startBeat: 4.0, durationBeats: 1.5, velocity: 0.77 },
        { id: 'llsvi-6', sectionId: 'sec-llsv-intro', midi: 75, startBeat: 5.5, durationBeats: 0.5, velocity: 0.75 },
        { id: 'llsvi-7', sectionId: 'sec-llsv-intro', midi: 73, startBeat: 6.0, durationBeats: 1.0, velocity: 0.74 },
        { id: 'llsvi-8', sectionId: 'sec-llsv-intro', midi: 75, startBeat: 7.0, durationBeats: 1.0, velocity: 0.75 },
        { id: 'llsvi-9', sectionId: 'sec-llsv-intro', midi: 75, startBeat: 8.0, durationBeats: 1.5, velocity: 0.77 },
        { id: 'llsvi-10', sectionId: 'sec-llsv-intro', midi: 73, startBeat: 9.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'llsvi-11', sectionId: 'sec-llsv-intro', midi: 72, startBeat: 10.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'llsvi-12', sectionId: 'sec-llsv-intro', midi: 70, startBeat: 10.5, durationBeats: 0.5, velocity: 0.72 },
        { id: 'llsvi-13', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 11.0, durationBeats: 1.0, velocity: 0.72 },
        { id: 'llsvi-14', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 12.0, durationBeats: 1.0, velocity: 0.73 },
        { id: 'llsvi-15', sectionId: 'sec-llsv-intro', midi: 70, startBeat: 13.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'llsvi-16', sectionId: 'sec-llsv-intro', midi: 72, startBeat: 13.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'llsvi-17', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 14.0, durationBeats: 1.0, velocity: 0.72 },
        { id: 'llsvi-18', sectionId: 'sec-llsv-intro', midi: 67, startBeat: 15.0, durationBeats: 1.0, velocity: 0.72 },
        { id: 'llsvi-19', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 16.0, durationBeats: 1.5, velocity: 0.75 },
        { id: 'llsvi-20', sectionId: 'sec-llsv-intro', midi: 70, startBeat: 17.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'llsvi-21', sectionId: 'sec-llsv-intro', midi: 72, startBeat: 18.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'llsvi-22', sectionId: 'sec-llsv-intro', midi: 75, startBeat: 19.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'llsvi-23', sectionId: 'sec-llsv-intro', midi: 73, startBeat: 20.0, durationBeats: 1.5, velocity: 0.76 },
        { id: 'llsvi-24', sectionId: 'sec-llsv-intro', midi: 72, startBeat: 21.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'llsvi-25', sectionId: 'sec-llsv-intro', midi: 70, startBeat: 22.0, durationBeats: 1.5, velocity: 0.74 },
        { id: 'llsvi-26', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 23.5, durationBeats: 0.5, velocity: 0.72 },
        { id: 'llsvi-27', sectionId: 'sec-llsv-intro', midi: 68, startBeat: 24.0, durationBeats: 4.0, velocity: 0.75 },
        { id: 'llsvi-28', sectionId: 'sec-llsv-intro', midi: 65, startBeat: 28.0, durationBeats: 2.0, velocity: 0.70 },
        { id: 'llsvi-29', sectionId: 'sec-llsv-intro', midi: 65, startBeat: 31.0, durationBeats: 0.5, velocity: 0.73 }, // Đã
        { id: 'llsvi-30', sectionId: 'sec-llsv-intro', midi: 67, startBeat: 31.5, durationBeats: 0.5, velocity: 0.75 }, // bao

        // 2. Verse 1 (8 bars = 32 beats)
        { id: 'llsvv-1', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 0.0, durationBeats: 0.5, velocity: 0.74 }, // đêm
        { id: 'llsvv-2', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 0.5, durationBeats: 0.5, velocity: 0.73 }, // anh
        { id: 'llsvv-3', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 1.0, durationBeats: 0.5, velocity: 0.75 }, // muốn
        { id: 'llsvv-4', sectionId: 'sec-llsv-verse-1', midi: 72, startBeat: 1.5, durationBeats: 1.0, velocity: 0.79 }, // nói
        { id: 'llsvv-5', sectionId: 'sec-llsv-verse-1', midi: 72, startBeat: 2.5, durationBeats: 0.5, velocity: 0.77 }, // hết
        { id: 'llsvv-6', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 3.0, durationBeats: 1.0, velocity: 0.75 }, // nỗi
        { id: 'llsvv-7', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 4.0, durationBeats: 1.5, velocity: 0.78 }, // lòng
        { id: 'llsvv-8', sectionId: 'sec-llsv-verse-1', midi: 73, startBeat: 5.5, durationBeats: 0.5, velocity: 0.80 }, // giấu
        { id: 'llsvv-9', sectionId: 'sec-llsv-verse-1', midi: 72, startBeat: 6.0, durationBeats: 1.0, velocity: 0.78 }, // kín
        { id: 'llsvv-10', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 7.0, durationBeats: 1.0, velocity: 0.74 }, // bấy
        { id: 'llsvv-11', sectionId: 'sec-llsv-verse-1', midi: 67, startBeat: 8.0, durationBeats: 5.5, velocity: 0.75 }, // lâu...
        { id: 'llsvv-12', sectionId: 'sec-llsv-verse-1', midi: 65, startBeat: 15.0, durationBeats: 0.5, velocity: 0.71 }, // Ngồi
        { id: 'llsvv-13', sectionId: 'sec-llsv-verse-1', midi: 67, startBeat: 15.5, durationBeats: 0.5, velocity: 0.73 }, // bên
        { id: 'llsvv-14', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 16.0, durationBeats: 0.5, velocity: 0.75 }, // nhau
        { id: 'llsvv-15', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 16.5, durationBeats: 0.5, velocity: 0.73 }, // nghe
        { id: 'llsvv-16', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 17.0, durationBeats: 0.5, velocity: 0.75 }, // em
        { id: 'llsvv-17', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 17.5, durationBeats: 0.5, velocity: 0.73 }, // nhắc
        { id: 'llsvv-18', sectionId: 'sec-llsv-verse-1', midi: 67, startBeat: 18.0, durationBeats: 1.0, velocity: 0.71 }, // tên
        { id: 'llsvv-19', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 19.0, durationBeats: 0.5, velocity: 0.73 }, // người
        { id: 'llsvv-20', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 19.5, durationBeats: 0.5, velocity: 0.77 }, // ấy
        { id: 'llsvv-21', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 20.0, durationBeats: 0.75, velocity: 0.78 }, // ánh
        { id: 'llsvv-22', sectionId: 'sec-llsv-verse-1', midi: 68, startBeat: 20.75, durationBeats: 0.75, velocity: 0.74 }, // mắt
        { id: 'llsvv-23', sectionId: 'sec-llsv-verse-1', midi: 67, startBeat: 21.5, durationBeats: 2.5, velocity: 0.74 }, // rạng
        { id: 'llsvv-24', sectionId: 'sec-llsv-verse-1', midi: 65, startBeat: 24.0, durationBeats: 6.0, velocity: 0.73 }, // ngời...
        { id: 'llsvv-25', sectionId: 'sec-llsv-verse-1', midi: 70, startBeat: 31.5, durationBeats: 0.5, velocity: 0.75 }, // Đôi

        // 3. Pre-Chorus (8 bars = 32 beats)
        { id: 'llsvp-1', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 0.0, durationBeats: 0.5, velocity: 0.82 }, // khi
        { id: 'llsvp-2', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 0.5, durationBeats: 0.5, velocity: 0.82 }, // em
        { id: 'llsvp-3', sectionId: 'sec-llsv-pre', midi: 73, startBeat: 1.0, durationBeats: 0.5, velocity: 0.84 }, // quay
        { id: 'llsvp-4', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 1.5, durationBeats: 0.5, velocity: 0.82 }, // đi
        { id: 'llsvp-5', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 2.0, durationBeats: 1.0, velocity: 0.84 }, // tránh
        { id: 'llsvp-6', sectionId: 'sec-llsv-pre', midi: 70, startBeat: 3.0, durationBeats: 0.5, velocity: 0.80 }, // ánh
        { id: 'llsvp-7', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 3.5, durationBeats: 2.0, velocity: 0.84 }, // mắt
        { id: 'llsvp-8', sectionId: 'sec-llsv-pre', midi: 73, startBeat: 5.5, durationBeats: 0.5, velocity: 0.85 }, // anh
        { id: 'llsvp-9', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 6.0, durationBeats: 0.5, velocity: 0.82 }, // sợ
        { id: 'llsvp-10', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 6.5, durationBeats: 0.5, velocity: 0.82 }, // chạm
        { id: 'llsvp-11', sectionId: 'sec-llsv-pre', midi: 73, startBeat: 7.0, durationBeats: 0.5, velocity: 0.85 }, // vào
        { id: 'llsvp-12', sectionId: 'sec-llsv-pre', midi: 72, startBeat: 7.5, durationBeats: 1.5, velocity: 0.84 }, // nỗi
        { id: 'llsvp-13', sectionId: 'sec-llsv-pre', midi: 70, startBeat: 9.0, durationBeats: 0.5, velocity: 0.82 }, // buồn
        { id: 'llsvp-14', sectionId: 'sec-llsv-pre', midi: 70, startBeat: 9.5, durationBeats: 0.5, velocity: 0.81 }, // chưa
        { id: 'llsvp-15', sectionId: 'sec-llsv-pre', midi: 70, startBeat: 10.0, durationBeats: 0.5, velocity: 0.82 }, // kịp
        { id: 'llsvp-16', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 10.5, durationBeats: 0.5, velocity: 0.80 }, // giấu
        { id: 'llsvp-17', sectionId: 'sec-llsv-pre', midi: 65, startBeat: 11.0, durationBeats: 0.5, velocity: 0.78 }, // trong
        { id: 'llsvp-18', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 11.5, durationBeats: 3.5, velocity: 0.81 }, // tim.
        { id: 'llsvp-19', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 15.5, durationBeats: 0.5, velocity: 0.81 }, // Chẳng
        { id: 'llsvp-20', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 16.0, durationBeats: 0.5, velocity: 0.81 }, // dám
        { id: 'llsvp-21', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 16.5, durationBeats: 0.5, velocity: 0.81 }, // bước
        { id: 'llsvp-22', sectionId: 'sec-llsv-pre', midi: 70, startBeat: 17.0, durationBeats: 1.5, velocity: 0.83 }, // tới
        { id: 'llsvp-23', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 18.5, durationBeats: 0.5, velocity: 0.80 }, // càng
        { id: 'llsvp-24', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 19.0, durationBeats: 1.0, velocity: 0.81 }, // chẳng
        { id: 'llsvp-25', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 20.0, durationBeats: 0.5, velocity: 0.80 }, // dám
        { id: 'llsvp-26', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 20.5, durationBeats: 0.5, velocity: 0.80 }, // để
        { id: 'llsvp-27', sectionId: 'sec-llsv-pre', midi: 65, startBeat: 21.0, durationBeats: 0.5, velocity: 0.78 }, // giọt
        { id: 'llsvp-28', sectionId: 'sec-llsv-pre', midi: 65, startBeat: 21.5, durationBeats: 0.5, velocity: 0.78 }, // nước
        { id: 'llsvp-29', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 22.0, durationBeats: 1.5, velocity: 0.81 }, // mắt
        { id: 'llsvp-30', sectionId: 'sec-llsv-pre', midi: 64, startBeat: 23.5, durationBeats: 0.5, velocity: 0.78 }, // chạm
        { id: 'llsvp-31', sectionId: 'sec-llsv-pre', midi: 65, startBeat: 24.0, durationBeats: 3.5, velocity: 0.81 }, // mi.
        { id: 'llsvp-32', sectionId: 'sec-llsv-pre', midi: 68, startBeat: 29.5, durationBeats: 0.5, velocity: 0.82 }, // Nên
        { id: 'llsvp-33', sectionId: 'sec-llsv-pre', midi: 67, startBeat: 30.0, durationBeats: 1.0, velocity: 0.81 }, // anh
        { id: 'llsvp-34', sectionId: 'sec-llsv-pre', midi: 65, startBeat: 31.0, durationBeats: 1.0, velocity: 0.80 }, // chọn

        // 4. Chorus 1 (8 bars = 32 beats, Tone Fm — soaring chorus line with Ab5 peak)
        { id: 'llsvc1-1', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 0.0, durationBeats: 1.5, velocity: 0.91 }, // đứng
        { id: 'llsvc1-2', sectionId: 'sec-llsv-chorus-1', midi: 77, startBeat: 1.5, durationBeats: 1.0, velocity: 0.93 }, // sau
        { id: 'llsvc1-3', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 2.5, durationBeats: 1.0, velocity: 0.90 }, // vai,
        { id: 'llsvc1-4', sectionId: 'sec-llsv-chorus-1', midi: 68, startBeat: 3.5, durationBeats: 0.5, velocity: 0.88 }, // để
        { id: 'llsvc1-5', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 4.0, durationBeats: 0.5, velocity: 0.89 }, // gió
        { id: 'llsvc1-6', sectionId: 'sec-llsv-chorus-1', midi: 73, startBeat: 4.5, durationBeats: 0.5, velocity: 0.90 }, // thôi
        { id: 'llsvc1-7', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 5.0, durationBeats: 0.5, velocity: 0.89 }, // chạm
        { id: 'llsvc1-8', sectionId: 'sec-llsv-chorus-1', midi: 70, startBeat: 5.5, durationBeats: 1.0, velocity: 0.88 }, // em
        { id: 'llsvc1-9', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 6.5, durationBeats: 0.5, velocity: 0.89 }, // để
        { id: 'llsvc1-10', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 7.0, durationBeats: 0.5, velocity: 0.90 }, // có
        { id: 'llsvc1-11', sectionId: 'sec-llsv-chorus-1', midi: 79, startBeat: 7.5, durationBeats: 0.5, velocity: 0.93 }, // thể
        { id: 'llsvc1-12', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 8.0, durationBeats: 1.0, velocity: 0.90 }, // dõi
        { id: 'llsvc1-13', sectionId: 'sec-llsv-chorus-1', midi: 79, startBeat: 9.0, durationBeats: 0.5, velocity: 0.93 }, // theo
        { id: 'llsvc1-14', sectionId: 'sec-llsv-chorus-1', midi: 77, startBeat: 9.5, durationBeats: 0.5, velocity: 0.91 }, // bình
        { id: 'llsvc1-15', sectionId: 'sec-llsv-chorus-1', midi: 80, startBeat: 10.0, durationBeats: 1.5, velocity: 0.94 }, // yên
        { id: 'llsvc1-16', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 11.5, durationBeats: 0.5, velocity: 0.90 }, // êm
        { id: 'llsvc1-17', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 12.0, durationBeats: 1.0, velocity: 0.89 }, // ấm
        { id: 'llsvc1-18', sectionId: 'sec-llsv-chorus-1', midi: 70, startBeat: 13.0, durationBeats: 1.5, velocity: 0.88 }, // hơn.
        { id: 'llsvc1-19', sectionId: 'sec-llsv-chorus-1', midi: 68, startBeat: 15.0, durationBeats: 0.5, velocity: 0.88 }, // Cả
        { id: 'llsvc1-20', sectionId: 'sec-llsv-chorus-1', midi: 70, startBeat: 15.5, durationBeats: 0.5, velocity: 0.89 }, // bầu
        { id: 'llsvc1-21', sectionId: 'sec-llsv-chorus-1', midi: 77, startBeat: 16.0, durationBeats: 1.0, velocity: 0.93 }, // trời
        { id: 'llsvc1-22', sectionId: 'sec-llsv-chorus-1', midi: 77, startBeat: 17.0, durationBeats: 0.5, velocity: 0.91 }, // bỗng
        { id: 'llsvc1-23', sectionId: 'sec-llsv-chorus-1', midi: 79, startBeat: 17.5, durationBeats: 0.5, velocity: 0.93 }, // dưng
        { id: 'llsvc1-24', sectionId: 'sec-llsv-chorus-1', midi: 77, startBeat: 18.0, durationBeats: 1.0, velocity: 0.92 }, // thu
        { id: 'llsvc1-25', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 19.0, durationBeats: 0.5, velocity: 0.90 }, // nhỏ
        { id: 'llsvc1-26', sectionId: 'sec-llsv-chorus-1', midi: 73, startBeat: 19.5, durationBeats: 2.0, velocity: 0.89 }, // lại
        { id: 'llsvc1-27', sectionId: 'sec-llsv-chorus-1', midi: 68, startBeat: 21.5, durationBeats: 0.5, velocity: 0.88 }, // chỉ
        { id: 'llsvc1-28', sectionId: 'sec-llsv-chorus-1', midi: 70, startBeat: 22.0, durationBeats: 0.5, velocity: 0.89 }, // vừa
        { id: 'llsvc1-29', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 22.5, durationBeats: 0.5, velocity: 0.90 }, // hình
        { id: 'llsvc1-30', sectionId: 'sec-llsv-chorus-1', midi: 75, startBeat: 23.0, durationBeats: 1.0, velocity: 0.92 }, // bóng
        { id: 'llsvc1-31', sectionId: 'sec-llsv-chorus-1', midi: 72, startBeat: 24.0, durationBeats: 3.5, velocity: 0.90 }, // em.
        { id: 'llsvc1-32', sectionId: 'sec-llsv-chorus-1', midi: 68, startBeat: 29.5, durationBeats: 0.5, velocity: 0.88 }, // Nên
        { id: 'llsvc1-33', sectionId: 'sec-llsv-chorus-1', midi: 67, startBeat: 30.0, durationBeats: 1.0, velocity: 0.87 }, // anh
        { id: 'llsvc1-34', sectionId: 'sec-llsv-chorus-1', midi: 65, startBeat: 31.0, durationBeats: 1.0, velocity: 0.86 }, // nguyện

        // 5. Chorus 2 (8 bars = 32 beats, Tone Fm)
        { id: 'llsvc2-1', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 0.0, durationBeats: 1.5, velocity: 0.91 }, // mãi
        { id: 'llsvc2-2', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 1.5, durationBeats: 0.5, velocity: 0.92 }, // đi
        { id: 'llsvc2-3', sectionId: 'sec-llsv-chorus-2', midi: 79, startBeat: 2.0, durationBeats: 1.5, velocity: 0.94 }, // bên
        { id: 'llsvc2-4', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 3.5, durationBeats: 1.5, velocity: 0.91 }, // đời,
        { id: 'llsvc2-5', sectionId: 'sec-llsv-chorus-2', midi: 73, startBeat: 5.0, durationBeats: 1.0, velocity: 0.89 }, // dù
        { id: 'llsvc2-6', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 6.0, durationBeats: 1.0, velocity: 0.90 }, // không
        { id: 'llsvc2-7', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 7.0, durationBeats: 1.0, velocity: 0.91 }, // chung
        { id: 'llsvc2-8', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 8.0, durationBeats: 1.0, velocity: 0.90 }, // lối
        { id: 'llsvc2-9', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 9.0, durationBeats: 0.5, velocity: 0.90 }, // nhưng
        { id: 'llsvc2-10', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 9.5, durationBeats: 0.5, velocity: 0.90 }, // lòng
        { id: 'llsvc2-11', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 10.0, durationBeats: 1.5, velocity: 0.92 }, // chưa
        { id: 'llsvc2-12', sectionId: 'sec-llsv-chorus-2', midi: 80, startBeat: 11.5, durationBeats: 0.5, velocity: 0.94 }, // cách
        { id: 'llsvc2-13', sectionId: 'sec-llsv-chorus-2', midi: 80, startBeat: 12.0, durationBeats: 1.0, velocity: 0.93 }, // xa.
        { id: 'llsvc2-14', sectionId: 'sec-llsv-chorus-2', midi: 79, startBeat: 13.0, durationBeats: 0.5, velocity: 0.91 },
        { id: 'llsvc2-15', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 13.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'llsvc2-16', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 14.0, durationBeats: 2.0, velocity: 0.88 },
        { id: 'llsvc2-17', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 16.0, durationBeats: 2.0, velocity: 0.86 },
        { id: 'llsvc2-18', sectionId: 'sec-llsv-chorus-2', midi: 68, startBeat: 19.0, durationBeats: 0.5, velocity: 0.87 }, // Từ
        { id: 'llsvc2-19', sectionId: 'sec-llsv-chorus-2', midi: 70, startBeat: 19.5, durationBeats: 0.5, velocity: 0.88 }, // ngày
        { id: 'llsvc2-20', sectionId: 'sec-llsv-chorus-2', midi: 72, startBeat: 20.0, durationBeats: 1.0, velocity: 0.90 }, // ấy
        { id: 'llsvc2-21', sectionId: 'sec-llsv-chorus-2', midi: 73, startBeat: 21.0, durationBeats: 0.5, velocity: 0.90 }, // thế
        { id: 'llsvc2-22', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 21.5, durationBeats: 1.0, velocity: 0.91 }, // giới
        { id: 'llsvc2-23', sectionId: 'sec-llsv-chorus-2', midi: 73, startBeat: 22.5, durationBeats: 0.5, velocity: 0.90 }, // anh
        { id: 'llsvc2-24', sectionId: 'sec-llsv-chorus-2', midi: 72, startBeat: 23.0, durationBeats: 1.0, velocity: 0.89 }, // dịu
        { id: 'llsvc2-25', sectionId: 'sec-llsv-chorus-2', midi: 73, startBeat: 24.0, durationBeats: 2.0, velocity: 0.90 }, // dàng
        { id: 'llsvc2-26', sectionId: 'sec-llsv-chorus-2', midi: 75, startBeat: 26.0, durationBeats: 2.0, velocity: 0.92 }, // đến
        { id: 'llsvc2-27', sectionId: 'sec-llsv-chorus-2', midi: 77, startBeat: 28.0, durationBeats: 4.0, velocity: 0.93 }, // lạ.

        // 6. Bridge (4 bars = 16 beats — Modulation Fm -> F#m)
        { id: 'llsvb-1', sectionId: 'sec-llsv-bridge', midi: 68, startBeat: 0.0, durationBeats: 1.0, velocity: 0.82 },
        { id: 'llsvb-2', sectionId: 'sec-llsv-bridge', midi: 70, startBeat: 1.0, durationBeats: 1.0, velocity: 0.83 },
        { id: 'llsvb-3', sectionId: 'sec-llsv-bridge', midi: 72, startBeat: 2.0, durationBeats: 2.0, velocity: 0.85 },
        { id: 'llsvb-4', sectionId: 'sec-llsv-bridge', midi: 72, startBeat: 4.0, durationBeats: 1.0, velocity: 0.85 },
        { id: 'llsvb-5', sectionId: 'sec-llsv-bridge', midi: 73, startBeat: 5.0, durationBeats: 1.0, velocity: 0.87 },
        { id: 'llsvb-6', sectionId: 'sec-llsv-bridge', midi: 75, startBeat: 6.0, durationBeats: 2.0, velocity: 0.89 },
        { id: 'llsvb-7', sectionId: 'sec-llsv-bridge', midi: 74, startBeat: 8.0, durationBeats: 1.0, velocity: 0.89 },
        { id: 'llsvb-8', sectionId: 'sec-llsv-bridge', midi: 76, startBeat: 9.0, durationBeats: 1.0, velocity: 0.91 },
        { id: 'llsvb-9', sectionId: 'sec-llsv-bridge', midi: 78, startBeat: 10.0, durationBeats: 2.0, velocity: 0.93 },
        { id: 'llsvb-10', sectionId: 'sec-llsv-bridge', midi: 73, startBeat: 12.0, durationBeats: 1.0, velocity: 0.89 },
        { id: 'llsvb-11', sectionId: 'sec-llsv-bridge', midi: 69, startBeat: 13.5, durationBeats: 0.5, velocity: 0.88 }, // Nên
        { id: 'llsvb-12', sectionId: 'sec-llsv-bridge', midi: 68, startBeat: 14.0, durationBeats: 1.0, velocity: 0.87 }, // anh
        { id: 'llsvb-13', sectionId: 'sec-llsv-bridge', midi: 66, startBeat: 15.0, durationBeats: 1.0, velocity: 0.85 }, // chọn

        // 7. Chorus Up 1 (8 bars = 32 beats, Tone F#m, exact +1 semitone modulation)
        { id: 'llsvu1-1', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 0.0, durationBeats: 1.5, velocity: 0.95 },
        { id: 'llsvu1-2', sectionId: 'sec-llsv-chorus-up-1', midi: 78, startBeat: 1.5, durationBeats: 1.0, velocity: 0.97 },
        { id: 'llsvu1-3', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 2.5, durationBeats: 1.0, velocity: 0.94 },
        { id: 'llsvu1-4', sectionId: 'sec-llsv-chorus-up-1', midi: 69, startBeat: 3.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'llsvu1-5', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 4.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu1-6', sectionId: 'sec-llsv-chorus-up-1', midi: 74, startBeat: 4.5, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu1-7', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 5.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu1-8', sectionId: 'sec-llsv-chorus-up-1', midi: 71, startBeat: 5.5, durationBeats: 1.0, velocity: 0.92 },
        { id: 'llsvu1-9', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 6.5, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu1-10', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 7.0, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu1-11', sectionId: 'sec-llsv-chorus-up-1', midi: 80, startBeat: 7.5, durationBeats: 0.5, velocity: 0.97 },
        { id: 'llsvu1-12', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 8.0, durationBeats: 1.0, velocity: 0.94 },
        { id: 'llsvu1-13', sectionId: 'sec-llsv-chorus-up-1', midi: 80, startBeat: 9.0, durationBeats: 0.5, velocity: 0.97 },
        { id: 'llsvu1-14', sectionId: 'sec-llsv-chorus-up-1', midi: 78, startBeat: 9.5, durationBeats: 0.5, velocity: 0.95 },
        { id: 'llsvu1-15', sectionId: 'sec-llsv-chorus-up-1', midi: 81, startBeat: 10.0, durationBeats: 1.5, velocity: 0.98 },
        { id: 'llsvu1-16', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 11.5, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu1-17', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 12.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'llsvu1-18', sectionId: 'sec-llsv-chorus-up-1', midi: 71, startBeat: 13.0, durationBeats: 1.5, velocity: 0.92 },
        { id: 'llsvu1-19', sectionId: 'sec-llsv-chorus-up-1', midi: 69, startBeat: 15.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'llsvu1-20', sectionId: 'sec-llsv-chorus-up-1', midi: 71, startBeat: 15.5, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu1-21', sectionId: 'sec-llsv-chorus-up-1', midi: 78, startBeat: 16.0, durationBeats: 1.0, velocity: 0.97 },
        { id: 'llsvu1-22', sectionId: 'sec-llsv-chorus-up-1', midi: 78, startBeat: 17.0, durationBeats: 0.5, velocity: 0.95 },
        { id: 'llsvu1-23', sectionId: 'sec-llsv-chorus-up-1', midi: 80, startBeat: 17.5, durationBeats: 0.5, velocity: 0.97 },
        { id: 'llsvu1-24', sectionId: 'sec-llsv-chorus-up-1', midi: 78, startBeat: 18.0, durationBeats: 1.0, velocity: 0.96 },
        { id: 'llsvu1-25', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 19.0, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu1-26', sectionId: 'sec-llsv-chorus-up-1', midi: 74, startBeat: 19.5, durationBeats: 2.0, velocity: 0.93 },
        { id: 'llsvu1-27', sectionId: 'sec-llsv-chorus-up-1', midi: 69, startBeat: 21.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'llsvu1-28', sectionId: 'sec-llsv-chorus-up-1', midi: 71, startBeat: 22.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu1-29', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 22.5, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu1-30', sectionId: 'sec-llsv-chorus-up-1', midi: 76, startBeat: 23.0, durationBeats: 1.0, velocity: 0.96 },
        { id: 'llsvu1-31', sectionId: 'sec-llsv-chorus-up-1', midi: 73, startBeat: 24.0, durationBeats: 3.5, velocity: 0.94 },
        { id: 'llsvu1-32', sectionId: 'sec-llsv-chorus-up-1', midi: 69, startBeat: 29.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'llsvu1-33', sectionId: 'sec-llsv-chorus-up-1', midi: 68, startBeat: 30.0, durationBeats: 1.0, velocity: 0.91 },
        { id: 'llsvu1-34', sectionId: 'sec-llsv-chorus-up-1', midi: 66, startBeat: 31.0, durationBeats: 1.0, velocity: 0.90 },

        // 8. Chorus Up 2 (8 bars = 32 beats, Tone F#m, exact +1 semitone modulation)
        { id: 'llsvu2-1', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 0.0, durationBeats: 1.5, velocity: 0.95 },
        { id: 'llsvu2-2', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 1.5, durationBeats: 0.5, velocity: 0.96 },
        { id: 'llsvu2-3', sectionId: 'sec-llsv-chorus-up-2', midi: 80, startBeat: 2.0, durationBeats: 1.5, velocity: 0.98 },
        { id: 'llsvu2-4', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 3.5, durationBeats: 1.5, velocity: 0.95 },
        { id: 'llsvu2-5', sectionId: 'sec-llsv-chorus-up-2', midi: 74, startBeat: 5.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'llsvu2-6', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 6.0, durationBeats: 1.0, velocity: 0.94 },
        { id: 'llsvu2-7', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 7.0, durationBeats: 1.0, velocity: 0.95 },
        { id: 'llsvu2-8', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 8.0, durationBeats: 1.0, velocity: 0.94 },
        { id: 'llsvu2-9', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 9.0, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu2-10', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 9.5, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu2-11', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 10.0, durationBeats: 1.5, velocity: 0.96 },
        { id: 'llsvu2-12', sectionId: 'sec-llsv-chorus-up-2', midi: 81, startBeat: 11.5, durationBeats: 0.5, velocity: 0.98 },
        { id: 'llsvu2-13', sectionId: 'sec-llsv-chorus-up-2', midi: 81, startBeat: 12.0, durationBeats: 1.0, velocity: 0.97 },
        { id: 'llsvu2-14', sectionId: 'sec-llsv-chorus-up-2', midi: 80, startBeat: 13.0, durationBeats: 0.5, velocity: 0.95 },
        { id: 'llsvu2-15', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 13.5, durationBeats: 0.5, velocity: 0.93 },
        { id: 'llsvu2-16', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 14.0, durationBeats: 2.0, velocity: 0.92 },
        { id: 'llsvu2-17', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 16.0, durationBeats: 2.0, velocity: 0.90 },
        { id: 'llsvu2-18', sectionId: 'sec-llsv-chorus-up-2', midi: 69, startBeat: 19.0, durationBeats: 0.5, velocity: 0.91 },
        { id: 'llsvu2-19', sectionId: 'sec-llsv-chorus-up-2', midi: 71, startBeat: 19.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'llsvu2-20', sectionId: 'sec-llsv-chorus-up-2', midi: 73, startBeat: 20.0, durationBeats: 1.0, velocity: 0.94 },
        { id: 'llsvu2-21', sectionId: 'sec-llsv-chorus-up-2', midi: 74, startBeat: 21.0, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu2-22', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 21.5, durationBeats: 1.0, velocity: 0.95 },
        { id: 'llsvu2-23', sectionId: 'sec-llsv-chorus-up-2', midi: 74, startBeat: 22.5, durationBeats: 0.5, velocity: 0.94 },
        { id: 'llsvu2-24', sectionId: 'sec-llsv-chorus-up-2', midi: 73, startBeat: 23.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'llsvu2-25', sectionId: 'sec-llsv-chorus-up-2', midi: 74, startBeat: 24.0, durationBeats: 2.0, velocity: 0.94 },
        { id: 'llsvu2-26', sectionId: 'sec-llsv-chorus-up-2', midi: 76, startBeat: 26.0, durationBeats: 2.0, velocity: 0.95 },
        { id: 'llsvu2-27', sectionId: 'sec-llsv-chorus-up-2', midi: 78, startBeat: 28.0, durationBeats: 4.0, velocity: 0.96 },

        // 9. Outro (4 bars = 16 beats, Tone F#m)
        { id: 'llsvo-1', sectionId: 'sec-llsv-outro', midi: 69, startBeat: 3.5, durationBeats: 0.5, velocity: 0.74 }, // Giờ
        { id: 'llsvo-2', sectionId: 'sec-llsv-outro', midi: 74, startBeat: 4.0, durationBeats: 0.75, velocity: 0.82 }, // chỉ
        { id: 'llsvo-3', sectionId: 'sec-llsv-outro', midi: 76, startBeat: 4.75, durationBeats: 0.75, velocity: 0.82 }, // ước
        { id: 'llsvo-4', sectionId: 'sec-llsv-outro', midi: 74, startBeat: 5.5, durationBeats: 0.5, velocity: 0.79 }, // mình
        { id: 'llsvo-5', sectionId: 'sec-llsv-outro', midi: 73, startBeat: 6.0, durationBeats: 0.5, velocity: 0.78 }, // gặp
        { id: 'llsvo-6', sectionId: 'sec-llsv-outro', midi: 71, startBeat: 6.5, durationBeats: 0.75, velocity: 0.75 }, // được
        { id: 'llsvo-7', sectionId: 'sec-llsv-outro', midi: 73, startBeat: 7.25, durationBeats: 0.75, velocity: 0.76 }, // nhau
        { id: 'llsvo-8', sectionId: 'sec-llsv-outro', midi: 76, startBeat: 8.0, durationBeats: 2.0, velocity: 0.79 }, // sớm
        { id: 'llsvo-9', sectionId: 'sec-llsv-outro', midi: 74, startBeat: 10.0, durationBeats: 2.0, velocity: 0.77 }, // hơn
        { id: 'llsvo-10', sectionId: 'sec-llsv-outro', midi: 78, startBeat: 12.0, durationBeats: 4.0, velocity: 0.82 }, // thôi.
      ],
    },
    {
      id: 'draft-ben-suong-ky-uc',
      title: 'Bến Sương Ký Ức (Ballad Cổ Điển · Tone Em)',
      keyRoot: 'E',
      scaleMode: 'minor',
      mood: 'pop-ballad',
      bpm: 74,
      backingInstrument: 'piano-ballad',
      backingPattern: 'auto-song',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'ballad',
      melodyInstrument: 'piano',
      melodyMuted: false,
      melodyPlaybackMode: 'all',
      mutedMelodySectionIds: [],
      scaleSnap: true,
      updatedAt: now + 45_000,
      sections: [
        {
          id: 'sec-bsku-intro',
          kind: 'Intro',
          label: 'Intro — Giai Điệu Bến Sương (Tone Em · 4/4)',
          bars: 8,
          text:
            '[Em](Dạo Piano: Giai điệu điệp khúc) [Am]... [C]... [D] [G7]\n' +
            '[Em](Trống & Bass mở nhịp) [Bm]... [C] [D] [Em] [B7]',
          chordSchedule: [
            { symbol: 'Em', startBeat: 0, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Am', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'D', startBeat: 12, durationBeats: 2, arpPattern: 'falling-arp' },
            { symbol: 'G7', startBeat: 14, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 16, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Bm', startBeat: 20, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'C', startBeat: 24, durationBeats: 2, arpPattern: 'rising-arp' },
            { symbol: 'D', startBeat: 26, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 28, durationBeats: 2, arpPattern: 'ballad-wave' },
            { symbol: 'B7', startBeat: 30, durationBeats: 2, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-bsku-verse-1',
          kind: 'Verse',
          label: 'Lời 1 — Bến Vắng Chiều Buông',
          bars: 8,
          text:
            '[Em]Bến vắng chiều buông. Hàng liễu [Em/B]rủ in bóng sông dài. Một thời\n' +
            '[Am]thương đã hóa sương...\n' +
            '[Am/E] [Dm]Dưới ánh đèn khuya. [D7]Người xưa giờ xa xăm tựa khói\n' +
            '[G]mây... [B7]',
          chordSchedule: [
            { symbol: 'Em', startBeat: 0, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Em/B', startBeat: 4, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 8, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Am/E', startBeat: 12, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Dm', startBeat: 16, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'D7', startBeat: 20, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'G', startBeat: 24, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'B7', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-bsku-verse-2',
          kind: 'Verse',
          label: 'Lời 2 — Gió Lạnh Mùa Sang',
          bars: 8,
          text:
            '[Em]Gió lạnh mùa sang. Còn giữ [Em/B]mãi hơi ấm đôi bàn tay ngày\n' +
            '[Am]nào đắm say... [Am/E] [G7] Từng\n' +
            '[C]phím đàn buồn như gọi tên. Rồi [Am]bước chân đi em [Bm]quên câu\n' +
            '[Em]thề... [Em/B] Giữa màn',
          chordSchedule: [
            { symbol: 'Em', startBeat: 0, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Em/B', startBeat: 4, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 8, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Am/E', startBeat: 12, durationBeats: 2, arpPattern: 'ballad-wave' },
            { symbol: 'G7', startBeat: 14, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'C', startBeat: 16, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Am', startBeat: 20, durationBeats: 2, arpPattern: 'falling-arp' },
            { symbol: 'Bm', startBeat: 22, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 24, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Em/B', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-bsku-chorus',
          kind: 'Chorus',
          label: 'ĐK — Giữa Màn Sương Em Ngỡ Rằng',
          bars: 8,
          text:
            '[Em]sương em ngỡ rằng tình ta tựa vầng [Am]trăng treo. Nào đâu\n' +
            '[C]hay dòng đời cuốn đi bao mùa [D]gió lạnh... [G7] Để lứa\n' +
            '[Em]đôi xa xôi ngậm ngùi nhìn nhau chẳng [Bm]thốt nên... Giờ bến\n' +
            '[C]xưa con đò [D]đã sang [Em]ngang.',
          chordSchedule: [
            { symbol: 'Em', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Am', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'D', startBeat: 12, durationBeats: 2, arpPattern: 'falling-arp' },
            { symbol: 'G7', startBeat: 14, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 16, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Bm', startBeat: 20, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'C', startBeat: 24, durationBeats: 2, arpPattern: 'rising-arp' },
            { symbol: 'D', startBeat: 26, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-bsku-outro',
          kind: 'Outro',
          label: 'Outro — Con Đò Đã Sang Ngang',
          bars: 4,
          text: '[Am]Giờ bến xưa con [Bm]đò đã sang [Em]ngang... [Em]',
          chordSchedule: [
            { symbol: 'Am', startBeat: 0, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Bm', startBeat: 4, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Em', startBeat: 8, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'Em', startBeat: 12, durationBeats: 4, arpPattern: 'falling-arp' },
          ],
        },
      ],
      melodyNotes: [
        // 1. Intro (8 bars = 32 beats — poetic Chorus-theme piano intro in Tone Em)
        { id: 'bskui-1', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 0.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskui-2', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 0.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskui-3', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 1.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskui-4', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 1.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskui-5', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 2.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'bskui-6', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 2.5, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskui-7', sectionId: 'sec-bsku-intro', midi: 69, startBeat: 3.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskui-8', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 3.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'bskui-9', sectionId: 'sec-bsku-intro', midi: 69, startBeat: 4.0, durationBeats: 1.5, velocity: 0.81 },
        { id: 'bskui-10', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 5.5, durationBeats: 1.5, velocity: 0.75 },
        { id: 'bskui-11', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 7.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskui-12', sectionId: 'sec-bsku-intro', midi: 69, startBeat: 7.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskui-13', sectionId: 'sec-bsku-intro', midi: 72, startBeat: 8.0, durationBeats: 0.5, velocity: 0.82 },
        { id: 'bskui-14', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 8.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskui-15', sectionId: 'sec-bsku-intro', midi: 72, startBeat: 9.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskui-16', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 9.5, durationBeats: 1.0, velocity: 0.79 },
        { id: 'bskui-17', sectionId: 'sec-bsku-intro', midi: 66, startBeat: 10.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskui-18', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 11.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskui-19', sectionId: 'sec-bsku-intro', midi: 69, startBeat: 11.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskui-20', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 12.0, durationBeats: 1.5, velocity: 0.78 },
        { id: 'bskui-21', sectionId: 'sec-bsku-intro', midi: 62, startBeat: 13.5, durationBeats: 1.5, velocity: 0.75 },
        { id: 'bskui-22', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 15.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskui-23', sectionId: 'sec-bsku-intro', midi: 72, startBeat: 15.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskui-24', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 16.0, durationBeats: 0.5, velocity: 0.83 },
        { id: 'bskui-25', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 16.5, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskui-26', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 17.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskui-27', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 17.5, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskui-28', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 18.0, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskui-29', sectionId: 'sec-bsku-intro', midi: 66, startBeat: 18.5, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskui-30', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 19.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'bskui-31', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 19.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'bskui-32', sectionId: 'sec-bsku-intro', midi: 69, startBeat: 20.0, durationBeats: 1.5, velocity: 0.83 },
        { id: 'bskui-33', sectionId: 'sec-bsku-intro', midi: 76, startBeat: 21.5, durationBeats: 0.5, velocity: 0.87 },
        { id: 'bskui-34', sectionId: 'sec-bsku-intro', midi: 74, startBeat: 22.0, durationBeats: 1.0, velocity: 0.83 },
        { id: 'bskui-35', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 23.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskui-36', sectionId: 'sec-bsku-intro', midi: 72, startBeat: 23.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'bskui-37', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 24.0, durationBeats: 0.75, velocity: 0.83 },
        { id: 'bskui-38', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 24.75, durationBeats: 0.75, velocity: 0.79 },
        { id: 'bskui-39', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 25.5, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskui-40', sectionId: 'sec-bsku-intro', midi: 67, startBeat: 26.0, durationBeats: 1.0, velocity: 0.81 },
        { id: 'bskui-41', sectionId: 'sec-bsku-intro', midi: 66, startBeat: 27.0, durationBeats: 1.0, velocity: 0.79 },
        { id: 'bskui-42', sectionId: 'sec-bsku-intro', midi: 64, startBeat: 28.0, durationBeats: 2.0, velocity: 0.81 },
        { id: 'bskui-43', sectionId: 'sec-bsku-intro', midi: 66, startBeat: 30.0, durationBeats: 1.0, velocity: 0.75 },
        { id: 'bskui-44', sectionId: 'sec-bsku-intro', midi: 71, startBeat: 31.0, durationBeats: 1.0, velocity: 0.77 },

        // 2. Verse 1 (8 bars = 32 beats, Tone Em — intimate singing range)
        { id: 'bskuv1-1', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 0.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'bskuv1-2', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 0.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-3', sectionId: 'sec-bsku-verse-1', midi: 62, startBeat: 1.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskuv1-4', sectionId: 'sec-bsku-verse-1', midi: 67, startBeat: 1.5, durationBeats: 2.0, velocity: 0.79 },
        { id: 'bskuv1-5', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 3.5, durationBeats: 0.25, velocity: 0.71 },
        { id: 'bskuv1-6', sectionId: 'sec-bsku-verse-1', midi: 60, startBeat: 3.75, durationBeats: 0.25, velocity: 0.72 },
        { id: 'bskuv1-7', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 4.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-8', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 4.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-9', sectionId: 'sec-bsku-verse-1', midi: 62, startBeat: 5.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskuv1-10', sectionId: 'sec-bsku-verse-1', midi: 67, startBeat: 5.5, durationBeats: 1.0, velocity: 0.78 },
        { id: 'bskuv1-11', sectionId: 'sec-bsku-verse-1', midi: 67, startBeat: 6.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskuv1-12', sectionId: 'sec-bsku-verse-1', midi: 69, startBeat: 7.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskuv1-13', sectionId: 'sec-bsku-verse-1', midi: 71, startBeat: 7.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskuv1-14', sectionId: 'sec-bsku-verse-1', midi: 72, startBeat: 8.0, durationBeats: 1.5, velocity: 0.81 },
        { id: 'bskuv1-15', sectionId: 'sec-bsku-verse-1', midi: 64, startBeat: 9.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-16', sectionId: 'sec-bsku-verse-1', midi: 62, startBeat: 10.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-17', sectionId: 'sec-bsku-verse-1', midi: 60, startBeat: 10.5, durationBeats: 5.0, velocity: 0.76 },
        { id: 'bskuv1-18', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 16.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-19', sectionId: 'sec-bsku-verse-1', midi: 59, startBeat: 16.5, durationBeats: 0.5, velocity: 0.73 },
        { id: 'bskuv1-20', sectionId: 'sec-bsku-verse-1', midi: 62, startBeat: 17.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskuv1-21', sectionId: 'sec-bsku-verse-1', midi: 65, startBeat: 17.5, durationBeats: 2.5, velocity: 0.78 },
        { id: 'bskuv1-22', sectionId: 'sec-bsku-verse-1', midi: 66, startBeat: 20.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskuv1-23', sectionId: 'sec-bsku-verse-1', midi: 66, startBeat: 20.5, durationBeats: 0.5, velocity: 0.75 },
        { id: 'bskuv1-24', sectionId: 'sec-bsku-verse-1', midi: 67, startBeat: 21.0, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskuv1-25', sectionId: 'sec-bsku-verse-1', midi: 69, startBeat: 21.5, durationBeats: 1.0, velocity: 0.80 },
        { id: 'bskuv1-26', sectionId: 'sec-bsku-verse-1', midi: 67, startBeat: 22.5, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskuv1-27', sectionId: 'sec-bsku-verse-1', midi: 69, startBeat: 23.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'bskuv1-28', sectionId: 'sec-bsku-verse-1', midi: 72, startBeat: 23.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskuv1-29', sectionId: 'sec-bsku-verse-1', midi: 71, startBeat: 24.0, durationBeats: 6.0, velocity: 0.79 },

        // 3. Verse 2 (8 bars = 32 beats, Tone Em)
        { id: 'bskuv2-1', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 0.0, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskuv2-2', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 0.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskuv2-3', sectionId: 'sec-bsku-verse-2', midi: 62, startBeat: 1.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskuv2-4', sectionId: 'sec-bsku-verse-2', midi: 67, startBeat: 1.5, durationBeats: 2.0, velocity: 0.83 },
        { id: 'bskuv2-5', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 3.5, durationBeats: 0.25, velocity: 0.74 },
        { id: 'bskuv2-6', sectionId: 'sec-bsku-verse-2', midi: 60, startBeat: 3.75, durationBeats: 0.25, velocity: 0.75 },
        { id: 'bskuv2-7', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 4.0, durationBeats: 0.5, velocity: 0.76 },
        { id: 'bskuv2-8', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 4.5, durationBeats: 1.0, velocity: 0.78 },
        { id: 'bskuv2-9', sectionId: 'sec-bsku-verse-2', midi: 67, startBeat: 5.5, durationBeats: 1.0, velocity: 0.82 },
        { id: 'bskuv2-10', sectionId: 'sec-bsku-verse-2', midi: 67, startBeat: 6.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskuv2-11', sectionId: 'sec-bsku-verse-2', midi: 69, startBeat: 7.0, durationBeats: 0.5, velocity: 0.82 },
        { id: 'bskuv2-12', sectionId: 'sec-bsku-verse-2', midi: 71, startBeat: 7.5, durationBeats: 0.5, velocity: 0.84 },
        { id: 'bskuv2-13', sectionId: 'sec-bsku-verse-2', midi: 69, startBeat: 8.0, durationBeats: 1.5, velocity: 0.84 },
        { id: 'bskuv2-14', sectionId: 'sec-bsku-verse-2', midi: 69, startBeat: 9.5, durationBeats: 4.5, velocity: 0.82 },
        { id: 'bskuv2-15', sectionId: 'sec-bsku-verse-2', midi: 71, startBeat: 15.5, durationBeats: 0.5, velocity: 0.82 },
        { id: 'bskuv2-16', sectionId: 'sec-bsku-verse-2', midi: 71, startBeat: 16.0, durationBeats: 0.5, velocity: 0.84 },
        { id: 'bskuv2-17', sectionId: 'sec-bsku-verse-2', midi: 67, startBeat: 16.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'bskuv2-18', sectionId: 'sec-bsku-verse-2', midi: 67, startBeat: 17.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskuv2-19', sectionId: 'sec-bsku-verse-2', midi: 64, startBeat: 17.5, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskuv2-20', sectionId: 'sec-bsku-verse-2', midi: 64, startBeat: 18.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskuv2-21', sectionId: 'sec-bsku-verse-2', midi: 60, startBeat: 18.5, durationBeats: 1.0, velocity: 0.78 },
        { id: 'bskuv2-22', sectionId: 'sec-bsku-verse-2', midi: 69, startBeat: 19.5, durationBeats: 0.5, velocity: 0.82 },
        { id: 'bskuv2-23', sectionId: 'sec-bsku-verse-2', midi: 69, startBeat: 20.0, durationBeats: 0.5, velocity: 0.82 },
        { id: 'bskuv2-24', sectionId: 'sec-bsku-verse-2', midi: 66, startBeat: 20.5, durationBeats: 0.5, velocity: 0.80 },
        { id: 'bskuv2-25', sectionId: 'sec-bsku-verse-2', midi: 66, startBeat: 21.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'bskuv2-26', sectionId: 'sec-bsku-verse-2', midi: 62, startBeat: 21.5, durationBeats: 0.5, velocity: 0.77 },
        { id: 'bskuv2-27', sectionId: 'sec-bsku-verse-2', midi: 62, startBeat: 22.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'bskuv2-28', sectionId: 'sec-bsku-verse-2', midi: 59, startBeat: 23.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'bskuv2-29', sectionId: 'sec-bsku-verse-2', midi: 64, startBeat: 24.0, durationBeats: 7.0, velocity: 0.82 },
        { id: 'bskuv2-30', sectionId: 'sec-bsku-verse-2', midi: 71, startBeat: 31.5, durationBeats: 0.25, velocity: 0.82 },
        { id: 'bskuv2-31', sectionId: 'sec-bsku-verse-2', midi: 71, startBeat: 31.75, durationBeats: 0.25, velocity: 0.84 },

        // 4. Chorus (8 bars = 32 beats — sweeping expressive Em ballad climax)
        { id: 'bskuc-1', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 0.0, durationBeats: 0.5, velocity: 0.91 },
        { id: 'bskuc-2', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 0.5, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-3', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 1.0, durationBeats: 0.5, velocity: 0.87 },
        { id: 'bskuc-4', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 1.5, durationBeats: 0.5, velocity: 0.86 },
        { id: 'bskuc-5', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 2.0, durationBeats: 0.5, velocity: 0.86 },
        { id: 'bskuc-6', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 2.5, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-7', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 3.0, durationBeats: 0.5, velocity: 0.90 },
        { id: 'bskuc-8', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 3.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'bskuc-9', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 4.0, durationBeats: 1.5, velocity: 0.92 },
        { id: 'bskuc-10', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 5.5, durationBeats: 2.0, velocity: 0.87 },
        { id: 'bskuc-11', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 7.5, durationBeats: 0.25, velocity: 0.85 },
        { id: 'bskuc-12', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 7.75, durationBeats: 0.25, velocity: 0.86 },
        { id: 'bskuc-13', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 8.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'bskuc-14', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 8.5, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-15', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 9.0, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-16', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 9.5, durationBeats: 1.0, velocity: 0.91 },
        { id: 'bskuc-17', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 10.5, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-18', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 11.0, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-19', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 11.5, durationBeats: 0.5, velocity: 0.90 },
        { id: 'bskuc-20', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 12.0, durationBeats: 1.5, velocity: 0.88 },
        { id: 'bskuc-21', sectionId: 'sec-bsku-chorus', midi: 62, startBeat: 13.5, durationBeats: 2.0, velocity: 0.87 },
        { id: 'bskuc-22', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 15.5, durationBeats: 0.25, velocity: 0.88 },
        { id: 'bskuc-23', sectionId: 'sec-bsku-chorus', midi: 72, startBeat: 15.75, durationBeats: 0.25, velocity: 0.90 },
        { id: 'bskuc-24', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 16.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'bskuc-25', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 16.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'bskuc-26', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 17.0, durationBeats: 0.5, velocity: 0.88 },
        { id: 'bskuc-27', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 17.5, durationBeats: 0.5, velocity: 0.87 },
        { id: 'bskuc-28', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 18.0, durationBeats: 0.5, velocity: 0.87 },
        { id: 'bskuc-29', sectionId: 'sec-bsku-chorus', midi: 66, startBeat: 18.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'bskuc-30', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 19.0, durationBeats: 0.5, velocity: 0.91 },
        { id: 'bskuc-31', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 19.5, durationBeats: 0.5, velocity: 0.93 },
        { id: 'bskuc-32', sectionId: 'sec-bsku-chorus', midi: 69, startBeat: 20.0, durationBeats: 1.5, velocity: 0.92 },
        { id: 'bskuc-33', sectionId: 'sec-bsku-chorus', midi: 76, startBeat: 21.5, durationBeats: 0.5, velocity: 0.96 },
        { id: 'bskuc-34', sectionId: 'sec-bsku-chorus', midi: 74, startBeat: 22.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'bskuc-35', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 23.5, durationBeats: 0.25, velocity: 0.88 },
        { id: 'bskuc-36', sectionId: 'sec-bsku-chorus', midi: 72, startBeat: 23.75, durationBeats: 0.25, velocity: 0.90 },
        { id: 'bskuc-37', sectionId: 'sec-bsku-chorus', midi: 71, startBeat: 24.0, durationBeats: 0.75, velocity: 0.92 },
        { id: 'bskuc-38', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 24.75, durationBeats: 0.75, velocity: 0.89 },
        { id: 'bskuc-39', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 25.5, durationBeats: 0.5, velocity: 0.87 },
        { id: 'bskuc-40', sectionId: 'sec-bsku-chorus', midi: 67, startBeat: 26.0, durationBeats: 1.0, velocity: 0.90 },
        { id: 'bskuc-41', sectionId: 'sec-bsku-chorus', midi: 66, startBeat: 27.0, durationBeats: 1.0, velocity: 0.90 },
        { id: 'bskuc-42', sectionId: 'sec-bsku-chorus', midi: 64, startBeat: 28.0, durationBeats: 4.0, velocity: 0.91 },

        // 5. Outro (4 bars = 16 beats — gentle piano echo resolving to E5)
        { id: 'bskuo-1', sectionId: 'sec-bsku-outro', midi: 71, startBeat: 0.0, durationBeats: 0.75, velocity: 0.81 },
        { id: 'bskuo-2', sectionId: 'sec-bsku-outro', midi: 72, startBeat: 0.75, durationBeats: 0.75, velocity: 0.82 },
        { id: 'bskuo-3', sectionId: 'sec-bsku-outro', midi: 69, startBeat: 1.5, durationBeats: 1.5, velocity: 0.79 },
        { id: 'bskuo-4', sectionId: 'sec-bsku-outro', midi: 67, startBeat: 3.0, durationBeats: 1.0, velocity: 0.77 },
        { id: 'bskuo-5', sectionId: 'sec-bsku-outro', midi: 71, startBeat: 4.0, durationBeats: 1.0, velocity: 0.79 },
        { id: 'bskuo-6', sectionId: 'sec-bsku-outro', midi: 69, startBeat: 5.0, durationBeats: 1.0, velocity: 0.77 },
        { id: 'bskuo-7', sectionId: 'sec-bsku-outro', midi: 67, startBeat: 6.0, durationBeats: 1.0, velocity: 0.75 },
        { id: 'bskuo-8', sectionId: 'sec-bsku-outro', midi: 66, startBeat: 7.0, durationBeats: 1.0, velocity: 0.74 },
        { id: 'bskuo-9', sectionId: 'sec-bsku-outro', midi: 64, startBeat: 8.0, durationBeats: 2.0, velocity: 0.78 },
        { id: 'bskuo-10', sectionId: 'sec-bsku-outro', midi: 71, startBeat: 10.0, durationBeats: 2.0, velocity: 0.76 },
        { id: 'bskuo-11', sectionId: 'sec-bsku-outro', midi: 76, startBeat: 12.0, durationBeats: 4.0, velocity: 0.76 },
      ],
    },
    {
      id: 'draft-dem-pho-mua-piano',
      title: 'Đêm Phố Mưa (Grand Piano Ballad)',
      keyRoot: 'C',
      scaleMode: 'major',
      mood: 'pop-ballad',
      bpm: 74,
      backingInstrument: 'piano-ballad',
      backingPattern: 'ballad-arpeggio',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'none',
      melodyInstrument: 'piano',
      scaleSnap: true,
      updatedAt: now,
      sections: [
        {
          id: 'sec-piano-intro',
          kind: 'Intro',
          label: 'Intro — Piano Rải Nhẹ',
          bars: 4,
          text: '[Am9]Tiếng dương cầm vang [Fmaj7]lên giữa khuya\n[Cadd9]Ánh đèn đường hắt [G/B]bóng mưa qua thềm',
        },
        {
          id: 'sec-piano-verse',
          kind: 'Verse',
          label: 'Verse 1 — Lời Tự Sự',
          bars: 4,
          text:
            '[Am7]Phố vắng tênh bước [Em7]chân khẽ trôi\n' +
            '[Fmaj7]Kỷ niệm xưa bỗng [Cadd9]quay về thôi\n' +
            '[Dm7]Giữ lại chút ấm [G/B]áp bờ môi\n' +
            '[Fmaj7]Nghe bản nhạc cũ [Gsus4]vẫn ngân [G]hoài',
        },
        {
          id: 'sec-piano-chorus',
          kind: 'Chorus',
          label: 'Chorus — Cao Trào Piano Grand',
          bars: 4,
          text:
            '[Fmaj7]Nếu một mai cơn [G13]gió ngừng bay\n' +
            '[Em7]Ta gặp nhau dưới [Am9]hiên chiều nay\n' +
            '[Dm9]Để hợp âm còn [Fm6]vang vòng tay\n' +
            '[Cmaj7]Viết tiếp khúc hát [G7]chưa từng phai',
        },
      ],
      melodyNotes: [
        // Intro
        { id: 'gpi1', sectionId: 'sec-piano-intro', midi: 72, startBeat: 0, durationBeats: 1.5, velocity: 0.72 },
        { id: 'gpi2', sectionId: 'sec-piano-intro', midi: 76, startBeat: 1.5, durationBeats: 0.5, velocity: 0.68 },
        { id: 'gpi3', sectionId: 'sec-piano-intro', midi: 74, startBeat: 2, durationBeats: 2, velocity: 0.76 },
        { id: 'gpi4', sectionId: 'sec-piano-intro', midi: 72, startBeat: 4, durationBeats: 1.5, velocity: 0.74 },
        { id: 'gpi5', sectionId: 'sec-piano-intro', midi: 69, startBeat: 5.5, durationBeats: 2.5, velocity: 0.7 },
        { id: 'gpi6', sectionId: 'sec-piano-intro', midi: 72, startBeat: 8, durationBeats: 1.5, velocity: 0.76 },
        { id: 'gpi7', sectionId: 'sec-piano-intro', midi: 74, startBeat: 9.5, durationBeats: 0.5, velocity: 0.72 },
        { id: 'gpi8', sectionId: 'sec-piano-intro', midi: 76, startBeat: 10, durationBeats: 2, velocity: 0.78 },
        { id: 'gpi9', sectionId: 'sec-piano-intro', midi: 74, startBeat: 12, durationBeats: 3, velocity: 0.72 },
        // Verse
        { id: 'gpv1', sectionId: 'sec-piano-verse', midi: 69, startBeat: 0, durationBeats: 1, velocity: 0.78 },
        { id: 'gpv2', sectionId: 'sec-piano-verse', midi: 72, startBeat: 1, durationBeats: 1, velocity: 0.8 },
        { id: 'gpv3', sectionId: 'sec-piano-verse', midi: 71, startBeat: 2, durationBeats: 2, velocity: 0.76 },
        { id: 'gpv4', sectionId: 'sec-piano-verse', midi: 69, startBeat: 4, durationBeats: 1.5, velocity: 0.78 },
        { id: 'gpv5', sectionId: 'sec-piano-verse', midi: 72, startBeat: 5.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'gpv6', sectionId: 'sec-piano-verse', midi: 74, startBeat: 6, durationBeats: 2, velocity: 0.82 },
        { id: 'gpv7', sectionId: 'sec-piano-verse', midi: 69, startBeat: 8, durationBeats: 1, velocity: 0.78 },
        { id: 'gpv8', sectionId: 'sec-piano-verse', midi: 71, startBeat: 9, durationBeats: 1, velocity: 0.8 },
        { id: 'gpv9', sectionId: 'sec-piano-verse', midi: 72, startBeat: 10, durationBeats: 2, velocity: 0.82 },
        { id: 'gpv10', sectionId: 'sec-piano-verse', midi: 74, startBeat: 12, durationBeats: 3.5, velocity: 0.84 },
        // Chorus
        { id: 'gp1', sectionId: 'sec-piano-chorus', midi: 69, startBeat: 0, durationBeats: 1, velocity: 0.84 },
        { id: 'gp2', sectionId: 'sec-piano-chorus', midi: 72, startBeat: 1, durationBeats: 1, velocity: 0.88 },
        { id: 'gp3', sectionId: 'sec-piano-chorus', midi: 74, startBeat: 2, durationBeats: 1.5, velocity: 0.92 },
        { id: 'gp4', sectionId: 'sec-piano-chorus', midi: 76, startBeat: 3.5, durationBeats: 0.5, velocity: 0.8 },
        { id: 'gp5', sectionId: 'sec-piano-chorus', midi: 79, startBeat: 4, durationBeats: 2, velocity: 0.94 },
        { id: 'gp6', sectionId: 'sec-piano-chorus', midi: 76, startBeat: 6, durationBeats: 1, velocity: 0.85 },
        { id: 'gp7', sectionId: 'sec-piano-chorus', midi: 74, startBeat: 7, durationBeats: 1, velocity: 0.82 },
        { id: 'gp8', sectionId: 'sec-piano-chorus', midi: 72, startBeat: 8, durationBeats: 1.5, velocity: 0.88 },
        { id: 'gp9', sectionId: 'sec-piano-chorus', midi: 74, startBeat: 9.5, durationBeats: 0.5, velocity: 0.8 },
        { id: 'gp10', sectionId: 'sec-piano-chorus', midi: 76, startBeat: 10, durationBeats: 2, velocity: 0.9 },
        { id: 'gp11', sectionId: 'sec-piano-chorus', midi: 72, startBeat: 12, durationBeats: 3.5, velocity: 0.86 },
      ],
    },
    {
      id: 'draft-mua-hoa-chua-kip-noi',
      title: 'Mùa Hoa Chưa Kịp Nói (Piano Ballad 2/4 · Tone C)',
      keyRoot: 'C',
      scaleMode: 'major',
      timeSignature: '2/4',
      mood: 'pop-ballad',
      bpm: 72,
      backingInstrument: 'piano-ballad',
      backingPattern: 'auto-song',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'none',
      melodyInstrument: 'piano',
      scaleSnap: true,
      updatedAt: now + 20_000,
      sections: [
        {
          id: 'sec-mhckn-verse-1a',
          kind: 'Verse',
          label: '1A. Gió Xuân Mang Em (Ô 1–8)',
          bars: 8,
          text:
            '[F] Gió xuân mang [G7/F]em qua thềm [Em]chưa vội [Am]tan\n' +
            '[Dm7] Vài vệt [G]nắng khẽ rơi nhẹ nhàng trên tà [Am]áo nghiêng',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.0, durationBeats: 2.0, arpPattern: 'arp-ballad-1' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'arp-ballad-1' },
            { symbol: 'G', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Am', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'rising-arp' },
          ],
        },
        {
          id: 'sec-mhckn-verse-1b',
          kind: 'Verse',
          label: '1B. Em Khẽ Mỉm Cười (Ô 9–16)',
          bars: 8,
          text:
            '[F] Em khẽ mỉm [G7/F]cười như vẫn [Em]rất gần [Am]đây\n' +
            '[Dm7]Cùng tôi băng qua bao [Em]lối cỏ [Asus4]xanh [A]',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.0, durationBeats: 2.0, arpPattern: 'arp-ballad-1' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 4.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Em', startBeat: 12.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Asus4', startBeat: 14.0, durationBeats: 1.0, arpPattern: 'falling-arp' },
            { symbol: 'A', startBeat: 15.0, durationBeats: 1.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-verse-2a',
          kind: 'Verse',
          label: '2A. Câu Hát Gió Chiều (Ô 17–24)',
          bars: 8,
          text:
            '[Fmaj7]Câu hát hòa cùng gió chiều bình yên [Em]để lòng gần lại [Am]mãi\n' +
            'Muốn gửi [Dm7]lời thì thầm những điều [G]dịu êm đã [Cmaj7]cất sâu trong lòng [C7/G] Bao',
          chordSchedule: [
            { symbol: 'Fmaj7', startBeat: 0.0, durationBeats: 4.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'lofi-broken' },
            { symbol: 'G', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Cmaj7', startBeat: 12.0, durationBeats: 2.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'C7/G', startBeat: 14.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
          ],
        },
        {
          id: 'sec-mhckn-verse-2b',
          kind: 'Verse',
          label: '2B. Mùa Hoa Rạng Cười (Ô 25–32)',
          bars: 8,
          text:
            '[Fmaj7]đoạn đường dài ngỡ đời mệt nhoài [Em]những ngày buồn đi [Am]qua\n' +
            'Mùa [Dm7]hoa có em [Em]kề bên nhìn tôi [Asus4]rạng [A]cười',
          chordSchedule: [
            { symbol: 'Fmaj7', startBeat: 0.0, durationBeats: 4.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Em', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Asus4', startBeat: 12.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'A', startBeat: 14.0, durationBeats: 2.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-chorus-1a',
          kind: 'Chorus',
          label: 'ĐK 1A — Bao Cánh Hoa Rơi (Ô 33–40)',
          bars: 8,
          text:
            'Bao cánh hoa [F]rơi theo làn [G7/F]gió, em có [Em7]đi xa, em có [Am]quên nơi này\n' +
            'Mùa xuân đôi khi [Dm7]thật mong [G]manh để tôi viết [C]ra những câu chưa lời',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.6, durationBeats: 1.4, arpPattern: 'rich-block' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'arp-ballad-3' },
            { symbol: 'Em7', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Dm7', startBeat: 9.0, durationBeats: 1.0, arpPattern: 'ballad-wave' },
            { symbol: 'G', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-chorus-1b',
          kind: 'Chorus',
          label: 'ĐK 1B — Mây Trắng Mùa Hoa (Fine Ô 41–48)',
          bars: 8,
          text:
            'Giá như tôi một [F]lần giữ [Fm]tay, người thương [Em]năm xưa, nay hóa theo [D#dim7]mây trắng\n' +
            'Để [Dm7]lại mùa [Em]hoa ở [A]đó',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.9, durationBeats: 1.3, arpPattern: 'rich-block' },
            { symbol: 'Fm', startBeat: 2.2, durationBeats: 1.8, arpPattern: 'falling-arp' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'arp-ballad-3' },
            { symbol: 'D#dim7', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Em', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'A', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-interlude',
          kind: 'Interlude',
          label: 'Gian Tấu — Piano Solo (Ô 49–57)',
          bars: 8,
          text:
            '[F](Piano solo chủ đề) [Fm](Chuyển thứ da diết) [C/E](Đỉnh cao giai điệu) [Ddim7](Dẫn lên) [Dm7](Chạy ngón) [G](Về cầu nối)',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.0, durationBeats: 3.0, arpPattern: 'rising-arp' },
            { symbol: 'Fm', startBeat: 3.0, durationBeats: 3.0, arpPattern: 'falling-arp' },
            { symbol: 'C/E', startBeat: 6.0, durationBeats: 4.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'Ddim7', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Dm7', startBeat: 12.0, durationBeats: 2.0, arpPattern: 'arp-ballad-drive' },
            { symbol: 'G', startBeat: 14.0, durationBeats: 2.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-bridge-a',
          kind: 'Bridge',
          label: 'Bridge 1 — Và Tôi Sẽ Sống (Ô 58–64)',
          bars: 8,
          text:
            '[F] Và tôi sẽ [G7/F]sống cho những [Em]điều em hằng [Am]mong\n' +
            '[Dm7] Và tôi sẽ [G]bước tiếp trên con đường mình [Am]đã tin',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'arp-ballad-2' },
            { symbol: 'G', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'arp-ballad-drive' },
            { symbol: 'Am', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'falling-arp' },
          ],
        },
        {
          id: 'sec-mhckn-bridge-b',
          kind: 'Bridge',
          label: 'Bridge 2 — Mùa Hoa Năm Cũ (D.S. Ô 65–72)',
          bars: 8,
          text:
            '[F] Và mai đây [G7/F]nếu giữa mây [Em]trời ta gặp [Am]nhau\n' +
            '[Dm7] Khẽ gọi tên mùa [Em]hoa năm cũ [Asus4]thôi [A] (Bao kỷ niệm)',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.0, durationBeats: 2.0, arpPattern: 'rich-block' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Em', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Asus4', startBeat: 12.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'A', startBeat: 14.0, durationBeats: 2.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-chorus-2a',
          kind: 'Chorus',
          label: 'ĐK 2A — Bao Kỷ Niệm Phai (D.S. al Fine)',
          bars: 8,
          text:
            'Bao kỷ niệm [F]phai theo làn [G7/F]gió, em đã [Em7]đi xa, em đã [Am]quên nơi này\n' +
            'Mùa xuân đôi khi [Dm7]thật mong [G]manh để tôi viết [C]ra những câu chưa lời',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.6, durationBeats: 1.4, arpPattern: 'rich-block' },
            { symbol: 'G7/F', startBeat: 2.0, durationBeats: 2.0, arpPattern: 'arp-ballad-3' },
            { symbol: 'Em7', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'falling-arp' },
            { symbol: 'Am', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'Dm7', startBeat: 9.0, durationBeats: 1.0, arpPattern: 'ballad-wave' },
            { symbol: 'G', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-mhckn-chorus-2b',
          kind: 'Chorus',
          label: 'ĐK 2B — Mùa Hoa Mình Tôi (Fine)',
          bars: 8,
          text:
            'Giá như tôi một [F]lần giữ [Fm]tay, người thương [Em]năm xưa, nay hóa theo [D#dim7]mây trắng\n' +
            'Để [Dm7]lại mùa [Em]hoa mình [A]tôi',
          chordSchedule: [
            { symbol: 'F', startBeat: 0.9, durationBeats: 1.3, arpPattern: 'rich-block' },
            { symbol: 'Fm', startBeat: 2.2, durationBeats: 1.8, arpPattern: 'falling-arp' },
            { symbol: 'Em', startBeat: 4.0, durationBeats: 2.0, arpPattern: 'arp-ballad-3' },
            { symbol: 'D#dim7', startBeat: 6.0, durationBeats: 2.0, arpPattern: 'pinch-plucked' },
            { symbol: 'Dm7', startBeat: 8.0, durationBeats: 2.0, arpPattern: 'ballad-wave' },
            { symbol: 'Em', startBeat: 10.0, durationBeats: 2.0, arpPattern: 'rising-arp' },
            { symbol: 'A', startBeat: 12.0, durationBeats: 4.0, arpPattern: 'falling-arp' },
          ],
        },
      ],
      melodyNotes: [
        // 1A. Verse 1A (2/4, 8 bars = 16 beats)
        { id: 'mhcknv1a-1', sectionId: 'sec-mhckn-verse-1a', midi: 65, startBeat: 1.0, durationBeats: 0.33, velocity: 0.74 },
        { id: 'mhcknv1a-2', sectionId: 'sec-mhckn-verse-1a', midi: 67, startBeat: 1.33, durationBeats: 0.33, velocity: 0.75 },
        { id: 'mhcknv1a-3', sectionId: 'sec-mhckn-verse-1a', midi: 69, startBeat: 1.66, durationBeats: 0.34, velocity: 0.79 },
        { id: 'mhcknv1a-4', sectionId: 'sec-mhckn-verse-1a', midi: 67, startBeat: 2.0, durationBeats: 0.75, velocity: 0.77 },
        { id: 'mhcknv1a-5', sectionId: 'sec-mhckn-verse-1a', midi: 65, startBeat: 2.75, durationBeats: 0.5, velocity: 0.74 },
        { id: 'mhcknv1a-6', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 3.25, durationBeats: 0.75, velocity: 0.73 },
        { id: 'mhcknv1a-7', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 4.0, durationBeats: 0.75, velocity: 0.76 },
        { id: 'mhcknv1a-8', sectionId: 'sec-mhckn-verse-1a', midi: 62, startBeat: 4.75, durationBeats: 1.25, velocity: 0.73 },
        { id: 'mhcknv1a-9', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 6.0, durationBeats: 2.0, velocity: 0.76 },
        { id: 'mhcknv1a-10', sectionId: 'sec-mhckn-verse-1a', midi: 62, startBeat: 9.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'mhcknv1a-11', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 9.5, durationBeats: 0.5, velocity: 0.76 },
        { id: 'mhcknv1a-12', sectionId: 'sec-mhckn-verse-1a', midi: 65, startBeat: 10.0, durationBeats: 0.75, velocity: 0.78 },
        { id: 'mhcknv1a-13', sectionId: 'sec-mhckn-verse-1a', midi: 67, startBeat: 10.75, durationBeats: 0.5, velocity: 0.77 },
        { id: 'mhcknv1a-14', sectionId: 'sec-mhckn-verse-1a', midi: 65, startBeat: 11.25, durationBeats: 0.4, velocity: 0.75 },
        { id: 'mhcknv1a-15', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 11.65, durationBeats: 0.35, velocity: 0.73 },
        { id: 'mhcknv1a-16', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 12.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'mhcknv1a-17', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 12.5, durationBeats: 0.5, velocity: 0.75 },
        { id: 'mhcknv1a-18', sectionId: 'sec-mhckn-verse-1a', midi: 62, startBeat: 13.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'mhcknv1a-19', sectionId: 'sec-mhckn-verse-1a', midi: 60, startBeat: 13.5, durationBeats: 0.5, velocity: 0.71 },
        { id: 'mhcknv1a-20', sectionId: 'sec-mhckn-verse-1a', midi: 62, startBeat: 14.0, durationBeats: 0.5, velocity: 0.73 },
        { id: 'mhcknv1a-21', sectionId: 'sec-mhckn-verse-1a', midi: 64, startBeat: 14.5, durationBeats: 1.5, velocity: 0.76 },

        // 1B. Verse 1B (2/4, 8 bars = 16 beats)
        { id: 'mhcknv1b-1', sectionId: 'sec-mhckn-verse-1b', midi: 65, startBeat: 1.0, durationBeats: 0.33, velocity: 0.74 },
        { id: 'mhcknv1b-2', sectionId: 'sec-mhckn-verse-1b', midi: 67, startBeat: 1.33, durationBeats: 0.33, velocity: 0.76 },
        { id: 'mhcknv1b-3', sectionId: 'sec-mhckn-verse-1b', midi: 69, startBeat: 1.66, durationBeats: 0.34, velocity: 0.78 },
        { id: 'mhcknv1b-4', sectionId: 'sec-mhckn-verse-1b', midi: 67, startBeat: 2.0, durationBeats: 0.75, velocity: 0.78 },
        { id: 'mhcknv1b-5', sectionId: 'sec-mhckn-verse-1b', midi: 65, startBeat: 2.75, durationBeats: 0.5, velocity: 0.74 },
        { id: 'mhcknv1b-6', sectionId: 'sec-mhckn-verse-1b', midi: 64, startBeat: 3.25, durationBeats: 0.75, velocity: 0.72 },
        { id: 'mhcknv1b-7', sectionId: 'sec-mhckn-verse-1b', midi: 67, startBeat: 4.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'mhcknv1b-8', sectionId: 'sec-mhckn-verse-1b', midi: 64, startBeat: 5.0, durationBeats: 1.0, velocity: 0.73 },
        { id: 'mhcknv1b-9', sectionId: 'sec-mhckn-verse-1b', midi: 64, startBeat: 6.0, durationBeats: 1.5, velocity: 0.75 },
        { id: 'mhcknv1b-10', sectionId: 'sec-mhckn-verse-1b', midi: 62, startBeat: 8.0, durationBeats: 0.5, velocity: 0.72 },
        { id: 'mhcknv1b-11', sectionId: 'sec-mhckn-verse-1b', midi: 64, startBeat: 8.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'mhcknv1b-12', sectionId: 'sec-mhckn-verse-1b', midi: 65, startBeat: 9.0, durationBeats: 0.5, velocity: 0.76 },
        { id: 'mhcknv1b-13', sectionId: 'sec-mhckn-verse-1b', midi: 62, startBeat: 9.5, durationBeats: 0.5, velocity: 0.72 },
        { id: 'mhcknv1b-14', sectionId: 'sec-mhckn-verse-1b', midi: 65, startBeat: 10.0, durationBeats: 1.5, velocity: 0.76 },
        { id: 'mhcknv1b-15', sectionId: 'sec-mhckn-verse-1b', midi: 67, startBeat: 12.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'mhcknv1b-16', sectionId: 'sec-mhckn-verse-1b', midi: 69, startBeat: 13.0, durationBeats: 1.0, velocity: 0.80 },
        { id: 'mhcknv1b-17', sectionId: 'sec-mhckn-verse-1b', midi: 69, startBeat: 14.0, durationBeats: 1.0, velocity: 0.80 },
        { id: 'mhcknv1b-18', sectionId: 'sec-mhckn-verse-1b', midi: 71, startBeat: 15.0, durationBeats: 1.0, velocity: 0.79 },

        // 2A. Verse 2A (2/4, 8 bars = 16 beats)
        { id: 'mhcknv2a-1', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 0.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'mhcknv2a-2', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 0.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-3', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 1.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2a-4', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 1.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-5', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 2.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'mhcknv2a-6', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 2.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-7', sectionId: 'sec-mhckn-verse-2a', midi: 71, startBeat: 3.0, durationBeats: 0.5, velocity: 0.84 },
        { id: 'mhcknv2a-8', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 3.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-9', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 4.0, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-10', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 4.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-11', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 5.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2a-12', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 5.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-13', sectionId: 'sec-mhckn-verse-2a', midi: 76, startBeat: 6.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'mhcknv2a-14', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 7.4, durationBeats: 0.3, velocity: 0.78 },
        { id: 'mhcknv2a-15', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 7.7, durationBeats: 0.3, velocity: 0.81 },
        { id: 'mhcknv2a-16', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 8.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'mhcknv2a-17', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 8.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-18', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 9.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2a-19', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 9.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknv2a-20', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 10.0, durationBeats: 0.65, velocity: 0.81 },
        { id: 'mhcknv2a-21', sectionId: 'sec-mhckn-verse-2a', midi: 69, startBeat: 10.65, durationBeats: 0.6, velocity: 0.83 },
        { id: 'mhcknv2a-22', sectionId: 'sec-mhckn-verse-2a', midi: 71, startBeat: 11.25, durationBeats: 0.75, velocity: 0.84 },
        { id: 'mhcknv2a-23', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 12.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2a-24', sectionId: 'sec-mhckn-verse-2a', midi: 67, startBeat: 12.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2a-25', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 13.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'mhcknv2a-26', sectionId: 'sec-mhckn-verse-2a', midi: 62, startBeat: 13.5, durationBeats: 0.5, velocity: 0.78 },
        { id: 'mhcknv2a-27', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 14.0, durationBeats: 1.25, velocity: 0.81 },
        { id: 'mhcknv2a-28', sectionId: 'sec-mhckn-verse-2a', midi: 64, startBeat: 15.5, durationBeats: 0.5, velocity: 0.80 },

        // 2B. Verse 2B (2/4, 8 bars = 16 beats)
        { id: 'mhcknv2b-1', sectionId: 'sec-mhckn-verse-2b', midi: 64, startBeat: 0.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhcknv2b-2', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 0.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-3', sectionId: 'sec-mhckn-verse-2b', midi: 67, startBeat: 1.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhcknv2b-4', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 1.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-5', sectionId: 'sec-mhckn-verse-2b', midi: 64, startBeat: 2.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhcknv2b-6', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 2.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-7', sectionId: 'sec-mhckn-verse-2b', midi: 71, startBeat: 3.0, durationBeats: 1.0, velocity: 0.83 },
        { id: 'mhcknv2b-8', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 4.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-9', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 4.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-10', sectionId: 'sec-mhckn-verse-2b', midi: 67, startBeat: 5.0, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhcknv2b-11', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 5.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-12', sectionId: 'sec-mhckn-verse-2b', midi: 76, startBeat: 6.0, durationBeats: 1.35, velocity: 0.86 },
        { id: 'mhcknv2b-13', sectionId: 'sec-mhckn-verse-2b', midi: 72, startBeat: 7.45, durationBeats: 0.55, velocity: 0.81 },
        { id: 'mhcknv2b-14', sectionId: 'sec-mhckn-verse-2b', midi: 72, startBeat: 8.0, durationBeats: 0.65, velocity: 0.84 },
        { id: 'mhcknv2b-15', sectionId: 'sec-mhckn-verse-2b', midi: 71, startBeat: 8.65, durationBeats: 0.6, velocity: 0.81 },
        { id: 'mhcknv2b-16', sectionId: 'sec-mhckn-verse-2b', midi: 72, startBeat: 9.25, durationBeats: 0.75, velocity: 0.84 },
        { id: 'mhcknv2b-17', sectionId: 'sec-mhckn-verse-2b', midi: 71, startBeat: 10.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-18', sectionId: 'sec-mhckn-verse-2b', midi: 72, startBeat: 10.5, durationBeats: 0.5, velocity: 0.84 },
        { id: 'mhcknv2b-19', sectionId: 'sec-mhckn-verse-2b', midi: 71, startBeat: 11.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknv2b-20', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 11.5, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhcknv2b-21', sectionId: 'sec-mhckn-verse-2b', midi: 67, startBeat: 12.0, durationBeats: 2.0, velocity: 0.81 },
        { id: 'mhcknv2b-22', sectionId: 'sec-mhckn-verse-2b', midi: 69, startBeat: 14.0, durationBeats: 1.75, velocity: 0.84 },

        // ĐK 1A (2/4, 8 bars = 16 beats)
        { id: 'mhcknc1a-1', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 0.0, durationBeats: 0.2, velocity: 0.88 },
        { id: 'mhcknc1a-2', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 0.2, durationBeats: 0.2, velocity: 0.88 },
        { id: 'mhcknc1a-3', sectionId: 'sec-mhckn-chorus-1a', midi: 72, startBeat: 0.4, durationBeats: 0.2, velocity: 0.88 },
        { id: 'mhcknc1a-4', sectionId: 'sec-mhckn-chorus-1a', midi: 69, startBeat: 0.6, durationBeats: 0.5, velocity: 0.90 },
        { id: 'mhcknc1a-5', sectionId: 'sec-mhckn-chorus-1a', midi: 72, startBeat: 1.1, durationBeats: 0.45, velocity: 0.90 },
        { id: 'mhcknc1a-6', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 1.55, durationBeats: 0.45, velocity: 0.91 },
        { id: 'mhcknc1a-7', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 2.0, durationBeats: 0.9, velocity: 0.91 },
        { id: 'mhcknc1a-8', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 3.0, durationBeats: 0.5, velocity: 0.91 },
        { id: 'mhcknc1a-9', sectionId: 'sec-mhckn-chorus-1a', midi: 79, startBeat: 3.5, durationBeats: 0.5, velocity: 0.93 },
        { id: 'mhcknc1a-10', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 4.0, durationBeats: 0.45, velocity: 0.90 },
        { id: 'mhcknc1a-11', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 4.45, durationBeats: 0.7, velocity: 0.91 },
        { id: 'mhcknc1a-12', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 5.2, durationBeats: 0.4, velocity: 0.91 },
        { id: 'mhcknc1a-13', sectionId: 'sec-mhckn-chorus-1a', midi: 79, startBeat: 5.6, durationBeats: 0.4, velocity: 0.93 },
        { id: 'mhcknc1a-14', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 6.0, durationBeats: 0.4, velocity: 0.91 },
        { id: 'mhcknc1a-15', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 6.4, durationBeats: 0.4, velocity: 0.90 },
        { id: 'mhcknc1a-16', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 6.8, durationBeats: 1.0, velocity: 0.91 },
        { id: 'mhcknc1a-17', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 8.0, durationBeats: 0.25, velocity: 0.90 },
        { id: 'mhcknc1a-18', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 8.25, durationBeats: 0.25, velocity: 0.88 },
        { id: 'mhcknc1a-19', sectionId: 'sec-mhckn-chorus-1a', midi: 72, startBeat: 8.5, durationBeats: 0.25, velocity: 0.88 },
        { id: 'mhcknc1a-20', sectionId: 'sec-mhckn-chorus-1a', midi: 71, startBeat: 8.75, durationBeats: 0.25, velocity: 0.87 },
        { id: 'mhcknc1a-21', sectionId: 'sec-mhckn-chorus-1a', midi: 69, startBeat: 9.0, durationBeats: 0.5, velocity: 0.90 },
        { id: 'mhcknc1a-22', sectionId: 'sec-mhckn-chorus-1a', midi: 72, startBeat: 9.5, durationBeats: 0.5, velocity: 0.90 },
        { id: 'mhcknc1a-23', sectionId: 'sec-mhckn-chorus-1a', midi: 74, startBeat: 10.0, durationBeats: 0.9, velocity: 0.91 },
        { id: 'mhcknc1a-24', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 11.0, durationBeats: 0.33, velocity: 0.91 },
        { id: 'mhcknc1a-25', sectionId: 'sec-mhckn-chorus-1a', midi: 79, startBeat: 11.33, durationBeats: 0.33, velocity: 0.93 },
        { id: 'mhcknc1a-26', sectionId: 'sec-mhckn-chorus-1a', midi: 84, startBeat: 11.66, durationBeats: 0.34, velocity: 0.95 },
        { id: 'mhcknc1a-27', sectionId: 'sec-mhckn-chorus-1a', midi: 83, startBeat: 12.0, durationBeats: 0.55, velocity: 0.93 },
        { id: 'mhcknc1a-28', sectionId: 'sec-mhckn-chorus-1a', midi: 84, startBeat: 12.55, durationBeats: 0.45, velocity: 0.95 },
        { id: 'mhcknc1a-29', sectionId: 'sec-mhckn-chorus-1a', midi: 83, startBeat: 13.0, durationBeats: 0.45, velocity: 0.93 },
        { id: 'mhcknc1a-30', sectionId: 'sec-mhckn-chorus-1a', midi: 79, startBeat: 13.45, durationBeats: 0.55, velocity: 0.91 },
        { id: 'mhcknc1a-31', sectionId: 'sec-mhckn-chorus-1a', midi: 76, startBeat: 14.0, durationBeats: 1.5, velocity: 0.90 },

        // ĐK 1B (2/4, 8 bars = 16 beats Fine)
        { id: 'mhcknc1b-1', sectionId: 'sec-mhckn-chorus-1b', midi: 76, startBeat: 0.0, durationBeats: 0.22, velocity: 0.90 },
        { id: 'mhcknc1b-2', sectionId: 'sec-mhckn-chorus-1b', midi: 74, startBeat: 0.22, durationBeats: 0.22, velocity: 0.89 },
        { id: 'mhcknc1b-3', sectionId: 'sec-mhckn-chorus-1b', midi: 72, startBeat: 0.44, durationBeats: 0.22, velocity: 0.89 },
        { id: 'mhcknc1b-4', sectionId: 'sec-mhckn-chorus-1b', midi: 71, startBeat: 0.66, durationBeats: 0.24, velocity: 0.87 },
        { id: 'mhcknc1b-5', sectionId: 'sec-mhckn-chorus-1b', midi: 69, startBeat: 0.9, durationBeats: 0.65, velocity: 0.90 },
        { id: 'mhcknc1b-6', sectionId: 'sec-mhckn-chorus-1b', midi: 72, startBeat: 1.55, durationBeats: 0.65, velocity: 0.90 },
        { id: 'mhcknc1b-7', sectionId: 'sec-mhckn-chorus-1b', midi: 74, startBeat: 2.2, durationBeats: 0.85, velocity: 0.92 },
        { id: 'mhcknc1b-8', sectionId: 'sec-mhckn-chorus-1b', midi: 76, startBeat: 3.15, durationBeats: 0.4, velocity: 0.92 },
        { id: 'mhcknc1b-9', sectionId: 'sec-mhckn-chorus-1b', midi: 79, startBeat: 3.55, durationBeats: 0.45, velocity: 0.93 },
        { id: 'mhcknc1b-10', sectionId: 'sec-mhckn-chorus-1b', midi: 74, startBeat: 4.0, durationBeats: 0.45, velocity: 0.90 },
        { id: 'mhcknc1b-11', sectionId: 'sec-mhckn-chorus-1b', midi: 74, startBeat: 4.45, durationBeats: 0.6, velocity: 0.92 },
        { id: 'mhcknc1b-12', sectionId: 'sec-mhckn-chorus-1b', midi: 76, startBeat: 5.1, durationBeats: 0.3, velocity: 0.92 },
        { id: 'mhcknc1b-13', sectionId: 'sec-mhckn-chorus-1b', midi: 79, startBeat: 5.4, durationBeats: 0.3, velocity: 0.93 },
        { id: 'mhcknc1b-14', sectionId: 'sec-mhckn-chorus-1b', midi: 76, startBeat: 5.7, durationBeats: 0.3, velocity: 0.92 },
        { id: 'mhcknc1b-15', sectionId: 'sec-mhckn-chorus-1b', midi: 72, startBeat: 6.0, durationBeats: 0.65, velocity: 0.90 },
        { id: 'mhcknc1b-16', sectionId: 'sec-mhckn-chorus-1b', midi: 69, startBeat: 6.65, durationBeats: 0.75, velocity: 0.89 },
        { id: 'mhcknc1b-17', sectionId: 'sec-mhckn-chorus-1b', midi: 67, startBeat: 7.5, durationBeats: 0.5, velocity: 0.87 },
        { id: 'mhcknc1b-18', sectionId: 'sec-mhckn-chorus-1b', midi: 69, startBeat: 8.0, durationBeats: 0.9, velocity: 0.90 },
        { id: 'mhcknc1b-19', sectionId: 'sec-mhckn-chorus-1b', midi: 76, startBeat: 9.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'mhcknc1b-20', sectionId: 'sec-mhckn-chorus-1b', midi: 74, startBeat: 10.0, durationBeats: 0.95, velocity: 0.92 },
        { id: 'mhcknc1b-21', sectionId: 'sec-mhckn-chorus-1b', midi: 79, startBeat: 11.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'mhcknc1b-22', sectionId: 'sec-mhckn-chorus-1b', midi: 81, startBeat: 12.0, durationBeats: 3.5, velocity: 0.95 },

        // Gian tấu Piano Solo (2/4, 8 bars = 16 beats — sparkling climb to C6 and gentle cascade)
        { id: 'mhckni-1', sectionId: 'sec-mhckn-interlude', midi: 69, startBeat: 0.5, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhckni-2', sectionId: 'sec-mhckn-interlude', midi: 71, startBeat: 1.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhckni-3', sectionId: 'sec-mhckn-interlude', midi: 72, startBeat: 1.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhckni-4', sectionId: 'sec-mhckn-interlude', midi: 76, startBeat: 2.0, durationBeats: 1.0, velocity: 0.85 },
        { id: 'mhckni-5', sectionId: 'sec-mhckn-interlude', midi: 68, startBeat: 3.5, durationBeats: 0.5, velocity: 0.79 },
        { id: 'mhckni-6', sectionId: 'sec-mhckn-interlude', midi: 70, startBeat: 4.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhckni-7', sectionId: 'sec-mhckn-interlude', midi: 72, startBeat: 4.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhckni-8', sectionId: 'sec-mhckn-interlude', midi: 75, startBeat: 5.0, durationBeats: 1.0, velocity: 0.85 },
        { id: 'mhckni-9', sectionId: 'sec-mhckn-interlude', midi: 79, startBeat: 6.0, durationBeats: 1.5, velocity: 0.88 },
        { id: 'mhckni-10', sectionId: 'sec-mhckn-interlude', midi: 72, startBeat: 7.5, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhckni-11', sectionId: 'sec-mhckn-interlude', midi: 74, startBeat: 8.0, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhckni-12', sectionId: 'sec-mhckn-interlude', midi: 76, startBeat: 8.5, durationBeats: 0.5, velocity: 0.85 },
        { id: 'mhckni-13', sectionId: 'sec-mhckn-interlude', midi: 79, startBeat: 9.0, durationBeats: 0.5, velocity: 0.86 },
        { id: 'mhckni-14', sectionId: 'sec-mhckn-interlude', midi: 76, startBeat: 9.5, durationBeats: 0.5, velocity: 0.85 },
        { id: 'mhckni-15', sectionId: 'sec-mhckn-interlude', midi: 81, startBeat: 10.0, durationBeats: 0.5, velocity: 0.88 },
        { id: 'mhckni-16', sectionId: 'sec-mhckn-interlude', midi: 83, startBeat: 10.5, durationBeats: 0.5, velocity: 0.90 },
        { id: 'mhckni-17', sectionId: 'sec-mhckn-interlude', midi: 84, startBeat: 11.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'mhckni-18', sectionId: 'sec-mhckn-interlude', midi: 83, startBeat: 11.5, durationBeats: 0.5, velocity: 0.88 },
        { id: 'mhckni-19', sectionId: 'sec-mhckn-interlude', midi: 84, startBeat: 12.0, durationBeats: 0.25, velocity: 0.90 },
        { id: 'mhckni-20', sectionId: 'sec-mhckn-interlude', midi: 83, startBeat: 12.25, durationBeats: 0.25, velocity: 0.88 },
        { id: 'mhckni-21', sectionId: 'sec-mhckn-interlude', midi: 81, startBeat: 12.5, durationBeats: 0.25, velocity: 0.86 },
        { id: 'mhckni-22', sectionId: 'sec-mhckn-interlude', midi: 79, startBeat: 12.75, durationBeats: 0.25, velocity: 0.85 },
        { id: 'mhckni-23', sectionId: 'sec-mhckn-interlude', midi: 77, startBeat: 13.0, durationBeats: 0.25, velocity: 0.83 },
        { id: 'mhckni-24', sectionId: 'sec-mhckn-interlude', midi: 76, startBeat: 13.25, durationBeats: 0.25, velocity: 0.81 },
        { id: 'mhckni-25', sectionId: 'sec-mhckn-interlude', midi: 74, startBeat: 13.5, durationBeats: 0.25, velocity: 0.79 },
        { id: 'mhckni-26', sectionId: 'sec-mhckn-interlude', midi: 72, startBeat: 13.75, durationBeats: 0.25, velocity: 0.77 },
        { id: 'mhckni-27', sectionId: 'sec-mhckn-interlude', midi: 79, startBeat: 14.0, durationBeats: 1.5, velocity: 0.85 },

        // Bridge 1 (2/4, 8 bars = 16 beats)
        { id: 'mhcknba-1', sectionId: 'sec-mhckn-bridge-a', midi: 65, startBeat: 0.75, durationBeats: 0.4, velocity: 0.84 },
        { id: 'mhcknba-2', sectionId: 'sec-mhckn-bridge-a', midi: 67, startBeat: 1.15, durationBeats: 0.4, velocity: 0.86 },
        { id: 'mhcknba-3', sectionId: 'sec-mhckn-bridge-a', midi: 69, startBeat: 1.55, durationBeats: 0.45, velocity: 0.87 },
        { id: 'mhcknba-4', sectionId: 'sec-mhckn-bridge-a', midi: 67, startBeat: 2.0, durationBeats: 0.75, velocity: 0.86 },
        { id: 'mhcknba-5', sectionId: 'sec-mhckn-bridge-a', midi: 65, startBeat: 2.75, durationBeats: 0.5, velocity: 0.84 },
        { id: 'mhcknba-6', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 3.25, durationBeats: 0.75, velocity: 0.83 },
        { id: 'mhcknba-7', sectionId: 'sec-mhckn-bridge-a', midi: 67, startBeat: 4.0, durationBeats: 0.75, velocity: 0.86 },
        { id: 'mhcknba-8', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 4.75, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknba-9', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 5.25, durationBeats: 0.75, velocity: 0.83 },
        { id: 'mhcknba-10', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 6.0, durationBeats: 2.0, velocity: 0.84 },
        { id: 'mhcknba-11', sectionId: 'sec-mhckn-bridge-a', midi: 62, startBeat: 8.75, durationBeats: 0.4, velocity: 0.81 },
        { id: 'mhcknba-12', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 9.15, durationBeats: 0.4, velocity: 0.83 },
        { id: 'mhcknba-13', sectionId: 'sec-mhckn-bridge-a', midi: 65, startBeat: 9.55, durationBeats: 0.45, velocity: 0.84 },
        { id: 'mhcknba-14', sectionId: 'sec-mhckn-bridge-a', midi: 65, startBeat: 10.0, durationBeats: 0.5, velocity: 0.84 },
        { id: 'mhcknba-15', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 10.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknba-16', sectionId: 'sec-mhckn-bridge-a', midi: 62, startBeat: 11.0, durationBeats: 0.33, velocity: 0.81 },
        { id: 'mhcknba-17', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 11.33, durationBeats: 0.33, velocity: 0.83 },
        { id: 'mhcknba-18', sectionId: 'sec-mhckn-bridge-a', midi: 62, startBeat: 11.66, durationBeats: 0.34, velocity: 0.81 },
        { id: 'mhcknba-19', sectionId: 'sec-mhckn-bridge-a', midi: 60, startBeat: 12.0, durationBeats: 0.65, velocity: 0.80 },
        { id: 'mhcknba-20', sectionId: 'sec-mhckn-bridge-a', midi: 62, startBeat: 12.65, durationBeats: 0.65, velocity: 0.81 },
        { id: 'mhcknba-21', sectionId: 'sec-mhckn-bridge-a', midi: 64, startBeat: 13.3, durationBeats: 2.2, velocity: 0.84 },

        // Bridge 2 (2/4, 8 bars = 16 beats -> D.S. al Fine)
        { id: 'mhcknbb-1', sectionId: 'sec-mhckn-bridge-b', midi: 65, startBeat: 0.75, durationBeats: 0.4, velocity: 0.85 },
        { id: 'mhcknbb-2', sectionId: 'sec-mhckn-bridge-b', midi: 67, startBeat: 1.15, durationBeats: 0.4, velocity: 0.86 },
        { id: 'mhcknbb-3', sectionId: 'sec-mhckn-bridge-b', midi: 69, startBeat: 1.55, durationBeats: 0.45, velocity: 0.88 },
        { id: 'mhcknbb-4', sectionId: 'sec-mhckn-bridge-b', midi: 67, startBeat: 2.0, durationBeats: 0.75, velocity: 0.86 },
        { id: 'mhcknbb-5', sectionId: 'sec-mhckn-bridge-b', midi: 65, startBeat: 2.75, durationBeats: 0.5, velocity: 0.85 },
        { id: 'mhcknbb-6', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 3.25, durationBeats: 0.75, velocity: 0.83 },
        { id: 'mhcknbb-7', sectionId: 'sec-mhckn-bridge-b', midi: 67, startBeat: 4.0, durationBeats: 0.75, velocity: 0.86 },
        { id: 'mhcknbb-8', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 4.75, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknbb-9', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 5.25, durationBeats: 0.75, velocity: 0.83 },
        { id: 'mhcknbb-10', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 6.0, durationBeats: 1.75, velocity: 0.85 },
        { id: 'mhcknbb-11', sectionId: 'sec-mhckn-bridge-b', midi: 62, startBeat: 8.25, durationBeats: 0.4, velocity: 0.81 },
        { id: 'mhcknbb-12', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 8.65, durationBeats: 0.4, velocity: 0.83 },
        { id: 'mhcknbb-13', sectionId: 'sec-mhckn-bridge-b', midi: 65, startBeat: 9.05, durationBeats: 0.45, velocity: 0.85 },
        { id: 'mhcknbb-14', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 9.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknbb-15', sectionId: 'sec-mhckn-bridge-b', midi: 62, startBeat: 10.0, durationBeats: 0.5, velocity: 0.81 },
        { id: 'mhcknbb-16', sectionId: 'sec-mhckn-bridge-b', midi: 64, startBeat: 10.5, durationBeats: 0.5, velocity: 0.83 },
        { id: 'mhcknbb-17', sectionId: 'sec-mhckn-bridge-b', midi: 67, startBeat: 11.0, durationBeats: 0.9, velocity: 0.86 },
        { id: 'mhcknbb-18', sectionId: 'sec-mhckn-bridge-b', midi: 69, startBeat: 12.0, durationBeats: 1.8, velocity: 0.88 },
        { id: 'mhcknbb-19', sectionId: 'sec-mhckn-bridge-b', midi: 69, startBeat: 14.0, durationBeats: 1.25, velocity: 0.86 },
        { id: 'mhcknbb-20', sectionId: 'sec-mhckn-bridge-b', midi: 76, startBeat: 15.35, durationBeats: 0.3, velocity: 0.86 },
        { id: 'mhcknbb-21', sectionId: 'sec-mhckn-bridge-b', midi: 74, startBeat: 15.65, durationBeats: 0.3, velocity: 0.85 },

        // ĐK 2A (D.S. al Fine, 2/4, 8 bars = 16 beats)
        { id: 'mhcknc2a-1', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 0.0, durationBeats: 0.2, velocity: 0.90 },
        { id: 'mhcknc2a-2', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 0.2, durationBeats: 0.2, velocity: 0.90 },
        { id: 'mhcknc2a-3', sectionId: 'sec-mhckn-chorus-2a', midi: 72, startBeat: 0.4, durationBeats: 0.2, velocity: 0.90 },
        { id: 'mhcknc2a-4', sectionId: 'sec-mhckn-chorus-2a', midi: 69, startBeat: 0.6, durationBeats: 0.5, velocity: 0.92 },
        { id: 'mhcknc2a-5', sectionId: 'sec-mhckn-chorus-2a', midi: 72, startBeat: 1.1, durationBeats: 0.45, velocity: 0.92 },
        { id: 'mhcknc2a-6', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 1.55, durationBeats: 0.45, velocity: 0.93 },
        { id: 'mhcknc2a-7', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 2.0, durationBeats: 0.9, velocity: 0.93 },
        { id: 'mhcknc2a-8', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 3.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'mhcknc2a-9', sectionId: 'sec-mhckn-chorus-2a', midi: 79, startBeat: 3.5, durationBeats: 0.5, velocity: 0.95 },
        { id: 'mhcknc2a-10', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 4.0, durationBeats: 0.45, velocity: 0.92 },
        { id: 'mhcknc2a-11', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 4.45, durationBeats: 0.7, velocity: 0.93 },
        { id: 'mhcknc2a-12', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 5.2, durationBeats: 0.4, velocity: 0.93 },
        { id: 'mhcknc2a-13', sectionId: 'sec-mhckn-chorus-2a', midi: 79, startBeat: 5.6, durationBeats: 0.4, velocity: 0.95 },
        { id: 'mhcknc2a-14', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 6.0, durationBeats: 0.4, velocity: 0.93 },
        { id: 'mhcknc2a-15', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 6.4, durationBeats: 0.4, velocity: 0.92 },
        { id: 'mhcknc2a-16', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 6.8, durationBeats: 1.0, velocity: 0.93 },
        { id: 'mhcknc2a-17', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 8.0, durationBeats: 0.25, velocity: 0.92 },
        { id: 'mhcknc2a-18', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 8.25, durationBeats: 0.25, velocity: 0.90 },
        { id: 'mhcknc2a-19', sectionId: 'sec-mhckn-chorus-2a', midi: 72, startBeat: 8.5, durationBeats: 0.25, velocity: 0.90 },
        { id: 'mhcknc2a-20', sectionId: 'sec-mhckn-chorus-2a', midi: 71, startBeat: 8.75, durationBeats: 0.25, velocity: 0.89 },
        { id: 'mhcknc2a-21', sectionId: 'sec-mhckn-chorus-2a', midi: 69, startBeat: 9.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'mhcknc2a-22', sectionId: 'sec-mhckn-chorus-2a', midi: 72, startBeat: 9.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'mhcknc2a-23', sectionId: 'sec-mhckn-chorus-2a', midi: 74, startBeat: 10.0, durationBeats: 0.9, velocity: 0.93 },
        { id: 'mhcknc2a-24', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 11.0, durationBeats: 0.33, velocity: 0.93 },
        { id: 'mhcknc2a-25', sectionId: 'sec-mhckn-chorus-2a', midi: 79, startBeat: 11.33, durationBeats: 0.33, velocity: 0.95 },
        { id: 'mhcknc2a-26', sectionId: 'sec-mhckn-chorus-2a', midi: 84, startBeat: 11.66, durationBeats: 0.34, velocity: 0.96 },
        { id: 'mhcknc2a-27', sectionId: 'sec-mhckn-chorus-2a', midi: 83, startBeat: 12.0, durationBeats: 0.55, velocity: 0.95 },
        { id: 'mhcknc2a-28', sectionId: 'sec-mhckn-chorus-2a', midi: 84, startBeat: 12.55, durationBeats: 0.45, velocity: 0.96 },
        { id: 'mhcknc2a-29', sectionId: 'sec-mhckn-chorus-2a', midi: 83, startBeat: 13.0, durationBeats: 0.45, velocity: 0.95 },
        { id: 'mhcknc2a-30', sectionId: 'sec-mhckn-chorus-2a', midi: 79, startBeat: 13.45, durationBeats: 0.55, velocity: 0.93 },
        { id: 'mhcknc2a-31', sectionId: 'sec-mhckn-chorus-2a', midi: 76, startBeat: 14.0, durationBeats: 1.5, velocity: 0.92 },

        // ĐK 2B (Fine: Để lại mùa hoa mình tôi, 2/4, 8 bars = 16 beats)
        { id: 'mhcknc2b-1', sectionId: 'sec-mhckn-chorus-2b', midi: 76, startBeat: 0.0, durationBeats: 0.22, velocity: 0.93 },
        { id: 'mhcknc2b-2', sectionId: 'sec-mhckn-chorus-2b', midi: 74, startBeat: 0.22, durationBeats: 0.22, velocity: 0.91 },
        { id: 'mhcknc2b-3', sectionId: 'sec-mhckn-chorus-2b', midi: 72, startBeat: 0.44, durationBeats: 0.22, velocity: 0.91 },
        { id: 'mhcknc2b-4', sectionId: 'sec-mhckn-chorus-2b', midi: 71, startBeat: 0.66, durationBeats: 0.24, velocity: 0.89 },
        { id: 'mhcknc2b-5', sectionId: 'sec-mhckn-chorus-2b', midi: 69, startBeat: 0.9, durationBeats: 0.65, velocity: 0.93 },
        { id: 'mhcknc2b-6', sectionId: 'sec-mhckn-chorus-2b', midi: 72, startBeat: 1.55, durationBeats: 0.65, velocity: 0.93 },
        { id: 'mhcknc2b-7', sectionId: 'sec-mhckn-chorus-2b', midi: 74, startBeat: 2.2, durationBeats: 0.85, velocity: 0.94 },
        { id: 'mhcknc2b-8', sectionId: 'sec-mhckn-chorus-2b', midi: 76, startBeat: 3.15, durationBeats: 0.4, velocity: 0.94 },
        { id: 'mhcknc2b-9', sectionId: 'sec-mhckn-chorus-2b', midi: 79, startBeat: 3.55, durationBeats: 0.45, velocity: 0.96 },
        { id: 'mhcknc2b-10', sectionId: 'sec-mhckn-chorus-2b', midi: 74, startBeat: 4.0, durationBeats: 0.45, velocity: 0.93 },
        { id: 'mhcknc2b-11', sectionId: 'sec-mhckn-chorus-2b', midi: 74, startBeat: 4.45, durationBeats: 0.6, velocity: 0.94 },
        { id: 'mhcknc2b-12', sectionId: 'sec-mhckn-chorus-2b', midi: 76, startBeat: 5.1, durationBeats: 0.3, velocity: 0.94 },
        { id: 'mhcknc2b-13', sectionId: 'sec-mhckn-chorus-2b', midi: 79, startBeat: 5.4, durationBeats: 0.3, velocity: 0.96 },
        { id: 'mhcknc2b-14', sectionId: 'sec-mhckn-chorus-2b', midi: 76, startBeat: 5.7, durationBeats: 0.3, velocity: 0.94 },
        { id: 'mhcknc2b-15', sectionId: 'sec-mhckn-chorus-2b', midi: 72, startBeat: 6.0, durationBeats: 0.65, velocity: 0.93 },
        { id: 'mhcknc2b-16', sectionId: 'sec-mhckn-chorus-2b', midi: 69, startBeat: 6.65, durationBeats: 0.75, velocity: 0.91 },
        { id: 'mhcknc2b-17', sectionId: 'sec-mhckn-chorus-2b', midi: 67, startBeat: 7.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'mhcknc2b-18', sectionId: 'sec-mhckn-chorus-2b', midi: 69, startBeat: 8.0, durationBeats: 0.9, velocity: 0.93 },
        { id: 'mhcknc2b-19', sectionId: 'sec-mhckn-chorus-2b', midi: 76, startBeat: 9.0, durationBeats: 1.0, velocity: 0.94 },
        { id: 'mhcknc2b-20', sectionId: 'sec-mhckn-chorus-2b', midi: 74, startBeat: 10.0, durationBeats: 0.95, velocity: 0.94 },
        { id: 'mhcknc2b-21', sectionId: 'sec-mhckn-chorus-2b', midi: 79, startBeat: 11.0, durationBeats: 1.0, velocity: 0.96 },
        { id: 'mhcknc2b-22', sectionId: 'sec-mhckn-chorus-2b', midi: 81, startBeat: 12.0, durationBeats: 3.5, velocity: 0.89 },
      ],
    },
    {
      id: 'draft-mua-ban-cong',
      title: 'Mưa Ban Công (Lo-fi Demo)',
      keyRoot: 'C',
      scaleMode: 'major',
      mood: 'lofi-chill',
      bpm: 84,
      backingInstrument: 'rhodes',
      backingPattern: 'rich-block',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'lofi',
      melodyInstrument: 'piano',
      scaleSnap: true,
      updatedAt: now - 30_000,
      sections: [
        {
          id: 'sec-intro-1',
          kind: 'Intro',
          label: 'Intro — Rhodes Mưa Rơi',
          bars: 4,
          text: '[Am9]Nghe giọt mưa [Fmaj7]rơi ngoài hiên\n[Dm9]Khói cà phê [G13]tan vào đêm',
        },
        {
          id: 'sec-verse-1',
          kind: 'Verse',
          label: 'Verse 1 — Phố Khuya',
          bars: 4,
          text:
            '[Am7]Đèn vàng hắt qua [Em7]khung cửa quen\n' +
            '[Fmaj7]Nhịp tim bỗng ngân [Cmaj7]lên dịu êm\n' +
            '[Dm9]Viết vội mấy câu [G13]ca bên thềm\n' +
            '[Em7]Chờ ngày nắng hong [Am7]khô nỗi niềm',
        },
        {
          id: 'sec-chorus-1',
          kind: 'Chorus',
          label: 'Chorus — Giai Điệu Điệp Khúc',
          bars: 4,
          text:
            '[Fmaj7]Gửi làn gió mang [G13]theo tiếng ca\n' +
            '[Em7]Vượt thành phố đêm [Am9]đông rất xa\n' +
            '[Dm9]Dù mai nắng hay [G7]mưa nhạt nhòa\n' +
            '[Cmaj7]Vẫn còn khúc nhạc [C7]trong tim ta',
        },
      ],
      melodyNotes: [
        // Intro lo-fi chill rhodes motif
        { id: 'mi1', sectionId: 'sec-intro-1', midi: 72, startBeat: 0, durationBeats: 1.5, velocity: 0.7 },
        { id: 'mi2', sectionId: 'sec-intro-1', midi: 76, startBeat: 1.5, durationBeats: 0.5, velocity: 0.65 },
        { id: 'mi3', sectionId: 'sec-intro-1', midi: 74, startBeat: 2, durationBeats: 2, velocity: 0.72 },
        { id: 'mi4', sectionId: 'sec-intro-1', midi: 69, startBeat: 4, durationBeats: 1.5, velocity: 0.7 },
        { id: 'mi5', sectionId: 'sec-intro-1', midi: 72, startBeat: 5.5, durationBeats: 2.5, velocity: 0.68 },
        { id: 'mi6', sectionId: 'sec-intro-1', midi: 74, startBeat: 8, durationBeats: 1.5, velocity: 0.72 },
        { id: 'mi7', sectionId: 'sec-intro-1', midi: 72, startBeat: 9.5, durationBeats: 0.5, velocity: 0.66 },
        { id: 'mi8', sectionId: 'sec-intro-1', midi: 71, startBeat: 10, durationBeats: 2, velocity: 0.7 },
        { id: 'mi9', sectionId: 'sec-intro-1', midi: 69, startBeat: 12, durationBeats: 3, velocity: 0.68 },
        // Verse lo-fi chill motif
        { id: 'mv1', sectionId: 'sec-verse-1', midi: 72, startBeat: 0, durationBeats: 1, velocity: 0.74 },
        { id: 'mv2', sectionId: 'sec-verse-1', midi: 71, startBeat: 1, durationBeats: 1, velocity: 0.7 },
        { id: 'mv3', sectionId: 'sec-verse-1', midi: 69, startBeat: 2, durationBeats: 2, velocity: 0.76 },
        { id: 'mv4', sectionId: 'sec-verse-1', midi: 67, startBeat: 4, durationBeats: 1.5, velocity: 0.72 },
        { id: 'mv5', sectionId: 'sec-verse-1', midi: 69, startBeat: 5.5, durationBeats: 0.5, velocity: 0.68 },
        { id: 'mv6', sectionId: 'sec-verse-1', midi: 72, startBeat: 6, durationBeats: 2, velocity: 0.76 },
        { id: 'mv7', sectionId: 'sec-verse-1', midi: 74, startBeat: 8, durationBeats: 1.5, velocity: 0.74 },
        { id: 'mv8', sectionId: 'sec-verse-1', midi: 72, startBeat: 9.5, durationBeats: 0.5, velocity: 0.7 },
        { id: 'mv9', sectionId: 'sec-verse-1', midi: 71, startBeat: 10, durationBeats: 2, velocity: 0.74 },
        { id: 'mv10', sectionId: 'sec-verse-1', midi: 69, startBeat: 12, durationBeats: 3, velocity: 0.72 },
        // Chorus
        { id: 'm1', sectionId: 'sec-chorus-1', midi: 69, startBeat: 0, durationBeats: 1, velocity: 0.85 },
        { id: 'm2', sectionId: 'sec-chorus-1', midi: 71, startBeat: 1, durationBeats: 0.5, velocity: 0.8 },
        { id: 'm3', sectionId: 'sec-chorus-1', midi: 72, startBeat: 1.5, durationBeats: 1.5, velocity: 0.9 },
        { id: 'm4', sectionId: 'sec-chorus-1', midi: 74, startBeat: 3, durationBeats: 1, velocity: 0.85 },
        { id: 'm5', sectionId: 'sec-chorus-1', midi: 76, startBeat: 4, durationBeats: 1.5, velocity: 0.92 },
        { id: 'm6', sectionId: 'sec-chorus-1', midi: 74, startBeat: 5.5, durationBeats: 0.5, velocity: 0.8 },
        { id: 'm7', sectionId: 'sec-chorus-1', midi: 72, startBeat: 6, durationBeats: 2, velocity: 0.86 },
        { id: 'm8', sectionId: 'sec-chorus-1', midi: 69, startBeat: 8, durationBeats: 1, velocity: 0.85 },
        { id: 'm9', sectionId: 'sec-chorus-1', midi: 72, startBeat: 9, durationBeats: 1, velocity: 0.88 },
        { id: 'm10', sectionId: 'sec-chorus-1', midi: 74, startBeat: 10, durationBeats: 2, velocity: 0.9 },
        { id: 'm11', sectionId: 'sec-chorus-1', midi: 72, startBeat: 12, durationBeats: 3, velocity: 0.85 },
      ],
    },
    {
      id: 'draft-anh-den-do-thi',
      title: 'Ánh Đèn Đô Thị (Neo-Soul)',
      keyRoot: 'F',
      scaleMode: 'major',
      mood: 'neo-soul',
      bpm: 88,
      backingInstrument: 'rhodes',
      backingPattern: 'pop-comp',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'boombap',
      melodyInstrument: 'synth',
      scaleSnap: true,
      updatedAt: now - 60_000,
      sections: [
        {
          id: 'sec-ns-verse',
          kind: 'Verse',
          label: 'Verse — Nhịp Đèn Đỏ',
          bars: 4,
          text:
            '[Gm9]Bước xuống phố lúc [C13]tám giờ tối\n' +
            '[Fmaj7]Ánh kính vỡ phản [Dm9]chiếu lưng đồi\n' +
            '[Gm9]Nhấc chiếc mic thử [C7]hát vài câu\n' +
            '[Am7]Bỗng thấy hết mọi [Dm7]nỗi u sầu',
        },
        {
          id: 'sec-ns-chorus',
          kind: 'Chorus',
          label: 'Chorus — Groove Bay',
          bars: 4,
          text:
            '[Bbmaj7]Nhịp trống gõ thật [C13]chậm bên tai\n' +
            '[Am7]Từng hợp âm mở [Dm9]lối tương lai\n' +
            '[Gm9]Chẳng cần nghĩ chuyện [C9sus4]đúng hay sai\n' +
            '[Fmaj7]Chỉ cần viết trọn [F7]khúc hát này',
        },
      ],
      melodyNotes: [
        { id: 'ns1', sectionId: 'sec-ns-chorus', midi: 70, startBeat: 0, durationBeats: 1.5, velocity: 0.86 },
        { id: 'ns2', sectionId: 'sec-ns-chorus', midi: 72, startBeat: 1.5, durationBeats: 0.5, velocity: 0.8 },
        { id: 'ns3', sectionId: 'sec-ns-chorus', midi: 74, startBeat: 2, durationBeats: 2, velocity: 0.9 },
        { id: 'ns4', sectionId: 'sec-ns-chorus', midi: 77, startBeat: 4, durationBeats: 1, velocity: 0.92 },
        { id: 'ns5', sectionId: 'sec-ns-chorus', midi: 76, startBeat: 5, durationBeats: 1, velocity: 0.86 },
        { id: 'ns6', sectionId: 'sec-ns-chorus', midi: 74, startBeat: 6, durationBeats: 2, velocity: 0.88 },
      ],
    },
    {
      id: 'draft-con-song-lac-ben-bo',
      title: 'Con Sóng Lạc Bến Bờ (Ballad Tự Sự · Tone Am)',
      keyRoot: 'A',
      scaleMode: 'minor',
      timeSignature: '4/4',
      mood: 'pop-ballad',
      bpm: 70,
      backingInstrument: 'piano-ballad',
      backingPattern: 'auto-song',
      sustainPedal: true,
      metronomeEnabled: false,
      drumPattern: 'ballad',
      melodyInstrument: 'piano',
      melodyMuted: false,
      melodyPlaybackMode: 'all',
      mutedMelodySectionIds: [],
      scaleSnap: true,
      updatedAt: now + 45_000,
      sections: [
        {
          id: 'sec-cslb-intro',
          kind: 'Intro',
          label: 'Intro — Piano Tự Sự (Tone Am · 4/4)',
          bars: 4,
          text: '[Dm7](Dạo Piano) [G]... [Cmaj7]... [Fmaj7]... [E7]... [Am]...',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'lofi-broken' },
            { symbol: 'Cmaj7', startBeat: 8, durationBeats: 2, arpPattern: 'arp-ballad-1' },
            { symbol: 'Fmaj7', startBeat: 10, durationBeats: 2, arpPattern: 'falling-arp' },
            { symbol: 'E7', startBeat: 12, durationBeats: 2, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 14, durationBeats: 2, arpPattern: 'falling-arp' },
          ],
        },
        {
          id: 'sec-cslb-v1',
          kind: 'Verse',
          label: 'Verse 1 — Đêm Khuya Nhìn Mưa Rơi',
          bars: 8,
          text:
            '[Dm7]Đêm khuya nhìn mưa rơi lặng lẽ bên hiên nhà [G]xưa\n' +
            '[C]Nhắm mắt nghe gió về qua khe cửa, [F]nỗi nhớ chưa phai\n' +
            '[Dm7]Chẳng trách ai đâu, chỉ thương đời [E7]mình\n' +
            '[Am]Lạc bước xa nhau, [A7]biết nói chi?',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'lofi-broken' },
            { symbol: 'F', startBeat: 12, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'lofi-broken' },
            { symbol: 'Am', startBeat: 24, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'A7', startBeat: 28, durationBeats: 4, arpPattern: 'pinch-plucked' },
          ],
        },
        {
          id: 'sec-cslb-pre',
          kind: 'Pre-Chorus',
          label: 'Verse 1B — Chuyện Mình Sâu Đậm',
          bars: 8,
          text:
            '[Dm7]Tôi vẫn biết trước ngày mai chẳng còn [G]chung một lối\n' +
            '[C]Chắc do hai ta lỡ [A7]nhịp thương\n' +
            '[Dm7]Chuyện mình sâu đậm đến [E7]thế…\n' +
            '[Am]Sao đành ôm trọn [E7]xót xa này',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'A7', startBeat: 12, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'Am', startBeat: 24, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'E7', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-cslb-v2',
          kind: 'Verse',
          label: 'Verse 2 — Hoàng Hôn Buông Rơi',
          bars: 8,
          text:
            '[Dm7]Hoàng hôn buông rơi, tan nhanh [G]theo làn mây\n' +
            '[C]Ánh mắt sâu buồn lặng yên trong [F]chiều gió lay\n' +
            '[Dm7]Biển rộng mênh mang, con [E7]nước dâng đầy\n' +
            '[Am]Cuốn trôi bao [A7]mộng...',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'lofi-broken' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'rising-arp' },
            { symbol: 'F', startBeat: 12, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-2' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'pinch-plucked' },
            { symbol: 'Am', startBeat: 24, durationBeats: 4, arpPattern: 'ballad-wave' },
            { symbol: 'A7', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-cslb-chorus-1',
          kind: 'Chorus',
          label: 'Điệp Khúc 1 — Đời Người Như Con Sóng',
          bars: 8,
          text:
            '[Dm7]Đời người như con sóng, nối tiếp, nối tiếp xô [G]vào đêm\n' +
            '[C]Lòng này còn thương nhớ, sao ta bước hết đoạn [F]đường xa?\n' +
            '[Dm7]Gửi lại cho nhau nụ cười đọng theo nuối [E7]tiếc một thời\n' +
            '[Am]Trôi vào đại dương [A7]lặng im',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'F', startBeat: 12, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'Am', startBeat: 24, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'A7', startBeat: 28, durationBeats: 4, arpPattern: 'rich-block' },
          ],
        },
        {
          id: 'sec-cslb-chorus-2',
          kind: 'Chorus',
          label: 'Điệp Khúc 2 — Con Đò Nhỏ Chênh Vênh',
          bars: 8,
          text:
            '[Dm7]Tôi trên con đò nhỏ chênh vênh gọi [G]gió khơi\n' +
            '[C]Đang trôi xa khỏi bến xưa ta [A7]đã từng\n' +
            '[Dm7]Chẳng biết ai đang cố [E7]quay về nơi\n' +
            '[Am]Tháng năm chưa [E7]tàn...',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'C', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'A7', startBeat: 12, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'arp-ballad-drive' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'arp-ballad-3' },
            { symbol: 'Am', startBeat: 24, durationBeats: 4, arpPattern: 'rich-block' },
            { symbol: 'E7', startBeat: 28, durationBeats: 4, arpPattern: 'falling-arp' },
          ],
        },
        {
          id: 'sec-cslb-outro',
          kind: 'Outro',
          label: 'Bridge & Outro — Con Đò Nhỏ Ngoài Khơi',
          bars: 8,
          text:
            '[Dm7]Ngoài khơi con sóng vẫn [G]mãi vỗ\n' +
            '[Cmaj7]Con đò nhỏ lạc [Fmaj7]trôi...\n' +
            '[Dm7]Về nơi tháng [E7]năm\n' +
            '[Am]Chưa tàn...',
          chordSchedule: [
            { symbol: 'Dm7', startBeat: 0, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'G', startBeat: 4, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Cmaj7', startBeat: 8, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Fmaj7', startBeat: 12, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'Dm7', startBeat: 16, durationBeats: 4, arpPattern: 'falling-arp' },
            { symbol: 'E7', startBeat: 20, durationBeats: 4, arpPattern: 'arp-ballad-1' },
            { symbol: 'Am', startBeat: 24, durationBeats: 8, arpPattern: 'falling-arp' },
          ],
        },
      ],
      melodyNotes: [
        // 1. Intro (4 bars = 16 beats — expressive piano intro in Tone Am)
        { id: 'cslbi-1', sectionId: 'sec-cslb-intro', midi: 69, startBeat: 0.0, durationBeats: 0.75, velocity: 0.75 },
        { id: 'cslbi-2', sectionId: 'sec-cslb-intro', midi: 72, startBeat: 0.75, durationBeats: 0.75, velocity: 0.76 },
        { id: 'cslbi-3', sectionId: 'sec-cslb-intro', midi: 74, startBeat: 1.5, durationBeats: 1.5, velocity: 0.79 },
        { id: 'cslbi-4', sectionId: 'sec-cslb-intro', midi: 76, startBeat: 3.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'cslbi-5', sectionId: 'sec-cslb-intro', midi: 71, startBeat: 4.0, durationBeats: 1.5, velocity: 0.77 },
        { id: 'cslbi-6', sectionId: 'sec-cslb-intro', midi: 67, startBeat: 5.5, durationBeats: 1.0, velocity: 0.74 },
        { id: 'cslbi-7', sectionId: 'sec-cslb-intro', midi: 69, startBeat: 6.5, durationBeats: 1.5, velocity: 0.76 },
        { id: 'cslbi-8', sectionId: 'sec-cslb-intro', midi: 72, startBeat: 8.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'cslbi-9', sectionId: 'sec-cslb-intro', midi: 76, startBeat: 9.0, durationBeats: 1.0, velocity: 0.81 },
        { id: 'cslbi-10', sectionId: 'sec-cslb-intro', midi: 74, startBeat: 10.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'cslbi-11', sectionId: 'sec-cslb-intro', midi: 72, startBeat: 11.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'cslbi-12', sectionId: 'sec-cslb-intro', midi: 71, startBeat: 12.0, durationBeats: 1.0, velocity: 0.76 },
        { id: 'cslbi-13', sectionId: 'sec-cslb-intro', midi: 68, startBeat: 13.0, durationBeats: 1.0, velocity: 0.73 },
        { id: 'cslbi-14', sectionId: 'sec-cslb-intro', midi: 69, startBeat: 14.0, durationBeats: 2.0, velocity: 0.76 },

        // 2. Verse 1 (8 bars = 32 beats)
        { id: 'cslbv1-1', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 0.0, durationBeats: 0.4, velocity: 0.74 },
        { id: 'cslbv1-2', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 0.4, durationBeats: 0.4, velocity: 0.74 },
        { id: 'cslbv1-3', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 0.8, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-4', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 1.2, durationBeats: 0.6, velocity: 0.78 },
        { id: 'cslbv1-5', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 1.8, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-6', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 2.2, durationBeats: 0.3, velocity: 0.73 },
        { id: 'cslbv1-7', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 2.5, durationBeats: 0.3, velocity: 0.73 },
        { id: 'cslbv1-8', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 2.8, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-9', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 3.2, durationBeats: 0.3, velocity: 0.76 },
        { id: 'cslbv1-10', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 3.5, durationBeats: 0.25, velocity: 0.74 },
        { id: 'cslbv1-11', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 3.75, durationBeats: 0.25, velocity: 0.74 },
        { id: 'cslbv1-12', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 4.0, durationBeats: 2.5, velocity: 0.77 },
        { id: 'cslbv1-13', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 8.0, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-14', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 8.4, durationBeats: 0.4, velocity: 0.77 },
        { id: 'cslbv1-15', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 8.8, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-16', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 9.2, durationBeats: 0.8, velocity: 0.74 },
        { id: 'cslbv1-17', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 10.0, durationBeats: 0.4, velocity: 0.74 },
        { id: 'cslbv1-18', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 10.4, durationBeats: 0.4, velocity: 0.75 },
        { id: 'cslbv1-19', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 10.8, durationBeats: 0.4, velocity: 0.77 },
        { id: 'cslbv1-20', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 11.2, durationBeats: 0.8, velocity: 0.74 },
        { id: 'cslbv1-21', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 12.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'cslbv1-22', sectionId: 'sec-cslb-v1', midi: 64, startBeat: 12.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'cslbv1-23', sectionId: 'sec-cslb-v1', midi: 62, startBeat: 13.0, durationBeats: 0.5, velocity: 0.72 },
        { id: 'cslbv1-24', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 13.5, durationBeats: 2.0, velocity: 0.77 },
        { id: 'cslbv1-25', sectionId: 'sec-cslb-v1', midi: 62, startBeat: 16.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'cslbv1-26', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 16.5, durationBeats: 0.5, velocity: 0.75 },
        { id: 'cslbv1-27', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 17.0, durationBeats: 0.5, velocity: 0.78 },
        { id: 'cslbv1-28', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 17.5, durationBeats: 1.0, velocity: 0.75 },
        { id: 'cslbv1-29', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 18.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'cslbv1-30', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 19.0, durationBeats: 0.5, velocity: 0.75 },
        { id: 'cslbv1-31', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 19.5, durationBeats: 0.5, velocity: 0.74 },
        { id: 'cslbv1-32', sectionId: 'sec-cslb-v1', midi: 68, startBeat: 20.0, durationBeats: 3.0, velocity: 0.77 },
        { id: 'cslbv1-33', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 24.0, durationBeats: 0.5, velocity: 0.77 },
        { id: 'cslbv1-34', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 24.5, durationBeats: 0.5, velocity: 0.75 },
        { id: 'cslbv1-35', sectionId: 'sec-cslb-v1', midi: 65, startBeat: 25.0, durationBeats: 0.5, velocity: 0.74 },
        { id: 'cslbv1-36', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 25.5, durationBeats: 2.0, velocity: 0.78 },
        { id: 'cslbv1-37', sectionId: 'sec-cslb-v1', midi: 69, startBeat: 28.0, durationBeats: 0.75, velocity: 0.78 },
        { id: 'cslbv1-38', sectionId: 'sec-cslb-v1', midi: 67, startBeat: 28.75, durationBeats: 0.75, velocity: 0.77 },
        { id: 'cslbv1-39', sectionId: 'sec-cslb-v1', midi: 73, startBeat: 29.5, durationBeats: 2.0, velocity: 0.80 },

        // 3. Verse 1B / Pre-Chorus (8 bars = 32 beats)
        { id: 'cslbp-1', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 0.0, durationBeats: 0.4, velocity: 0.82 },
        { id: 'cslbp-2', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 0.4, durationBeats: 0.4, velocity: 0.84 },
        { id: 'cslbp-3', sectionId: 'sec-cslb-pre', midi: 74, startBeat: 0.8, durationBeats: 0.4, velocity: 0.86 },
        { id: 'cslbp-4', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 1.2, durationBeats: 0.8, velocity: 0.84 },
        { id: 'cslbp-5', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 2.0, durationBeats: 0.4, velocity: 0.80 },
        { id: 'cslbp-6', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 2.4, durationBeats: 0.4, velocity: 0.78 },
        { id: 'cslbp-7', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 2.8, durationBeats: 0.4, velocity: 0.80 },
        { id: 'cslbp-8', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 3.2, durationBeats: 0.4, velocity: 0.84 },
        { id: 'cslbp-9', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 3.6, durationBeats: 0.4, velocity: 0.80 },
        { id: 'cslbp-10', sectionId: 'sec-cslb-pre', midi: 71, startBeat: 4.0, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbp-11', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 4.75, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbp-12', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 5.5, durationBeats: 2.0, velocity: 0.82 },
        { id: 'cslbp-13', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 8.0, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbp-14', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 8.75, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbp-15', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 9.5, durationBeats: 0.75, velocity: 0.80 },
        { id: 'cslbp-16', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 10.25, durationBeats: 0.75, velocity: 0.80 },
        { id: 'cslbp-17', sectionId: 'sec-cslb-pre', midi: 65, startBeat: 11.0, durationBeats: 1.0, velocity: 0.78 },
        { id: 'cslbp-18', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 12.0, durationBeats: 1.0, velocity: 0.82 },
        { id: 'cslbp-19', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 13.0, durationBeats: 2.5, velocity: 0.84 },
        { id: 'cslbp-20', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 16.0, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbp-21', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 16.75, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbp-22', sectionId: 'sec-cslb-pre', midi: 71, startBeat: 17.75, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbp-23', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 18.5, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbp-24', sectionId: 'sec-cslb-pre', midi: 74, startBeat: 19.25, durationBeats: 0.75, velocity: 0.86 },
        { id: 'cslbp-25', sectionId: 'sec-cslb-pre', midi: 71, startBeat: 20.0, durationBeats: 3.5, velocity: 0.86 },
        { id: 'cslbp-26', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 24.0, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbp-27', sectionId: 'sec-cslb-pre', midi: 67, startBeat: 24.75, durationBeats: 0.75, velocity: 0.80 },
        { id: 'cslbp-28', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 25.5, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbp-29', sectionId: 'sec-cslb-pre', midi: 72, startBeat: 26.25, durationBeats: 1.25, velocity: 0.86 },
        { id: 'cslbp-30', sectionId: 'sec-cslb-pre', midi: 74, startBeat: 28.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbp-31', sectionId: 'sec-cslb-pre', midi: 71, startBeat: 29.0, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbp-32', sectionId: 'sec-cslb-pre', midi: 69, startBeat: 30.0, durationBeats: 2.0, velocity: 0.84 },

        // 4. Verse 2 (8 bars = 32 beats)
        { id: 'cslbv2-1', sectionId: 'sec-cslb-v2', midi: 65, startBeat: 0.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'cslbv2-2', sectionId: 'sec-cslb-v2', midi: 64, startBeat: 0.5, durationBeats: 0.5, velocity: 0.78 },
        { id: 'cslbv2-3', sectionId: 'sec-cslb-v2', midi: 65, startBeat: 1.0, durationBeats: 1.0, velocity: 0.82 },
        { id: 'cslbv2-4', sectionId: 'sec-cslb-v2', midi: 67, startBeat: 2.0, durationBeats: 0.5, velocity: 0.80 },
        { id: 'cslbv2-5', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 2.5, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbv2-6', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 3.5, durationBeats: 0.5, velocity: 0.82 },
        { id: 'cslbv2-7', sectionId: 'sec-cslb-v2', midi: 67, startBeat: 4.0, durationBeats: 1.0, velocity: 0.82 },
        { id: 'cslbv2-8', sectionId: 'sec-cslb-v2', midi: 71, startBeat: 5.0, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbv2-9', sectionId: 'sec-cslb-v2', midi: 67, startBeat: 6.0, durationBeats: 2.0, velocity: 0.82 },
        { id: 'cslbv2-10', sectionId: 'sec-cslb-v2', midi: 67, startBeat: 8.0, durationBeats: 0.5, velocity: 0.82 },
        { id: 'cslbv2-11', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 8.5, durationBeats: 0.5, velocity: 0.84 },
        { id: 'cslbv2-12', sectionId: 'sec-cslb-v2', midi: 72, startBeat: 9.0, durationBeats: 0.75, velocity: 0.86 },
        { id: 'cslbv2-13', sectionId: 'sec-cslb-v2', midi: 71, startBeat: 9.75, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbv2-14', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 10.5, durationBeats: 0.75, velocity: 0.82 },
        { id: 'cslbv2-15', sectionId: 'sec-cslb-v2', midi: 67, startBeat: 11.25, durationBeats: 0.75, velocity: 0.80 },
        { id: 'cslbv2-16', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 12.0, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbv2-17', sectionId: 'sec-cslb-v2', midi: 72, startBeat: 13.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbv2-18', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 14.0, durationBeats: 2.0, velocity: 0.84 },
        { id: 'cslbv2-19', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 16.0, durationBeats: 0.5, velocity: 0.82 },
        { id: 'cslbv2-20', sectionId: 'sec-cslb-v2', midi: 74, startBeat: 16.5, durationBeats: 0.75, velocity: 0.86 },
        { id: 'cslbv2-21', sectionId: 'sec-cslb-v2', midi: 72, startBeat: 17.25, durationBeats: 0.75, velocity: 0.84 },
        { id: 'cslbv2-22', sectionId: 'sec-cslb-v2', midi: 74, startBeat: 18.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbv2-23', sectionId: 'sec-cslb-v2', midi: 72, startBeat: 19.0, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbv2-24', sectionId: 'sec-cslb-v2', midi: 71, startBeat: 20.0, durationBeats: 1.0, velocity: 0.84 },
        { id: 'cslbv2-25', sectionId: 'sec-cslb-v2', midi: 74, startBeat: 21.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbv2-26', sectionId: 'sec-cslb-v2', midi: 71, startBeat: 22.0, durationBeats: 2.0, velocity: 0.84 },
        { id: 'cslbv2-27', sectionId: 'sec-cslb-v2', midi: 72, startBeat: 24.0, durationBeats: 1.0, velocity: 0.86 },
        { id: 'cslbv2-28', sectionId: 'sec-cslb-v2', midi: 71, startBeat: 25.0, durationBeats: 1.5, velocity: 0.84 },
        { id: 'cslbv2-29', sectionId: 'sec-cslb-v2', midi: 74, startBeat: 26.5, durationBeats: 1.5, velocity: 0.86 },
        { id: 'cslbv2-30', sectionId: 'sec-cslb-v2', midi: 69, startBeat: 28.0, durationBeats: 3.5, velocity: 0.86 },

        // 5. Chorus 1 (8 bars = 32 beats — sweeping wave crest to F5)
        { id: 'cslbc1-1', sectionId: 'sec-cslb-chorus-1', midi: 69, startBeat: 0.0, durationBeats: 0.5, velocity: 0.89 },
        { id: 'cslbc1-2', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 0.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc1-3', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 1.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc1-4', sectionId: 'sec-cslb-chorus-1', midi: 77, startBeat: 1.5, durationBeats: 0.5, velocity: 0.95 },
        { id: 'cslbc1-5', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 2.0, durationBeats: 0.75, velocity: 0.92 },
        { id: 'cslbc1-6', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 2.75, durationBeats: 0.4, velocity: 0.89 },
        { id: 'cslbc1-7', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 3.15, durationBeats: 0.45, velocity: 0.92 },
        { id: 'cslbc1-8', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 3.6, durationBeats: 0.4, velocity: 0.89 },
        { id: 'cslbc1-9', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 4.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'cslbc1-10', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 5.0, durationBeats: 0.75, velocity: 0.89 },
        { id: 'cslbc1-11', sectionId: 'sec-cslb-chorus-1', midi: 71, startBeat: 5.75, durationBeats: 2.0, velocity: 0.89 },
        { id: 'cslbc1-12', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 8.0, durationBeats: 0.5, velocity: 0.89 },
        { id: 'cslbc1-13', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 8.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc1-14', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 9.0, durationBeats: 0.5, velocity: 0.94 },
        { id: 'cslbc1-15', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 9.5, durationBeats: 0.75, velocity: 0.89 },
        { id: 'cslbc1-16', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 10.25, durationBeats: 0.4, velocity: 0.87 },
        { id: 'cslbc1-17', sectionId: 'sec-cslb-chorus-1', midi: 71, startBeat: 10.65, durationBeats: 0.4, velocity: 0.87 },
        { id: 'cslbc1-18', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 11.05, durationBeats: 0.45, velocity: 0.89 },
        { id: 'cslbc1-19', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 11.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'cslbc1-20', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 12.0, durationBeats: 0.75, velocity: 0.89 },
        { id: 'cslbc1-21', sectionId: 'sec-cslb-chorus-1', midi: 69, startBeat: 12.75, durationBeats: 0.75, velocity: 0.87 },
        { id: 'cslbc1-22', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 13.5, durationBeats: 2.0, velocity: 0.92 },
        { id: 'cslbc1-23', sectionId: 'sec-cslb-chorus-1', midi: 69, startBeat: 16.0, durationBeats: 0.4, velocity: 0.87 },
        { id: 'cslbc1-24', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 16.4, durationBeats: 0.4, velocity: 0.89 },
        { id: 'cslbc1-25', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 16.8, durationBeats: 0.4, velocity: 0.92 },
        { id: 'cslbc1-26', sectionId: 'sec-cslb-chorus-1', midi: 77, startBeat: 17.2, durationBeats: 0.8, velocity: 0.95 },
        { id: 'cslbc1-27', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 18.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc1-28', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 18.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'cslbc1-29', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 19.0, durationBeats: 0.5, velocity: 0.87 },
        { id: 'cslbc1-30', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 19.5, durationBeats: 0.5, velocity: 0.89 },
        { id: 'cslbc1-31', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 20.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'cslbc1-32', sectionId: 'sec-cslb-chorus-1', midi: 74, startBeat: 21.0, durationBeats: 1.0, velocity: 0.89 },
        { id: 'cslbc1-33', sectionId: 'sec-cslb-chorus-1', midi: 71, startBeat: 22.0, durationBeats: 1.5, velocity: 0.87 },
        { id: 'cslbc1-34', sectionId: 'sec-cslb-chorus-1', midi: 69, startBeat: 24.0, durationBeats: 0.75, velocity: 0.87 },
        { id: 'cslbc1-35', sectionId: 'sec-cslb-chorus-1', midi: 72, startBeat: 24.75, durationBeats: 0.75, velocity: 0.89 },
        { id: 'cslbc1-36', sectionId: 'sec-cslb-chorus-1', midi: 71, startBeat: 25.5, durationBeats: 0.75, velocity: 0.87 },
        { id: 'cslbc1-37', sectionId: 'sec-cslb-chorus-1', midi: 69, startBeat: 26.25, durationBeats: 1.25, velocity: 0.87 },
        { id: 'cslbc1-38', sectionId: 'sec-cslb-chorus-1', midi: 73, startBeat: 28.0, durationBeats: 1.0, velocity: 0.89 },
        { id: 'cslbc1-39', sectionId: 'sec-cslb-chorus-1', midi: 76, startBeat: 29.0, durationBeats: 2.5, velocity: 0.92 },

        // 6. Chorus 2 (8 bars = 32 beats — soaring G5 crest before falling gently)
        { id: 'cslbc2-1', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 0.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-2', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 0.5, durationBeats: 0.5, velocity: 0.90 },
        { id: 'cslbc2-3', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 1.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-4', sectionId: 'sec-cslb-chorus-2', midi: 77, startBeat: 1.5, durationBeats: 0.5, velocity: 0.95 },
        { id: 'cslbc2-5', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 2.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'cslbc2-6', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 2.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-7', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 3.0, durationBeats: 0.5, velocity: 0.90 },
        { id: 'cslbc2-8', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 3.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-9', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 4.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'cslbc2-10', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 5.0, durationBeats: 2.5, velocity: 0.92 },
        { id: 'cslbc2-11', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 8.0, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-12', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 8.5, durationBeats: 0.5, velocity: 0.92 },
        { id: 'cslbc2-13', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 9.0, durationBeats: 0.5, velocity: 0.93 },
        { id: 'cslbc2-14', sectionId: 'sec-cslb-chorus-2', midi: 79, startBeat: 9.5, durationBeats: 0.75, velocity: 0.96 },
        { id: 'cslbc2-15', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 10.25, durationBeats: 0.5, velocity: 0.93 },
        { id: 'cslbc2-16', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 10.75, durationBeats: 0.6, velocity: 0.92 },
        { id: 'cslbc2-17', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 11.35, durationBeats: 0.65, velocity: 0.90 },
        { id: 'cslbc2-18', sectionId: 'sec-cslb-chorus-2', midi: 73, startBeat: 12.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'cslbc2-19', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 13.0, durationBeats: 2.5, velocity: 0.93 },
        { id: 'cslbc2-20', sectionId: 'sec-cslb-chorus-2', midi: 69, startBeat: 16.0, durationBeats: 0.65, velocity: 0.90 },
        { id: 'cslbc2-21', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 16.65, durationBeats: 0.65, velocity: 0.92 },
        { id: 'cslbc2-22', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 17.3, durationBeats: 0.7, velocity: 0.93 },
        { id: 'cslbc2-23', sectionId: 'sec-cslb-chorus-2', midi: 77, startBeat: 18.0, durationBeats: 1.0, velocity: 0.95 },
        { id: 'cslbc2-24', sectionId: 'sec-cslb-chorus-2', midi: 76, startBeat: 19.0, durationBeats: 1.0, velocity: 0.93 },
        { id: 'cslbc2-25', sectionId: 'sec-cslb-chorus-2', midi: 74, startBeat: 20.0, durationBeats: 1.0, velocity: 0.92 },
        { id: 'cslbc2-26', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 21.0, durationBeats: 1.0, velocity: 0.90 },
        { id: 'cslbc2-27', sectionId: 'sec-cslb-chorus-2', midi: 71, startBeat: 22.0, durationBeats: 1.5, velocity: 0.90 },
        { id: 'cslbc2-28', sectionId: 'sec-cslb-chorus-2', midi: 72, startBeat: 24.0, durationBeats: 1.25, velocity: 0.92 },
        { id: 'cslbc2-29', sectionId: 'sec-cslb-chorus-2', midi: 71, startBeat: 25.25, durationBeats: 1.25, velocity: 0.90 },
        { id: 'cslbc2-30', sectionId: 'sec-cslb-chorus-2', midi: 69, startBeat: 26.5, durationBeats: 1.5, velocity: 0.90 },
        { id: 'cslbc2-31', sectionId: 'sec-cslb-chorus-2', midi: 68, startBeat: 28.0, durationBeats: 3.5, velocity: 0.89 },

        // 7. Bridge & Outro (8 bars = 32 beats — fading ocean echo resolving on A4)
        { id: 'cslbo-1', sectionId: 'sec-cslb-outro', midi: 69, startBeat: 0.0, durationBeats: 0.75, velocity: 0.76 },
        { id: 'cslbo-2', sectionId: 'sec-cslb-outro', midi: 72, startBeat: 0.75, durationBeats: 0.75, velocity: 0.78 },
        { id: 'cslbo-3', sectionId: 'sec-cslb-outro', midi: 74, startBeat: 1.5, durationBeats: 1.25, velocity: 0.81 },
        { id: 'cslbo-4', sectionId: 'sec-cslb-outro', midi: 76, startBeat: 2.75, durationBeats: 1.25, velocity: 0.82 },
        { id: 'cslbo-5', sectionId: 'sec-cslb-outro', midi: 74, startBeat: 4.0, durationBeats: 1.5, velocity: 0.77 },
        { id: 'cslbo-6', sectionId: 'sec-cslb-outro', midi: 71, startBeat: 5.5, durationBeats: 2.0, velocity: 0.75 },
        { id: 'cslbo-7', sectionId: 'sec-cslb-outro', midi: 72, startBeat: 8.0, durationBeats: 0.75, velocity: 0.77 },
        { id: 'cslbo-8', sectionId: 'sec-cslb-outro', midi: 74, startBeat: 8.75, durationBeats: 0.75, velocity: 0.80 },
        { id: 'cslbo-9', sectionId: 'sec-cslb-outro', midi: 76, startBeat: 9.5, durationBeats: 1.25, velocity: 0.82 },
        { id: 'cslbo-10', sectionId: 'sec-cslb-outro', midi: 72, startBeat: 10.75, durationBeats: 1.25, velocity: 0.77 },
        { id: 'cslbo-11', sectionId: 'sec-cslb-outro', midi: 69, startBeat: 12.0, durationBeats: 3.5, velocity: 0.75 },
        { id: 'cslbo-12', sectionId: 'sec-cslb-outro', midi: 69, startBeat: 16.0, durationBeats: 1.0, velocity: 0.72 },
        { id: 'cslbo-13', sectionId: 'sec-cslb-outro', midi: 72, startBeat: 17.0, durationBeats: 1.5, velocity: 0.75 },
        { id: 'cslbo-14', sectionId: 'sec-cslb-outro', midi: 71, startBeat: 18.5, durationBeats: 1.5, velocity: 0.72 },
        { id: 'cslbo-15', sectionId: 'sec-cslb-outro', midi: 68, startBeat: 20.0, durationBeats: 3.5, velocity: 0.70 },
        { id: 'cslbo-16', sectionId: 'sec-cslb-outro', midi: 69, startBeat: 24.0, durationBeats: 2.0, velocity: 0.72 },
        { id: 'cslbo-17', sectionId: 'sec-cslb-outro', midi: 69, startBeat: 26.0, durationBeats: 6.0, velocity: 0.69 },
      ],
    },
  ];
}

export function createBlankDraft(index = 1): SketchpadDraft {
  return {
    id: `draft-custom-${Date.now()}-${index}`,
    title: `Ý Tưởng Nháp #${index}`,
    keyRoot: 'C',
    scaleMode: 'major',
    mood: 'pop-ballad',
    bpm: 76,
    backingInstrument: 'piano-ballad',
    backingPattern: 'auto-song',
    sustainPedal: true,
    metronomeEnabled: false,
    drumPattern: 'none',
    melodyInstrument: 'piano',
    melodyMuted: false,
    melodyPlaybackMode: 'all',
    mutedMelodySectionIds: [],
    scaleSnap: true,
    updatedAt: Date.now(),
    sections: [
      {
        id: `sec-blank-${Date.now()}`,
        kind: 'Verse',
        label: 'Verse 1',
        bars: 4,
        text: '[Cmaj7]Gõ lời bài hát tại [Am7]đây\n[Fmaj7]Chèn hợp âm bằng ngoặc [G7]vuông',
      },
    ],
    melodyNotes: [],
  };
}

export function createMidnightCafeLofiTrack(updatedAt = Date.now() - 90_000): SketchpadDraft {
  const secId = 'sec-lofi-cafe-1';
  const melody: MelodyNote[] = [
    { id: 'lf-1', sectionId: secId, midi: 69, startBeat: 0.5, durationBeats: 1.5, velocity: 0.65 },
    { id: 'lf-2', sectionId: secId, midi: 72, startBeat: 2.5, durationBeats: 1.0, velocity: 0.62 },
    { id: 'lf-3', sectionId: secId, midi: 71, startBeat: 4.0, durationBeats: 2.0, velocity: 0.66 },
    { id: 'lf-4', sectionId: secId, midi: 67, startBeat: 6.5, durationBeats: 1.5, velocity: 0.6 },
    { id: 'lf-5', sectionId: secId, midi: 69, startBeat: 8.5, durationBeats: 1.5, velocity: 0.64 },
    { id: 'lf-6', sectionId: secId, midi: 64, startBeat: 10.5, durationBeats: 1.5, velocity: 0.58 },
    { id: 'lf-7', sectionId: secId, midi: 67, startBeat: 12.0, durationBeats: 2.5, velocity: 0.62 },
    { id: 'lf-8', sectionId: secId, midi: 62, startBeat: 14.5, durationBeats: 1.5, velocity: 0.56 },
  ];
  return {
    id: 'lofi-midnight-cafe',
    title: 'Cà Phê Đêm 2AM (Lo-fi Rhodes)',
    keyRoot: 'C',
    scaleMode: 'major',
    mood: 'lofi-chill',
    bpm: 74,
    backingInstrument: 'rhodes',
    backingPattern: 'rich-block',
    sustainPedal: true,
    metronomeEnabled: false,
    drumPattern: 'lofi',
    melodyInstrument: 'piano',
    scaleSnap: true,
    sections: [
      {
        id: secId,
        kind: 'Verse',
        label: 'Lo-fi Chill Loop',
        bars: 4,
        text: '[Fmaj9]Hơi ấm tách cà phê [Em7]đêm khuya\n[Dm9]Ánh đèn vàng nhẹ rơi [Cmaj9]bên hiên',
      },
    ],
    melodyNotes: melody,
    updatedAt,
  };
}

export function getDraftStyleLabel(draft: SketchpadDraft): string {
  const style20 = RHYTHM_STYLE_META.find((r) => r.id === draft.drumPattern);
  if (style20) {
    return style20.label.replace(/^\d+[A-Za-z]?\.\s*/, '');
  }
  if (draft.backingInstrument === 'piano-ballad' && draft.drumPattern === 'ballad') {
    return 'Ballad Beat';
  }
  if (draft.backingInstrument === 'piano-ballad' && draft.drumPattern === 'none') {
    return 'Grand Piano';
  }
  switch (draft.mood) {
    case 'lofi-chill':
      return 'Lo-fi Chill';
    case 'neo-soul':
      return 'Neo-Soul';
    case 'rnb':
      return 'R&B';
    case 'acoustic':
      return 'Acoustic';
    case 'pop-ballad':
    default:
      return 'Ballad';
  }
}

export function resolvePairedInstrumentsForBacking(
  backingInstrument: BackingInstrumentId,
  currentMelody?: MelodyInstrumentId
): {
  backingInstrument: BackingInstrumentId;
  melodyInstrument: MelodyInstrumentId;
} {
  if (backingInstrument === 'guitar-strum') {
    return { backingInstrument: 'guitar-strum', melodyInstrument: 'guitar' };
  }
  if (backingInstrument === 'piano-ballad') {
    return { backingInstrument: 'piano-ballad', melodyInstrument: 'piano' };
  }
  return {
    backingInstrument: 'rhodes',
    melodyInstrument: currentMelody === 'synth' ? 'synth' : 'piano',
  };
}

export function resolvePairedInstrumentsForMelody(
  melodyInstrument: MelodyInstrumentId,
  currentBacking: BackingInstrumentId
): {
  backingInstrument: BackingInstrumentId;
  melodyInstrument: MelodyInstrumentId;
} {
  if (melodyInstrument === 'guitar') {
    return { backingInstrument: 'guitar-strum', melodyInstrument: 'guitar' };
  }
  if (melodyInstrument === 'piano') {
    return { backingInstrument: 'piano-ballad', melodyInstrument: 'piano' };
  }
  return { backingInstrument: currentBacking, melodyInstrument: 'synth' };
}

const STARTER_PLAYLIST_PRIORITY: Record<string, number> = {
  'draft-lang-le-sau-vai-em': 9,
  'draft-ben-suong-ky-uc': 8,
  'draft-con-song-lac-ben-bo': 7,
  'draft-mua-hoa-chua-kip-noi': 6,
  'draft-dem-pho-mua-piano': 4,
  'draft-mua-ban-cong': 3,
  'draft-anh-den-do-thi': 2,
  'lofi-midnight-cafe': 1,
};

export function buildProfilePlaylist(studioDrafts?: SketchpadDraft[]): SketchpadDraft[] {
  const starters = createStarterDrafts();
  const merged = new Map<string, SketchpadDraft>();

  for (const starter of starters) {
    merged.set(starter.id, starter);
  }
  if (Array.isArray(studioDrafts)) {
    for (const draft of studioDrafts) {
      if (draft && draft.id && Array.isArray(draft.sections) && draft.sections.length > 0) {
        merged.set(draft.id, draft);
      }
    }
  }
  if (!merged.has('lofi-midnight-cafe')) {
    const oldestUpdated = Array.from(merged.values()).reduce(
      (min, item) => Math.min(min, item.updatedAt || Date.now()),
      Date.now()
    );
    merged.set('lofi-midnight-cafe', createMidnightCafeLofiTrack(oldestUpdated - 30_000));
  }

  return Array.from(merged.values())
    .filter((d) => Array.isArray(d.sections) && d.sections.length > 0)
    .sort((a, b) => {
      const timeDiff = (b.updatedAt || 0) - (a.updatedAt || 0);
      if (Math.abs(timeDiff) > 500) {
        return timeDiff;
      }
      const priA = STARTER_PLAYLIST_PRIORITY[a.id] ?? 0;
      const priB = STARTER_PLAYLIST_PRIORITY[b.id] ?? 0;
      return priB - priA;
    });
}

export interface VoiceSlotState {
  lastEndTime: number;
}

/**
 * Picks a monophonic synth slot whose previous note has already finished before targetTime
 * (or grows/replaces a stale slot) so Tone.js StateTimeline never receives out-of-order times.
 */
export function pickMonotonicVoiceSlot(
  slots: readonly VoiceSlotState[],
  targetTime: number,
  maxVoices: number
): { index: number; action: 'reuse' | 'grow' | 'replace' } {
  const safeTarget = Number.isFinite(targetTime) ? targetTime : 0;
  let bestIdx = -1;
  let oldestEnd = Infinity;

  for (let i = 0; i < slots.length; i++) {
    const end = slots[i].lastEndTime;
    if (end <= safeTarget - 0.002 && end < oldestEnd) {
      oldestEnd = end;
      bestIdx = i;
    }
  }
  if (bestIdx >= 0) {
    return { index: bestIdx, action: 'reuse' };
  }
  if (slots.length < Math.max(1, maxVoices)) {
    return { index: slots.length, action: 'grow' };
  }

  let fallbackIdx = 0;
  let minEnd = slots[0]?.lastEndTime ?? 0;
  for (let i = 1; i < slots.length; i++) {
    if (slots[i].lastEndTime < minEnd) {
      minEnd = slots[i].lastEndTime;
      fallbackIdx = i;
    }
  }
  return { index: fallbackIdx, action: 'replace' };
}

/**
 * Sorts Tone.Part schedule entries chronologically and clamps loop times inside [0, loopEndSec).
 */
export function sanitizePartSchedule<T>(
  entries: ReadonlyArray<[number, T]>,
  loopEndSec: number,
  isLoop: boolean
): Array<[number, T]> {
  const maxTime = isLoop ? Math.max(0.001, loopEndSec - 0.002) : Infinity;
  return entries
    .filter(([t]) => Number.isFinite(t))
    .map(([t, payload]): [number, T] => [Math.max(0, Math.min(maxTime, t)), payload])
    .sort((a, b) => a[0] - b[0]);
}

function stableRecordString(record?: Record<string, string>): string {
  if (!record) return '{}';
  const keys = Object.keys(record).sort();
  return JSON.stringify(keys.map((k) => [k, record[k]]));
}

export function cloneSketchpadDraft(draft: SketchpadDraft): SketchpadDraft {
  return {
    ...draft,
    chordArpStyles: draft.chordArpStyles ? { ...draft.chordArpStyles } : undefined,
    mutedMelodySectionIds: draft.mutedMelodySectionIds
      ? [...draft.mutedMelodySectionIds]
      : undefined,
    sections: draft.sections.map((sec) => ({
      ...sec,
      chordSchedule: sec.chordSchedule
        ? sec.chordSchedule.map((item) => ({ ...item }))
        : undefined,
    })),
    melodyNotes: draft.melodyNotes.map((n) => ({ ...n })),
  };
}

export function summarizeDraftChanges(
  current: SketchpadDraft,
  saved: SketchpadDraft | undefined
): string[] {
  if (!saved || current.id !== saved.id) {
    return ['Bản nháp mới'];
  }
  const changes: string[] = [];

  if (current.title !== saved.title) {
    changes.push('Tên bài hát');
  }

  if (
    current.keyRoot !== saved.keyRoot ||
    current.scaleMode !== saved.scaleMode ||
    (current.timeSignature ?? '4/4') !== (saved.timeSignature ?? '4/4') ||
    current.scaleSnap !== saved.scaleSnap
  ) {
    changes.push('Tông & nhịp');
  }

  const curMutedIds = [...(current.mutedMelodySectionIds ?? [])].sort();
  const savedMutedIds = [...(saved.mutedMelodySectionIds ?? [])].sort();
  if (
    current.bpm !== saved.bpm ||
    current.mood !== saved.mood ||
    current.backingInstrument !== saved.backingInstrument ||
    (current.backingPattern ?? 'auto-song') !== (saved.backingPattern ?? 'auto-song') ||
    current.drumPattern !== saved.drumPattern ||
    current.melodyInstrument !== saved.melodyInstrument ||
    (current.sustainPedal ?? true) !== (saved.sustainPedal ?? true) ||
    (current.metronomeEnabled ?? false) !== (saved.metronomeEnabled ?? false) ||
    resolveMelodyPlaybackMode(current) !== resolveMelodyPlaybackMode(saved) ||
    JSON.stringify(curMutedIds) !== JSON.stringify(savedMutedIds) ||
    stableRecordString(current.chordArpStyles) !== stableRecordString(saved.chordArpStyles)
  ) {
    changes.push('Nhạc cụ, điệu & BPM');
  }

  const structureChanged =
    current.sections.length !== saved.sections.length ||
    current.sections.some(
      (sec, idx) =>
        sec.id !== saved.sections[idx]?.id ||
        sec.kind !== saved.sections[idx]?.kind ||
        sec.bars !== saved.sections[idx]?.bars
    );
  if (structureChanged) {
    changes.push('Cấu trúc đoạn nhạc');
  }

  const lyricsOrChordsChanged = current.sections.some((sec, idx) => {
    const base = saved.sections[idx];
    if (!base) return true;
    return (
      sec.label !== base.label ||
      sec.text !== base.text ||
      JSON.stringify(sec.chordSchedule ?? null) !== JSON.stringify(base.chordSchedule ?? null)
    );
  });
  if (lyricsOrChordsChanged) {
    changes.push('Lời & hợp âm');
  }

  if (JSON.stringify(current.melodyNotes) !== JSON.stringify(saved.melodyNotes)) {
    changes.push('Nốt giai điệu');
  }

  return changes;
}

export function hasDraftUnsavedChanges(
  current: SketchpadDraft,
  saved: SketchpadDraft | undefined
): boolean {
  return summarizeDraftChanges(current, saved).length > 0;
}

export interface SketchpadDraftVersion {
  id: string;
  draftId: string;
  versionNumber: number;
  savedAt: number;
  note: string;
  changeTags: string[];
  snapshot: SketchpadDraft;
}

export function buildDraftVersionEntry(
  draft: SketchpadDraft,
  existingVersions: SketchpadDraftVersion[],
  changeTags: string[] = [],
  customNote?: string
): SketchpadDraftVersion {
  const maxVersion = existingVersions.reduce(
    (max, item) => (item.versionNumber > max ? item.versionNumber : max),
    0
  );
  const versionNumber = maxVersion + 1;
  const savedAt = Date.now();
  const trimmedNote = customNote?.trim();
  const defaultNote =
    changeTags.length > 0
      ? `Sửa: ${changeTags.join(' · ')}`
      : versionNumber === 1
      ? 'Bản lưu gốc'
      : `Phiên bản lưu v${versionNumber}`;

  return {
    id: `${draft.id}::v${versionNumber}-${savedAt}-${Math.random().toString(36).slice(2, 6)}`,
    draftId: draft.id,
    versionNumber,
    savedAt,
    note: trimmedNote || defaultNote,
    changeTags: [...changeTags],
    snapshot: cloneSketchpadDraft({ ...draft, updatedAt: savedAt }),
  };
}

export function restoreDraftFromVersion(
  version: SketchpadDraftVersion
): SketchpadDraft {
  return cloneSketchpadDraft(version.snapshot);
}

export interface StudioChannelVolumes {
  backing: number;
  drums: number;
  melody: number;
  metronome: number;
}

export const DEFAULT_STUDIO_CHANNEL_VOLUMES: StudioChannelVolumes = {
  backing: 1,
  drums: 1,
  melody: 1,
  metronome: 1,
};

/**
 * Computes smoothed BPM from consecutive tap timestamps while discarding stale pauses.
 */
export function computeTapTempoBpm(
  prevTapsMs: number[],
  tapMs: number,
  maxGapMs = 2200
): { nextTaps: number[]; bpm: number | null } {
  const last = prevTapsMs[prevTapsMs.length - 1];
  const base =
    typeof last === 'number' && tapMs - last <= maxGapMs && tapMs > last
      ? prevTapsMs
      : [];
  const nextTaps = [...base, tapMs].slice(-8);
  if (nextTaps.length < 2) {
    return { nextTaps, bpm: null };
  }
  let sumIntervals = 0;
  for (let i = 1; i < nextTaps.length; i += 1) {
    sumIntervals += nextTaps[i] - nextTaps[i - 1];
  }
  const avgIntervalMs = sumIntervals / (nextTaps.length - 1);
  if (!Number.isFinite(avgIntervalMs) || avgIntervalMs <= 0) {
    return { nextTaps: [tapMs], bpm: null };
  }
  const rawBpm = Math.round(60000 / avgIntervalMs);
  const bpm = Math.max(55, Math.min(155, rawBpm));
  return { nextTaps, bpm };
}

interface ExportedDraftEnvelope {
  format: 'lyric-groove-sketchpad';
  version: 1;
  exportedAt: string;
  draft: SketchpadDraft;
}

export function serializeDraftToJson(draft: SketchpadDraft): string {
  const envelope: ExportedDraftEnvelope = {
    format: 'lyric-groove-sketchpad',
    version: 1,
    exportedAt: new Date().toISOString(),
    draft: cloneSketchpadDraft(draft),
  };
  return JSON.stringify(envelope, null, 2);
}

/**
 * Parses and sanitizes an imported Sketchpad JSON file (wrapped envelope or raw draft).
 * Assigns a fresh unique id so existing drafts in IndexedDB are never overwritten.
 */
export function parseImportedDraftJson(rawText: string): SketchpadDraft {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('File JSON không hợp lệ hoặc bị lỗi cú pháp.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Nội dung file JSON không đúng định dạng dự án.');
  }

  const record = parsed as Record<string, unknown>;
  const candidate =
    record.format === 'lyric-groove-sketchpad' &&
    record.draft &&
    typeof record.draft === 'object'
      ? (record.draft as Partial<SketchpadDraft>)
      : (record as Partial<SketchpadDraft>);

  if (!Array.isArray(candidate.sections) || candidate.sections.length === 0) {
    throw new Error('File JSON thiếu danh sách đoạn nhạc (sections).');
  }

  const validSections: SongSection[] = candidate.sections
    .filter((s): s is SongSection => Boolean(s && typeof s === 'object'))
    .map((s, idx) => {
      const rawBars = Number(s.bars);
      const safeBars: 2 | 4 | 8 = rawBars === 2 ? 2 : rawBars === 8 ? 8 : 4;
      return {
        ...s,
        id:
          typeof s.id === 'string' && s.id.trim()
            ? s.id.trim()
            : `sec-import-${idx + 1}`,
        label:
          typeof s.label === 'string' && s.label.trim()
            ? s.label.trim()
            : `Đoạn ${idx + 1}`,
        bars: safeBars,
        text: typeof s.text === 'string' ? s.text : '',
      };
    });

  if (validSections.length === 0) {
    throw new Error('Không tìm thấy đoạn nhạc hợp lệ trong file JSON.');
  }

  const fallback = createBlankDraft(1);
  const clampedBpm = Math.max(
    55,
    Math.min(155, Math.round(Number(candidate.bpm) || fallback.bpm))
  );
  const sectionIds = new Set(validSections.map((s) => s.id));
  const validNotes: MelodyNote[] = Array.isArray(candidate.melodyNotes)
    ? candidate.melodyNotes
        .filter(
          (n): n is MelodyNote =>
            Boolean(n && typeof n === 'object' && typeof n.midi === 'number')
        )
        .map((n, idx) => ({
          ...n,
          id:
            typeof n.id === 'string' && n.id.trim()
              ? n.id.trim()
              : `note-import-${idx + 1}`,
          sectionId: sectionIds.has(n.sectionId)
            ? n.sectionId
            : validSections[0].id,
          midi: Math.max(PIANO_MIN_MIDI, Math.min(PIANO_MAX_MIDI, Math.round(n.midi))),
          startBeat: Math.max(0, Number(n.startBeat) || 0),
          durationBeats: Math.max(0.125, Number(n.durationBeats) || 0.5),
          velocity: Math.max(0.1, Math.min(1, Number(n.velocity) || 0.78)),
        }))
    : [];

  const freshId = `draft-import-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;

  return cloneSketchpadDraft({
    ...fallback,
    ...candidate,
    id: freshId,
    title:
      typeof candidate.title === 'string' && candidate.title.trim()
        ? candidate.title.trim()
        : fallback.title,
    keyRoot: normalizeKeyRoot(
      typeof candidate.keyRoot === 'string' ? candidate.keyRoot : fallback.keyRoot
    ),
    scaleMode: candidate.scaleMode === 'minor' ? 'minor' : 'major',
    bpm: clampedBpm,
    sections: validSections,
    melodyNotes: validNotes,
    updatedAt: Date.now(),
  });
}

/**
 * Extracts a single section into a standalone draft for fast .WAV preview export.
 */
export function buildSingleSectionWavDraft(
  draft: SketchpadDraft,
  sectionId: string
): SketchpadDraft {
  const targetSection =
    draft.sections.find((s) => s.id === sectionId) ?? draft.sections[0];
  if (!targetSection) {
    return cloneSketchpadDraft(draft);
  }
  const cloned = cloneSketchpadDraft(draft);
  const clonedSection =
    cloned.sections.find((s) => s.id === targetSection.id) ?? cloned.sections[0];
  const filteredNotes = cloned.melodyNotes.filter(
    (n) => n.sectionId === clonedSection.id
  );
  return {
    ...cloned,
    sections: [clonedSection],
    melodyNotes: filteredNotes,
  };
}

export type BalladDrumStage = 'silent' | 'pulse' | 'build' | 'full' | 'climax' | 'fade';

export interface SectionDynamicProfile {
  backingScale: number;
  melodyScale: number;
  stringsVel: number;
  softBassVel: number;
  drumStage: BalladDrumStage;
}

/**
 * Computes expressive V-Pop studio ballad dynamics for a song section and position.
 * Keeps Intro/Verse 1 intimate, builds Pre-Chorus/Bridge, blooms Chorus/climax, and fades Outro.
 */
export function computeSectionDynamicProfile(params: {
  kind: SectionKind;
  sectionIndex: number;
  totalSections: number;
  verseOccurrence: number;
  chorusOccurrence: number;
  totalChoruses: number;
  localBeatRatio: number;
}): SectionDynamicProfile {
  const ratio = Math.max(0, Math.min(1, Number.isFinite(params.localBeatRatio) ? params.localBeatRatio : 0));

  switch (params.kind) {
    case 'Intro':
      return {
        backingScale: 0.78,
        melodyScale: 0.92,
        stringsVel: ratio >= 0.5 ? 0.2 : 0,
        softBassVel: 0,
        drumStage: 'silent',
      };
    case 'Verse':
      if (params.verseOccurrence <= 1) {
        return {
          backingScale: ratio >= 0.5 ? 0.8 : 0.74,
          melodyScale: 0.9,
          stringsVel: ratio >= 0.5 ? 0.18 : 0,
          softBassVel: ratio >= 0.5 ? 0.24 : 0,
          drumStage: ratio >= 0.5 ? 'pulse' : 'silent',
        };
      }
      return {
        backingScale: 0.86,
        melodyScale: 0.95,
        stringsVel: 0.26,
        softBassVel: 0.3,
        drumStage: 'pulse',
      };
    case 'Pre-Chorus':
      return {
        backingScale: 0.92 + ratio * 0.08,
        melodyScale: 0.99,
        stringsVel: 0.34,
        softBassVel: 0.33,
        drumStage: 'build',
      };
    case 'Interlude':
      return {
        backingScale: 0.9,
        melodyScale: 0.96,
        stringsVel: 0.3,
        softBassVel: 0.28,
        drumStage: 'pulse',
      };
    case 'Bridge':
      return {
        backingScale: 0.98 + ratio * 0.1,
        melodyScale: 1.05,
        stringsVel: 0.4,
        softBassVel: 0.36,
        drumStage: ratio >= 0.5 ? 'full' : 'build',
      };
    case 'Chorus': {
      const isClimax =
        params.chorusOccurrence >= 3 ||
        (params.totalChoruses >= 2 && params.chorusOccurrence === params.totalChoruses);
      if (isClimax) {
        return {
          backingScale: 1.12,
          melodyScale: 1.1,
          stringsVel: 0.48,
          softBassVel: 0.4,
          drumStage: 'climax',
        };
      }
      return {
        backingScale: 1.04,
        melodyScale: 1.05,
        stringsVel: 0.41,
        softBassVel: 0.36,
        drumStage: 'full',
      };
    }
    case 'Outro':
    default:
      return {
        backingScale: ratio >= 0.7 ? 0.64 : 0.74,
        melodyScale: ratio >= 0.7 ? 0.82 : 0.88,
        stringsVel: ratio >= 0.75 ? 0 : 0.22,
        softBassVel: 0,
        drumStage: 'silent',
      };
  }
}

/**
 * Deterministic subtle musical timing offset (rubato / human phrasing).
 * Always 0 on bar-1 downbeat (startBeat === 0) and strictly non-negative.
 */
export function computeMusicalHumanizeOffsetSec(
  noteIndex: number,
  startBeat: number,
  isMelody: boolean
): number {
  if (!Number.isFinite(startBeat) || Math.abs(startBeat) < 0.0001) return 0;
  const maxOffset = isMelody ? 0.011 : 0.007;
  const seed = noteIndex * 1.6180339 + startBeat * 0.73;
  const normalized = (Math.sin(seed) + 1) * 0.5;
  return Number((normalized * maxOffset).toFixed(4));
}



