export interface ReleaseNoteEntry {
  version: string;
  date: string;
  title: string;
  highlights: readonly string[];
}

export const APP_RELEASE_NOTES: readonly ReleaseNoteEntry[] = [
  {
    version: 'v2.6.0',
    date: '29/12/2026',
    title: 'Tối Ưu Hiệu Năng, Chống Lag Treo Tab & Cuộn 60fps',
    highlights: [
      'Tối ưu GPU Liquid Glass: giữ blur nhẹ trên chrome nổi, gỡ blur/mask đắt trên card cuộn.',
      'Chuyển tab mượt tức thì bằng React startTransition & cache scroll height qua ResizeObserver.',
      'Cờ Vây render theo nhu cầu (on-demand rAF); Cờ Tướng & Cờ Vua tách riêng đồng hồ BoardElapsedClock.',
      'Đóng băng animation/timer khi ẩn tab & tự ngắt kết nối WebAudio node sau khi phát.',
      'Giảm 49.8% gói PixelFX cờ, subset font PDF -71%, xóa 7.75 MB rác, thêm gzip + rate-limit server.',
      'ChronosFlow hỗ trợ Offline Sync Queue; Lightbox hỗ trợ pinch-zoom & vuốt xuống để đóng.',
    ],
  },
  {
    version: 'v2.5.0',
    date: '29/12/2026',
    title: 'Nâng Cấp Toàn Diện Trải Nghiệm Mobile',
    highlights: [
      'Thanh điều hướng đáy nổi Liquid Glass 6 nút (ẩn trên desktop/xoay ngang chơi game).',
      'Header mobile gọn 1 hàng; chuyển VI/EN, Cập Nhật & Kết Nối vào menu drawer.',
      'Modal Sảnh Online & Hồ Sơ dạng bottom sheet có thanh kéo; chống auto-zoom iOS Safari.',
      'Game Hub 2 tầng cuộn ngang 14 game; dải tab ngang 8 mục trên ChronosFlow.',
    ],
  },
  {
    version: 'v2.4.0',
    date: '29/12/2026',
    title: 'Spotlight Ctrl+K, Song Ngữ VI/EN, Telemetry & WebP',
    highlights: [
      'Dynamic SEO & thẻ mời phòng game; tìm kiếm nhanh Spotlight hỗ trợ tiếng Việt không dấu.',
      'Nút tắt/bật âm thanh tổng (Master Mute), chuyển ngôn ngữ VI/EN & thanh Telemetry trực tiếp.',
      'Sảnh Online tập trung 5 game; sao lưu/khôi phục toàn bộ save game JSON.',
      'Chuyển ảnh game sang WebP (-85.5%), nén favicon.ico (-99.1%) và tách vendor chunks.',
    ],
  },
  {
    version: 'v2.3.0',
    date: '29/12/2026',
    title: 'Nâng Cấp Toàn Bộ 14 Game & Hệ Thống Meta',
    highlights: [
      'Thêm ELO, chuỗi thắng, hạ AI 1–10 cho 3 game cờ; Xu bài cho Tiến Lên & Phỏm; sao ASMR.',
      'Cờ Vây thêm tính đất, Atari & AI alpha-beta; Cờ Tướng/Vua thêm gợi ý Worker, đồng hồ Blitz/Rapid & 5 thế cờ.',
      'Nâng cấp trải nghiệm Thủ Thành Pháo Đài (EMP), Thung Lũng Mây, Thanh Minh 2.5D, Ubuntu CLI & Học Viện FE.',
    ],
  },
];
