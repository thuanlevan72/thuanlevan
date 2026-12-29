import type { AppRoute } from './portfolioLogic.ts';

export type SpotlightItemKind = 'route' | 'game' | 'action';

export interface SpotlightItem {
  id: string;
  kind: SpotlightItemKind;
  title: string;
  subtitle: string;
  keywords: string;
  route?: AppRoute;
  sectionId?: string;
  gameKey?: string;
  playSlug?: string;
  actionId?: 'toggle_theme' | 'toggle_locale' | 'toggle_audio' | 'check_update' | 'open_contact';
}

export function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export const SPOTLIGHT_ITEMS: readonly SpotlightItem[] = [
  // Routes
  { id: 'rt-profile', kind: 'route', title: 'Hồ Sơ / Portfolio', subtitle: 'Trang chủ 3 phong cách thiết kế & kiến trúc .NET', keywords: 'home profile portfolio ho so trang chu', route: 'profile', sectionId: 'overview' },
  { id: 'rt-cv', kind: 'route', title: 'CV PDF Song Ngữ', subtitle: 'Xem trước, copy văn bản & xuất PDF A4', keywords: 'cv resume pdf tuyen dung hr download', route: 'cv' },
  { id: 'rt-gallery', kind: 'route', title: 'Triển Lãm Ảnh', subtitle: 'Thư viện nghệ thuật & hậu trường kỹ thuật', keywords: 'gallery trien lam anh hinh photo', route: 'gallery' },
  { id: 'rt-studio', kind: 'route', title: 'Phòng Sáng Tác Nhạc', subtitle: 'Lyric & Groove Sketchpad · Piano & Guitar', keywords: 'studio nhac sang tac lyric piano guitar', route: 'studio' },
  { id: 'rt-chronos', kind: 'route', title: 'ChronosFlow OS', subtitle: 'Lịch Smart Time-Blocking, Kanban & Deep Work', keywords: 'chronos lich calendar time block todo kanban', route: 'chronos' },
  { id: 'rt-finance', kind: 'route', title: 'Quản Lý Tài Chính', subtitle: 'Ghi nhanh 3s, Ngân sách 50/30/20, Đa ví, Nợ & Mục tiêu', keywords: 'tai chinh finance tien chi tieu vi ngan sach thu chi', route: 'finance' },
  { id: 'rt-game', kind: 'route', title: 'Kho Game (14 Trò)', subtitle: 'Board game Online, Bài dân gian, Farm, TD, Tech', keywords: 'game hub kho tro choi play', route: 'game' },
  { id: 'rt-cloud', kind: 'route', title: 'Thung Lũng Mây (Full Screen)', subtitle: 'Mở trực tiếp nông trại 2.5D toàn màn hình', keywords: 'thung lung may cloud valley farm nong trai', route: 'cloud_valley' },

  // All 14 playable games
  { id: 'gm-xiangqi', kind: 'game', title: 'Cờ Tướng Online & AI', subtitle: '10 Cấp AI · Blitz/Rapid · Cờ Thế · WebSocket', keywords: 'co tuong xiangqi chinese chess online co the', gameKey: 'xiangqi', playSlug: 'xiangqi' },
  { id: 'gm-chess', kind: 'game', title: 'Cờ Vua Online & AI', subtitle: 'Chuẩn FIDE · 10 Cấp AI · Cờ Thế · WebSocket', keywords: 'co vua chess fide online', gameKey: 'chess', playSlug: 'chess' },
  { id: 'gm-go', kind: 'game', title: 'Cờ Vây (Go / Baduk)', subtitle: '9×9/13×13/19×19 · Đánh dấu quân chết · Online', keywords: 'co vay go baduk weiqi online', gameKey: 'go', playSlug: 'go' },
  { id: 'gm-tien-len', kind: 'game', title: 'Tiến Lên Nam & Bắc', subtitle: 'Đủ 2 luật TLMN & TLMB · Xu cược · Phòng 2–4P', keywords: 'tien len tlmn tlmb bai danh bai card', gameKey: 'tien_len', playSlug: 'tienlen' },
  { id: 'gm-phom', kind: 'game', title: 'Phỏm (Tá Lả) Online', subtitle: '4 Vòng chuẩn luật · Ù 9 lá · Xu cược · Online', keywords: 'phom ta la bai card online', gameKey: 'phom', playSlug: 'phom' },
  { id: 'gm-cloud-valley', kind: 'game', title: 'Thung Lũng Mây', subtitle: '2.5D Cozy Farm Sim · BGM · 5 Sao', keywords: 'thung lung may farm nong trai cozy', gameKey: 'cloud_valley', playSlug: 'cloudvalley' },
  { id: 'gm-prism-td', kind: 'game', title: 'Thủ Thành Pháo Đài', subtitle: '28 Súng · Deck Gợi ý · Kỹ năng EMP chủ động', keywords: 'thu thanh phao dai prism td tower defense', gameKey: 'prism_td', playSlug: 'prism' },
  { id: 'gm-cat-finder', kind: 'game', title: 'Tìm Mèo & Đồ Xinh', subtitle: '5 Màn · Khó ×5–×20 · Tìm tự do', keywords: 'tim meo do xinh cat finder hidden object', gameKey: 'cat_finder', playSlug: 'cat' },
  { id: 'gm-anomaly', kind: 'game', title: 'Kiểm Duyệt Hồ Sơ', subtitle: '12 Ngày · 60 Hồ sơ · Đèn UV & Đối chất', keywords: 'kiem duyet ho so anomaly papers please uv', gameKey: 'anomaly', playSlug: 'anomaly' },
  { id: 'gm-thanh-minh', kind: 'game', title: 'Thanh Minh: Học Viện Cô Sơn', subtitle: '2.5D Kinh dị tâm lý · 4 Hồi · 4 Kết cục', keywords: 'thanh minh co son horror kinh di 2.5d', gameKey: 'thanh_minh', playSlug: 'thanhminh' },
  { id: 'gm-asmr', kind: 'game', title: 'Sắp Xếp Góc Nhỏ ASMR', subtitle: '6 Góc OCD · Chế độ Ẩn khung · Mưa ASMR', keywords: 'sap xep goc nho asmr ocd organizer', gameKey: 'asmr_organizer', playSlug: 'asmr' },
  { id: 'gm-fe', kind: 'game', title: 'Học Viện FE 5-in-1', subtitle: '21 nhiệm vụ · DOM Sniper · Flex/Grid · Event Loop', keywords: 'hoc vien fe frontend css dom react', gameKey: 'fe_academy', playSlug: 'fe' },
  { id: 'gm-arch', kind: 'game', title: 'Thiết Kế Kiến Trúc', subtitle: '24 Màn · Ngân sách thực chiến · SRE War-Room', keywords: 'thiet ke kien truc traffic router system design', gameKey: 'traffic_router', playSlug: 'traffic' },
  { id: 'gm-linux', kind: 'game', title: 'Ubuntu CLI Production', subtitle: '20 Sự cố Linux / Docker / K8s / Terraform', keywords: 'ubuntu cli linux hacker terminal devops docker', gameKey: 'linux_hacker', playSlug: 'linux' },

  // Quick Actions
  { id: 'act-theme', kind: 'action', title: 'Đổi giao diện Sáng / Tối', subtitle: 'Chuyển Light Mode ↔ Dark Mode Liquid Glass', keywords: 'theme dark light sang toi giao dien', actionId: 'toggle_theme' },
  { id: 'act-locale', kind: 'action', title: 'Chuyển ngôn ngữ VI / EN', subtitle: 'Đổi nhanh tiếng Việt / English cho Portfolio & CV', keywords: 'language locale vietnamese english vi en song ngu', actionId: 'toggle_locale' },
  { id: 'act-audio', kind: 'action', title: 'Tắt / Bật Âm Thanh Tổng', subtitle: 'Master Mute điều khiển nhạc nền Lo-fi', keywords: 'audio sound mute unmute am thanh nhac tat', actionId: 'toggle_audio' },
  { id: 'act-update', kind: 'action', title: 'Kiểm tra Cập Nhật Web', subtitle: 'So sánh build mới nhất & làm mới PWA', keywords: 'update refresh cap nhat phien ban pwa', actionId: 'check_update' },
  { id: 'act-contact', kind: 'action', title: 'Kết Nối / Liên Hệ', subtitle: 'Mở phần thông tin liên hệ với Thuận Lê', keywords: 'contact ket noi lien he email zalo github', actionId: 'open_contact' },
];

export function filterSpotlightItems(
  query: string,
  items: readonly SpotlightItem[] = SPOTLIGHT_ITEMS
): SpotlightItem[] {
  const q = normalizeSearchText(query);
  if (!q) return [...items];
  const tokens = q.split(/\s+/).filter(Boolean);
  return items.filter((item) => {
    const haystack = normalizeSearchText(`${item.title} ${item.subtitle} ${item.keywords}`);
    return tokens.every((tok) => haystack.includes(tok));
  });
}
