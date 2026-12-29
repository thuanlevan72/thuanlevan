# Nhật Ký Cập Nhật (Changelog)

Mọi thay đổi quan trọng của nền tảng **Thuận Lê — Backend .NET Engineer & Interactive Multi-App Platform** được ghi lại tại đây.

---

## v2.6.0 — 29/12/2026
**Tối Ưu Hiệu Năng, Chống Lag Treo Tab & Cuộn 60fps**

### Cuộn & Chuyển Tab Siêu Mượt (`78179f2`)
- **Tối ưu GPU Liquid Glass**: Giữ `backdrop-filter` thật ở bán kính nhẹ (`12–16px` desktop, `10–12px` mobile) **chỉ trên chrome nổi** (sticky header/footer, bottom nav, Lo-fi player, modal). Gỡ live `backdrop-filter` và `::after { mask-composite: exclude }` trên các card/pill cuộn (`.soft-card`, `.ux-surface-card`, `.ux-liquid-glass`, `.ux-liquid-pill`), thay bằng nền kính bán trong suốt + `border` + `box-shadow: inset`.
- **Gỡ `backdrop-blur-xs`** khỏi từng ô lịch trong `PlannerTimelineView` để giảm overdraw trong ChronosFlow.
- **Chuyển route tức thì**: Gỡ `document.startViewTransition(...)` và `scroll-smooth` toàn cục; dùng React `startTransition` + `window.scrollTo({ top: 0, behavior: 'instant' })`; rút gọn `.ux-page-enter` còn fade `160ms`.
- **Giải phóng GPU VRAM**: Đặt `will-change: auto` trên `.ux-reveal-visible` sau khi section hiện xong.
- **Chống forced layout reflow khi scroll**: Cache `maxScroll` qua `ResizeObserver` trên `document.body` trong `TopBarAndHeader.tsx`.
- **Mở `/studio` tức thì**: Hoãn `warmConcertGrandSamples()` & `warmAcousticGuitarSamples()` (67 file MP3) sang `requestIdleCallback` (fallback `setTimeout` 900ms); tạm dừng `drawSpectrum` khi ẩn tab.

### Chống Lag Khi Treo Tab Lâu (`897559c`)
- **Cờ Vây (`GoGameSection.tsx`)**: Chuyển sang render theo nhu cầu (**on-demand rAF**), thay `getBoundingClientRect()` 60 lần/giây bằng `ResizeObserver`, chỉ cập nhật mảng particle/shockwave khi khác rỗng.
- **Cờ Tướng & Cờ Vua**: Tách `<BoardElapsedClock />` (`React.memo`, lưu thời gian vào `elapsedRef`) để tick mỗi giây không còn re-render toàn cây 3.000+ dòng; bỏ qua `setOfflineClocksMs` khi `document.hidden`.
- **Đóng băng nền khi ẩn tab**: Đồng bộ `html[data-tab-hidden="true/false"]` trong `src/main.tsx` để tạm dừng toàn bộ CSS infinite animation; tách layer GPU cho `.ux-aurora-orb` (`will-change: transform`); thêm `contain: layout style` cho `.soft-card`.
- **Dừng hẳn rAF & timer ngầm khi ẩn tab**: Áp dụng cho `CloudValley`, `ThanhMinh`, `TrafficRouter`, `LiveSystemTelemetryBar`, Service Worker `registration.update()`, và chỉ chạy `heartbeatLock` (`localStorage` mỗi 2s) trong `useOnlineBoardMatch` khi **bật Online** và tab đang hiện.
- **Sửa `useEffect` thiếu dependency array** trong `PianoRollCanvas.tsx` và `SongTimelinePlayer.tsx` (tách `resize` listener ổn định + playback rAF loop có pause/resume theo `visibilitychange`).
- **Dọn node WebAudio**: Thêm tiện ích `src/utils/audioCleanup.ts` (`bindAutoDisconnect`) tự `.disconnect()` oscillator/buffer/gain/filter sau `onended` trong `cloudValleyAudio.ts`, `catFinderAudio.ts` và `thanhMinhAudio.ts`.

### Tối Ưu Bundle, Font, Bảo Mật Backend & CI (`0b0acd7`)
- **Tách `boardPixelFxEngine.ts` cho Cờ Tướng & Cờ Vua** (`99` hiệu ứng dùng trong bàn cờ thay vì tải trọn `246` hiệu ứng): giảm chunk từ `1,113.67 kB` (gzip `440.73 kB`) xuống **`558.83 kB`** (gzip **`221.46 kB`**) — **`-49.8%`**.
- **Subset font xuất CV PDF** (`fontTools`, giữ đủ 180/180 content glyph tiếng Việt & Latin):
  - `public/fonts/DejaVuSans.ttf`: `741.9 KB` → **`213.5 KB`** (`-71.2%`)
  - `public/fonts/DejaVuSans-Bold.ttf`: `692.3 KB` → **`201.2 KB`** (`-70.9%`)
- **Dọn tài nguyên thừa**: Xóa `public/assets/aistudio/` (`7.12 MB`, 0 tham chiếu), xóa `favicon.ico` trùng ở thư mục gốc (`642.7 KB`), gỡ `three` & `@types/three` khỏi `package.json`.
- **Backend hardening (`server.ts`)**: Thêm security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`), nén `gzip` zero-dependency (bỏ qua SSE `/events` & WebSocket), cache `dist/index.html` trong RAM và rate-limiter cửa sổ trượt per-IP (`src/utils/apiRateLimiter.ts`).
- **ChronosFlow Offline-First Sync Queue** (`src/utils/chronosOfflineSync.ts`): Lưu snapshot tức thì vào `localStorage`, tự khôi phục khi offline và tự đồng bộ khi sự kiện `online` quay lại.
- **Lightbox cử chỉ mobile**: Thêm **pinch-to-zoom 2 ngón** và **vuốt xuống để đóng (pull-down to dismiss)** trong `LightboxModal.tsx`.
- **Game runtime**: Thêm `visibilitychange` tạm dừng BGM/timer ở `CatFinderGameSection.tsx` và suspend/resume `AudioContext` ở `AsmrOrganizerGameSection.tsx`.
- **SEO & CI**: Bổ sung `/studio`, `/chronos`, `/thung-lung-may` vào `public/sitemap.xml`, cập nhật `public/robots.txt`, thêm workflow GitHub Actions tại `.github/workflows/ci.yml`.

---

## v2.5.0 — 29/12/2026
**Nâng Cấp Toàn Diện Trải Nghiệm Mobile (`966b33f`)**
- Thêm thanh điều hướng đáy nổi Liquid Glass (`src/components/MobileBottomNav.tsx`) với 6 nút vừa tầm ngón cái (`min-h-[50px]`, safe-area bottom, ẩn trên desktop/landscape game/print).
- Thu gọn header mobile còn 1 hàng không tràn ngang; đưa **VI / EN**, **Cập Nhật**, **Kết Nối** vào thanh điều khiển nhanh cuối `#mobile-nav-drawer`.
- Nâng `ProfileLofiPlayer` nằm phía trên thanh đáy (`6.26px` gap trên `360×780` & `390×844`) và tăng padding footer.
- Chuyển **Sảnh Online**, **Hồ Sơ Game Hub** sang **mobile bottom sheet** có thanh kéo; tinh chỉnh **Spotlight Command Palette** sát đỉnh màn hình (`text-base` chống zoom iOS).
- Thiết kế lại thanh công cụ **Game Hub 2 tầng** trên mobile (cuộn ngang `snap-x` full-width 14 game, tự căn giữa tab đang chọn).
- Thêm dải tab ngang 8 mục (`chronos-mobile-tabs`) cho **ChronosFlow** trên mobile.
- CSS di động: `overflow-x: clip`, `touch-action: manipulation`, chặn hover dính trên cảm ứng, `font-size: 16px` cho input chống auto-zoom iOS Safari.

---

## v2.4.0 — 29/12/2026
**Nền Tảng Thông Minh — Combo A, B, C (`1d73a61`)**
- **Dynamic SEO & Invite Card** (`src/utils/seoHtmlInjector.ts`): Tự tiêm thẻ OpenGraph/Twitter theo từng route và phòng game `/game?play=...&room=...` ở production.
- **Spotlight tìm kiếm toàn web (`Ctrl+K` / `⌘K`)** (`SpotlightCommandPalette.tsx`): Tìm kiếm tiếng Việt không dấu across 7 route, 14 game và 5 thao tác nhanh.
- **Master Audio Mute** (`src/utils/masterAudio.ts`): Nút tắt/bật âm thanh tổng trên header, đồng bộ với Lo-fi Player.
- **Song ngữ `VI / EN`** (`src/utils/i18nLocale.ts`): Chuyển ngôn ngữ Header, Hero, tóm tắt CV & bản PDF xuất ra.
- **Hồ Sơ Game Hub & Backup JSON** (`GameHubProfileModal.tsx`): KPI, danh hiệu, xuất/nhập toàn bộ save game JSON.
- **Sảnh Online Hợp Nhất 5 Game** (`UnifiedOnlineLobbyModal.tsx`): Gom phòng đang mở của Cờ Tướng, Cờ Vua, Cờ Vây, Tiến Lên, Phỏm.
- **Live System Telemetry** (`LiveSystemTelemetryBar.tsx` + `GET /api/telemetry`): Hiển thị ping, uptime, số WS client và số phòng trực tiếp.
- **Tối ưu tài nguyên**: Chuyển 6 ảnh nền game `.jpg` → `.webp` (`4,661.2 KB` → `677.0 KB`, **`-85.5%`**), nén `public/favicon.ico` (`642.7 KB` → `5.8 KB`, **`-99.1%`**), tách chunk `react-vendor` & `lucide-vendor`.

---

## v2.3.0 — 29/12/2026
**Nâng Cấp Toàn Bộ 14 Game & Hệ Thống Meta (`a9a3295`)**
- **Meta-progression (`src/utils/gameHubProfile.ts`)**: ELO/chuỗi thắng/AI 1–10 cho 3 game cờ, Xu/cứu trợ phá sản cho game bài, sao kỷ lục cho ASMR Organizer; gỡ các game placeholder.
- **Phỏm & Tiến Lên (2 miền Nam–Bắc)**: Sửa luật Ù 9 lá, AI biết giữ cạ/chốt, vuốt chọn bài pointer, Auto-Pass, đặt cược Xu.
- **Cờ Vây**: Chấm điểm `deadStoneKeys`, vòng cảnh báo Atari, ước lượng lãnh thổ live, AI alpha-beta Lv1–5 trên `boardAiWorker.ts`.
- **Cờ Tướng & Cờ Vua**: Gợi ý async qua Worker, đồng hồ Blitz/Rapid offline, xem lại nước đi (`reviewPlyIndex`), sửa hòa lặp 3 lần Cờ Tướng, 5 thế cờ (`boardPuzzles.ts`).
- **8 game còn lại**: Thiết Kế Kiến Trúc (ngân sách thật), Ubuntu CLI (quote-aware parser + 2-step hint), Học Viện FE 5-in-1 (mở rộng `/21` nhiệm vụ), Kiểm Duyệt Hồ Sơ (UV scan không spoil), Thanh Minh 2.5D (cân bằng tốc độ + ẩn spoil), ASMR Organizer (sửa click xoay + chế độ ★3 + mưa hồng), Tìm Mèo (độ khó mượt + tìm tự do), Thủ Thành Pháo Đài (đòn EMP chủ động), Thung Lũng Mây (BGM ngũ cung + Mục tiêu 5 sao).

---

## v2.2.0 — 29/12/2026
**Game Online Mới, Liquid Glass, Studio & ChronosFlow (`29e5292`, `9d25cae`, `45561c5`, `55bb238`)**
- Thêm **Cờ Vây**, **Tiến Lên (Nam & Bắc)**, **Phỏm** chơi Online WebSocket & Offline AI.
- Triển khai ngôn ngữ thiết kế **Apple Liquid Glass** và hệ thống `ux-animation`.
- Nâng cấp **Phòng Sáng Tác (`/studio`)**: Mixer 4 kênh, biểu cảm Ballad, xuất lead sheet/MIDI/WAV.
- Nâng cấp **ChronosFlow (`/chronos`)**: Smart Time-Blocking, Kanban, Deep Work Studio, lưu trữ tách biệt từng người dùng (`data/users/`).

---

## Kết Quả Kiểm Thử Xác Nhận (`v2.6.0`)
| Hạng mục | Kết quả |
|---|---|
| `npm run lint` (`tsc --noEmit`) | **0 lỗi** |
| `npx tsx --test src/utils/*.test.ts` | **254/254 PASS** |
| `npx vite build --bypass-lock` | **PASS (`884ms`, PWA v2.0.0, precache `650.24 KiB`)** |
| Live E2E QA (`http://localhost:3000`) | **ALL PASS — 0 console error, 0 page error, 0 HTTP `>= 400`** |
