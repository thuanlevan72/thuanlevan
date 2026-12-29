# Thuận Lê — Backend .NET Engineer & Interactive Multi-App Platform

Nền tảng Portfolio cá nhân kết hợp hệ sinh thái **7 phân khu / ứng dụng tương tác**, máy chủ **Express + Dual WebSocket** và hỗ trợ **PWA offline**.

> Xem lịch sử cập nhật chi tiết và số liệu tối ưu tại **[CHANGELOG.md](./CHANGELOG.md)** (hoặc bấm nút **Cập Nhật** ngay trên thanh tiêu đề web để xem mục **Có gì mới**).

---

## Các Tuyến Đường (Routes)
| Đường dẫn | Tính năng |
|---|---|
| `/` | Hồ sơ kỹ sư Senior .NET, 6 phong cách giao diện, Telemetry trực tiếp, Terminal tương tác |
| `/cv` | CV chuẩn A4 (6 phong cách), song ngữ VI/EN, xuất PDF trực tiếp (font `DejaVuSans` đã subset tiếng Việt) |
| `/trien-lam` | Triển lãm 38 ảnh & video timelapse, Lightbox hỗ trợ zoom/pan/pinch-to-zoom & vuốt xuống để đóng |
| `/studio` | **Lyric & Groove Sketchpad** — Mixer 4 kênh, Piano Roll, Timeline, biểu cảm Ballad, xuất MIDI/PDF/PNG/WAV |
| `/chronos` | **ChronosFlow OS** — Lịch & Smart Time-Blocking, Kanban, OKRs, Deep Work Studio, offline sync queue |
| `/game` | **Game Hub 14 trò chơi** (Cờ Tướng, Cờ Vua, Cờ Vây, Tiến Lên Nam–Bắc, Phỏm, Thủ Thành Pháo Đài, Thung Lũng Mây, Thanh Minh 2.5D, Tìm Mèo, ASMR Organizer, Kiểm Duyệt Hồ Sơ, Ubuntu CLI, Thiết Kế Kiến Trúc, Học Viện FE) |
| `/thung-lung-may` | Chế độ toàn màn hình riêng cho nông trại 2.5D Thung Lũng Mây |

---

## Công Nghệ Chính
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, `vite-plugin-pwa`, WebAudio/Tone.js, jsPDF.
- **Backend**: Express, `ws` (Dual WebSocket: `/ws/board-games` & `/ws/card-games`), SSE fallback, zero-dep gzip compression, security headers, sliding-window rate limiter, Dynamic SEO injector.
- **Lưu trữ**: JSON per-user (`data/users/`), offline snapshot `localStorage` cho ChronosFlow, backup/restore JSON cho Game Hub.

---

## Chạy Local, Kiểm Thử & Build

```bash
# Cài dependencies
npm install

# Chạy dev server (Frontend + Backend + Dual WS tại http://localhost:3000)
npm run dev

# Kiểm tra TypeScript
npm run lint

# Chạy toàn bộ unit tests (254 tests)
npx tsx --test src/utils/*.test.ts

# Build production & PWA
npm run build
```

---

## API & WebSocket Endpoints Chính
- `GET /api/health` — Kiểm tra trạng thái server & cấu hình AI
- `GET /api/telemetry` — Ping, uptime, số WebSocket client & số phòng Online
- `GET /api/version` — Thông tin bản build cho chức năng cập nhật web
- `/api/board-online/*` & `/ws/board-games` — Phòng online Cờ Tướng, Cờ Vua, Cờ Vây
- `/api/card-online/*` & `/ws/card-games` — Phòng online Tiến Lên Nam/Bắc & Phỏm
- `GET/PUT /api/db`, `POST /api/db/reset`, `GET /api/users` — Dữ liệu ChronosFlow tách riêng từng người dùng
- `GET /api/export/json`, `GET /api/export/csv` — Xuất báo cáo Timesheet
- `POST /api/ai/coach` — Trợ lý AI tối ưu lịch (cần `GEMINI_API_KEY`)

---

## Tích Hợp Liên Tục (CI)
Workflow GitHub Actions tại [`.github/workflows/ci.yml`](./.github/workflows/ci.yml) tự động chạy `npm run lint`, `npx tsx --test src/utils/*.test.ts` và `npm run build` trên mỗi `push` / `pull_request` vào nhánh `main`.
