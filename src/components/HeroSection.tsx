// Lucian UX/UI Prompt #426 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#426
import { ArrowUpRight, ChevronDown, Moon, Sun } from 'lucide-react';
import { GALLERY_ARTWORKS, HERO_METRICS, PORTFOLIO_PROFILE } from '../data/portfolioData.ts';
import { useLiquidPointer } from '../hooks/useLiquidPointer.ts';
import {
  PROFILE_TEMPLATE_OPTIONS,
  ProfileTemplateId,
  ThemeMode,
} from '../utils/portfolioLogic.ts';
import { TemplateSwitcherBar } from './TemplateSwitcherBar.tsx';

interface HeroSectionProps {
  theme: ThemeMode;
  template: ProfileTemplateId;
  onChangeTemplate: (nextTemplate: ProfileTemplateId) => void;
  onToggleTheme: () => void;
  onOpenGalleryScreen: () => void;
}

export function HeroSection({
  theme,
  template,
  onChangeTemplate,
  onToggleTheme,
  onOpenGalleryScreen,
}: HeroSectionProps) {
  const liquidPointer = useLiquidPointer();

  return (
    <section
      id="overview"
      data-template={template}
      className="scroll-mt-24 pt-3 sm:pt-5 pb-4 space-y-5 sm:space-y-6"
    >
      {/* Top Utility Strip: Identity Note + Multi-Template Switcher + Theme Switch */}
      <div className="space-y-3 border-b border-[var(--ux-line)] pb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs sm:text-sm font-medium text-[var(--ux-accent)] tracking-wide">
            {PORTFOLIO_PROFILE.fullLegalName} · {PORTFOLIO_PROFILE.birthInfo} ·{' '}
            {PORTFOLIO_PROFILE.location}
          </p>

          <button
            id="theme-toggle-btn"
            type="button"
            onClick={onToggleTheme}
            aria-label="Chuyển đổi giao diện Sáng / Tối"
            className="ux-liquid-pill ux-btn-tactile inline-flex items-center gap-2 px-3.5 py-2 min-h-[38px] rounded-xl text-xs font-medium text-[var(--ux-ink)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Moon className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
            )}
            <span id="theme-text">{theme === 'dark' ? 'Nền Tối' : 'Nền Sáng'}</span>
          </button>
        </div>

        <TemplateSwitcherBar
          id="profile-template-switcher"
          label="Phong Cách Hồ Sơ"
          ariaLabel="Chọn phong cách bố cục trang Hồ Sơ"
          options={PROFILE_TEMPLATE_OPTIONS}
          activeId={template}
          onChange={onChangeTemplate}
        />
      </div>

      {/* 1. HIỆN ĐẠI — Lucian Editorial Bento & Unified #426 Stats Band */}
      {template === 'modern' && (
        <div key="tpl-modern" className="space-y-4 ux-page-enter">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div
              {...liquidPointer}
              className="lg:col-span-8 rounded-3xl p-5 sm:p-7 flex flex-col justify-between gap-4 soft-card ux-liquid-glass ux-liquid-interactive"
            >
              <div className="space-y-3">
                <p className="text-xs font-mono uppercase tracking-[0.14em] font-semibold text-[var(--ux-accent)]">
                  Kiến Trúc Hệ Thống &amp; Tích Hợp AI · MISA SJC
                </p>
                <h1 className="font-display font-semibold text-3xl sm:text-4xl lg:text-[42px] leading-[1.08] tracking-[-0.025em] text-[var(--ux-ink)] text-balance">
                  Xây Dựng Nền Tảng .NET Chịu Tải Cao &amp; Luồng AI Thực Chiến.
                </h1>
                <p className="text-sm sm:text-base text-[var(--ux-ink-2)] leading-relaxed max-w-2xl text-pretty">
                  Gần 4 năm làm chủ C# .NET Core 8, Clean Architecture, Oracle/PostgreSQL dưới
                  50ms và điều phối hệ sinh thái AI Agent (Claude, Gemini, Codex, Grok) trong môi
                  trường ngân hàng, bệnh viện thông minh và AI Media.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-4 border-t border-[var(--ux-line)]">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)]">
                    Trọng Tâm Backend
                  </p>
                  <p className="text-sm font-semibold text-[var(--ux-ink)] mt-0.5">
                    C# .NET 8 · CQRS · Kafka
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)]">
                    Cơ Sở Dữ Liệu
                  </p>
                  <p className="text-sm font-semibold text-[var(--ux-ink)] mt-0.5">
                    Oracle · PostgreSQL · Redis
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)]">
                    Điều Phối AI Agent
                  </p>
                  <p className="text-sm font-semibold text-[var(--ux-ink)] mt-0.5">
                    Claude · Gemini · Codex · Grok
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="#systems"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--ux-ink)] hover:bg-[var(--ux-accent)] text-[var(--ux-surface)] hover:text-[var(--ux-accent-ink)] font-semibold text-sm shadow-sm transition-all duration-200 whitespace-nowrap"
                >
                  <span>Khám Phá Hệ Thống</span>
                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                </a>
                <a
                  href="/trien-lam"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGalleryScreen();
                  }}
                  className="ux-liquid-pill ux-btn-tactile inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[var(--ux-ink)] font-medium text-sm whitespace-nowrap"
                >
                  <span>Triển Lãm Ảnh ({GALLERY_ARTWORKS.length})</span>
                  <ArrowUpRight className="w-4 h-4 text-[var(--ux-accent)]" aria-hidden="true" />
                </a>
              </div>
            </div>

            <figure className="lg:col-span-4 relative rounded-3xl overflow-hidden shadow-[0_0_0_1px_var(--ux-line),0_20px_44px_-24px_var(--ux-shadow-strong)] bg-[#070C09] min-h-[280px] lg:h-[385px] lg:max-h-[385px] group">
              <img
                src={PORTFOLIO_PROFILE.realPortraitSrc}
                alt={`Chân dung kỹ sư ${PORTFOLIO_PROFILE.fullLegalName}`}
                width={675}
                height={1200}
                loading="eager"
                decoding="async"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[50%_18%] transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#070C09]/80 via-transparent to-transparent pointer-events-none" />
              <figcaption className="ux-liquid-dark absolute inset-x-3 bottom-3 rounded-2xl p-3.5 text-[#F2F5ED] space-y-0.5">
                <p className="text-[11px] font-mono text-[#5CE2AE]">Hà Nội · 0352 988 596</p>
                <p className="font-display text-lg sm:text-xl font-semibold text-white">
                  {PORTFOLIO_PROFILE.fullLegalName}
                </p>
                <p className="text-xs text-[#F2F5ED]/75">{PORTFOLIO_PROFILE.role}</p>
              </figcaption>
            </figure>
          </div>

          {/* Lucian #426 Unified Stats Bar with Liquid Glass Surface */}
          <div
            {...liquidPointer}
            className="ux-liquid-glass ux-liquid-interactive rounded-3xl overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--ux-line)]"
          >
            {HERO_METRICS.map((metric) => (
              <div
                key={metric.id}
                className="p-3.5 sm:p-4 space-y-0.5 transition-colors hover:bg-[var(--ux-surface-2)]/55"
              >
                <div className="font-mono tabular-nums text-2xl sm:text-[28px] font-semibold tracking-[-0.02em] text-[var(--ux-ink)]">
                  {metric.value}
                </div>
                <p className="text-xs sm:text-sm text-[var(--ux-ink-2)] leading-snug">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. CỔ TRANG — Quyển Sách Thủy Mặc, Ấn Triện Đỏ & Vàng Cổ */}
      {template === 'classical' && (
        <div key="tpl-classical" className="ux-page-enter rounded-3xl border-2 border-[#CBB58D] dark:border-[#4F3B24] bg-[#FBF6EC] dark:bg-[#120E0B] p-2 sm:p-3 shadow-[0_24px_60px_-24px_rgba(92,61,32,0.22)]">
          <div className="rounded-2xl border border-[#DFCDAE] dark:border-[#3A2B1B] p-6 sm:p-10 lg:p-12 space-y-9 text-center">
            <div className="flex flex-col items-center gap-3">
              <div className="inline-flex items-center gap-3">
                <span aria-hidden="true" className="h-px w-10 bg-[#B48332] dark:bg-[#D4A359]" />
                <span className="px-3 py-1 border-2 border-[#9E2A2B] dark:border-[#E05252] text-[#9E2A2B] dark:text-[#F4B860] font-mono text-[11px] font-bold tracking-[0.2em] uppercase">
                  ẤN TRIỆN · NHÂM NGỌ 2002
                </span>
                <span aria-hidden="true" className="h-px w-10 bg-[#B48332] dark:bg-[#D4A359]" />
              </div>

              <h1 className="font-display font-semibold text-4xl sm:text-5xl lg:text-[56px] leading-[1.12] text-[#2A1B12] dark:text-[#F5E6D0] max-w-3xl text-balance">
                Thư Phòng Kỹ Nghệ .NET &amp; Đạo Nghệ Thị Giác AI
              </h1>

              <p className="text-sm sm:text-base text-[#5C4633] dark:text-[#C8B29A] max-w-2xl leading-[1.8] text-pretty">
                Tại hạ là{' '}
                <strong className="text-[#8B2324] dark:text-[#F4B860] font-semibold">
                  {PORTFOLIO_PROFILE.fullLegalName}
                </strong>{' '}
                — gần bốn mùa rèn giũa C# .NET Core 8 giữa ngân hàng Agribank, bệnh viện Phenikaa
                MEC và AI Media tại MISA; nay gửi gắm đôi nét cổ phong hòa cùng kỹ thuật đương đại.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center max-w-5xl mx-auto">
              <div className="lg:col-span-4 text-left lg:text-right space-y-4 order-2 lg:order-1">
                <div className="p-4 border border-[#DFCDAE] dark:border-[#3A2B1B] bg-[#F5ECDA]/75 dark:bg-[#19130F] rounded-xl space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#9E2A2B] dark:text-[#E05252]">
                    Tâm Pháp Hệ Thống
                  </p>
                  <p className="font-display text-lg font-semibold text-[#2A1B12] dark:text-[#F5E6D0]">
                    Clean Architecture &amp; Truy Vấn &lt; 50ms
                  </p>
                </div>
                <div className="p-4 border border-[#DFCDAE] dark:border-[#3A2B1B] bg-[#F5ECDA]/75 dark:bg-[#19130F] rounded-xl space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#9E2A2B] dark:text-[#E05252]">
                    Trận Pháp Dữ Liệu
                  </p>
                  <p className="font-display text-lg font-semibold text-[#2A1B12] dark:text-[#F5E6D0]">
                    Oracle · PostgreSQL · Apache Kafka
                  </p>
                </div>
              </div>

              <figure className="lg:col-span-4 mx-auto order-1 lg:order-2">
                <div className="p-2 border-2 border-[#B48332] dark:border-[#9E7538] rounded-t-full rounded-b-2xl bg-white dark:bg-[#1A140F] shadow-md">
                  <div className="w-56 h-72 sm:w-64 sm:h-80 rounded-t-full rounded-b-xl overflow-hidden border border-[#DFCDAE] dark:border-[#4F3B24] relative">
                    <img
                      src={PORTFOLIO_PROFILE.realPortraitSrc}
                      alt={`Chân dung cổ phong kỹ sư ${PORTFOLIO_PROFILE.fullLegalName}`}
                      width={675}
                      height={1200}
                      loading="eager"
                      decoding="async"
                      fetchPriority="high"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover object-[50%_18%]"
                    />
                  </div>
                </div>
                <figcaption className="mt-3 font-display text-sm italic text-[#6E533B] dark:text-[#D4BC9E]">
                  “Cố Phán Di Quang Thái — Lập Trình &amp; Thi Ca”
                </figcaption>
              </figure>

              <div className="lg:col-span-4 text-left space-y-4 order-3">
                <div className="p-4 border border-[#DFCDAE] dark:border-[#3A2B1B] bg-[#F5ECDA]/75 dark:bg-[#19130F] rounded-xl space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#9E2A2B] dark:text-[#E05252]">
                    Tứ Đại Trợ Thủ AI
                  </p>
                  <p className="font-display text-lg font-semibold text-[#2A1B12] dark:text-[#F5E6D0]">
                    Claude · Gemini · Codex · Grok
                  </p>
                </div>
                <div className="p-4 border border-[#DFCDAE] dark:border-[#3A2B1B] bg-[#F5ECDA]/75 dark:bg-[#19130F] rounded-xl space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-[#9E2A2B] dark:text-[#E05252]">
                    Lạc Khoản Thư Phòng
                  </p>
                  <p className="font-display text-lg font-semibold text-[#2A1B12] dark:text-[#F5E6D0]">
                    Hoài Đức · Hà Nội (2022 – 2026)
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3.5 pt-2">
              <a
                href="#systems"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#8B2324] hover:bg-[#721B1C] dark:bg-[#B48332] dark:hover:bg-[#996E28] text-white font-semibold text-sm transition-colors whitespace-nowrap"
              >
                <span>Mở Cuốn Dự Án</span>
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="/trien-lam"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenGalleryScreen();
                }}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl border border-[#B48332] dark:border-[#9E7538] text-[#6E471B] dark:text-[#F4B860] hover:bg-[#F5ECDA] dark:hover:bg-[#1F1711] font-medium text-sm transition-colors whitespace-nowrap"
              >
                <span>Thưởng Lãm Họa Đường ({GALLERY_ARTWORKS.length})</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-6 border-t border-[#DFCDAE] dark:border-[#3A2B1B]">
              {HERO_METRICS.map((metric) => (
                <div
                  key={metric.id}
                  className="p-4 rounded-xl border border-[#DFCDAE] dark:border-[#3A2B1B] bg-white/75 dark:bg-[#19130F] space-y-1"
                >
                  <div className="font-display text-2xl sm:text-3xl font-bold text-[#8B2324] dark:text-[#F4B860]">
                    {metric.value}
                  </div>
                  <p className="text-xs text-[#5C4633] dark:text-[#C8B29A] leading-snug">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. HƯỚNG NỘI — Tĩnh Lặng, Thư Thái Một Cột */}
      {template === 'introvert' && (
        <div key="tpl-introvert" className="ux-page-enter max-w-3xl mx-auto py-4 sm:py-8 space-y-10">
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden shadow-[0_0_0_1px_var(--ux-line)] bg-[#0B120E] shrink-0">
                <img
                  src={PORTFOLIO_PROFILE.realPortraitSrc}
                  alt={`Chân dung tĩnh lặng của ${PORTFOLIO_PROFILE.fullLegalName}`}
                  width={675}
                  height={1200}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_16%] opacity-95"
                />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-mono text-[var(--ux-ink-3)]">
                  Nhật Ký Tĩnh Lặng · {PORTFOLIO_PROFILE.fullLegalName}
                </p>
                <p className="text-sm font-medium text-[var(--ux-ink-2)]">
                  {PORTFOLIO_PROFILE.role}
                </p>
              </div>
            </div>

            <h1 className="font-display font-medium text-3xl sm:text-5xl leading-[1.18] tracking-[-0.015em] text-[var(--ux-ink)] text-balance">
              Viết những dòng code sạch, ít ồn ào và bền bỉ theo năm tháng.
            </h1>

            <p className="text-base sm:text-lg text-[var(--ux-ink-2)] leading-[1.85] text-pretty">
              Tôi thích sự tĩnh lặng khi đào sâu vào một truy vấn Oracle hay kiến trúc CQRS — nơi
              mọi vấn đề phức tạp đều được tách nhỏ gọn ghẽ. Từ Agribank, Phenikaa MEC đến MISA
              OneAI, sự tập trung thầm lặng luôn tạo nên hệ thống đáng tin cậy nhất.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#systems"
                className="text-sm font-semibold text-[var(--ux-ink)] underline underline-offset-8 decoration-[var(--ux-line-2)] hover:decoration-[var(--ux-accent)] transition-colors whitespace-nowrap"
              >
                Đọc ghi chép 06 hệ thống ↓
              </a>
              <span aria-hidden="true" className="text-[var(--ux-line-2)]">
                ·
              </span>
              <a
                href="/trien-lam"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenGalleryScreen();
                }}
                className="text-sm font-medium text-[var(--ux-ink-2)] hover:text-[var(--ux-ink)] transition-colors whitespace-nowrap"
              >
                Ghé phòng tranh yên tĩnh ({GALLERY_ARTWORKS.length}) →
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 py-6 border-y border-[var(--ux-line)]">
            {HERO_METRICS.map((metric) => (
              <div key={metric.id} className="space-y-1">
                <div className="font-mono text-xl sm:text-2xl font-medium text-[var(--ux-ink)]">
                  {metric.value}
                </div>
                <p className="text-xs text-[var(--ux-ink-2)] leading-snug">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. HƯỚNG NGOẠI — Sân Khấu Đậm Nét & Kết Nối Mạnh Mẽ */}
      {template === 'extrovert' && (
        <div key="tpl-extrovert" className="ux-page-enter space-y-6">
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#07110C] via-[#0F2A1F] to-[#116E4F] text-white p-6 sm:p-10 lg:p-12 shadow-[0_28px_64px_-22px_rgba(22,156,104,0.42)]">
            <div
              aria-hidden="true"
              className="absolute -right-24 -top-24 w-80 h-80 rounded-full bg-[#5CE2AE]/20 blur-3xl pointer-events-none"
            />
            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-7 space-y-6">
                <p className="text-xs font-mono uppercase tracking-[0.18em] text-[#5CE2AE]">
                  OPEN TO COLLABORATE · TEAM SCALE UP TO 60 ENGINEERS
                </p>
                <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[60px] leading-[1.04] tracking-[-0.025em] text-white text-balance">
                  Kết Nối Đội Ngũ, Dẫn Nhịp Sản Phẩm &amp; Bứt Tốc Với AI!
                </h1>
                <p className="text-base sm:text-lg text-white/80 leading-relaxed max-w-2xl text-pretty">
                  Từ bàn tiệc hackathon cùng đồng đội MISA đến những sprint 60 nhân sự tại Phenikaa
                  MEC — tôi luôn tràn đầy năng lượng khi đồng hành cùng team giải quyết những bài
                  toán nghiệp vụ khó nhất.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-1">
                  <a
                    href="#systems"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#0B140F] hover:bg-[#E7F7EF] font-bold text-sm shadow-lg transition-all whitespace-nowrap"
                  >
                    <span>Xem Thành Tích Dự Án</span>
                    <ChevronDown className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <a
                    href="#contact"
                    className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#169C68] hover:bg-[#117E53] text-white border border-white/25 font-semibold text-sm transition-all whitespace-nowrap"
                  >
                    <span>Kết Nối &amp; Trò Chuyện Ngay</span>
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  </a>
                  <a
                    href="/trien-lam"
                    onClick={(e) => {
                      e.preventDefault();
                      onOpenGalleryScreen();
                    }}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-white/25 hover:bg-white/10 text-white font-medium text-sm transition-colors whitespace-nowrap"
                  >
                    <span>Album Đồng Đội ({GALLERY_ARTWORKS.length})</span>
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5">
                <figure className="relative rounded-2xl overflow-hidden border border-white/25 bg-[#070C09] aspect-[4/4] sm:aspect-[5/4] lg:aspect-[4/5] max-w-sm mx-auto shadow-2xl">
                  <img
                    src={PORTFOLIO_PROFILE.realPortraitSrc}
                    alt={`Chân dung năng lượng của ${PORTFOLIO_PROFILE.fullLegalName}`}
                    width={675}
                    height={1200}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_18%]"
                  />
                  <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#070C09]/95 via-[#0F1713]/65 to-transparent" />
                  <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white">
                    <p className="font-mono text-xs text-[#5CE2AE]">LEVEL UP WITH AI · HẠ LONG</p>
                    <p className="font-display text-2xl font-bold">{PORTFOLIO_PROFILE.fullLegalName}</p>
                  </figcaption>
                </figure>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line)] overflow-hidden grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 divide-x divide-[var(--ux-line)]">
            {HERO_METRICS.map((metric) => (
              <div key={metric.id} className="p-5 sm:p-6 space-y-1.5">
                <div className="font-mono tabular-nums text-3xl font-bold text-[var(--ux-accent)]">
                  {metric.value}
                </div>
                <p className="text-xs sm:text-sm font-medium text-[var(--ux-ink-2)]">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. TRẺ TRUNG — Năng Động, Phá Cách & Bất Đối Xứng */}
      {template === 'youthful' && (
        <div key="tpl-youthful" className="ux-page-enter grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#169C68] dark:text-[#5CE2AE]">
              <span>GEN-Z ARCHITECT · NHÂM NGỌ 2002</span>
              <span aria-hidden="true">//</span>
              <span className="text-[#0D9488] dark:text-[#5CD1C5]">BUILD FAST &amp; SHIP CLEAN</span>
            </div>

            <h1 className="font-display font-bold text-4xl sm:text-5xl lg:text-[58px] leading-[1.06] tracking-[-0.025em] text-[var(--ux-ink)] text-balance">
              Code Chắc Tay, Bắt Nhịp Công Nghệ Nhanh &amp; Không Ngại Thử Thách!
            </h1>

            <p className="text-base sm:text-[17px] text-[var(--ux-ink-2)] leading-relaxed max-w-2xl text-pretty">
              Sinh năm 2002 nhưng đã chinh chiến qua Agribank, Phenikaa MEC 60 devs và MISA OneAI
              — kết hợp tốc độ của thế hệ trẻ cùng tư duy hệ thống bài bản, biến ý tưởng phức tạp
              thành sản phẩm chạy thật cực mượt.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {HERO_METRICS.map((metric, idx) => (
                <div
                  key={metric.id}
                  className={`p-3.5 rounded-2xl border-2 bg-[var(--ux-surface)] space-y-0.5 ${
                    idx % 2 === 0
                      ? 'border-[#169C68]/45 dark:border-[#5CE2AE]/50'
                      : 'border-[#0D9488]/45 dark:border-[#5CD1C5]/50'
                  }`}
                >
                  <p
                    className={`font-mono font-bold text-xl sm:text-2xl ${
                      idx % 2 === 0
                        ? 'text-[#169C68] dark:text-[#5CE2AE]'
                        : 'text-[#0D9488] dark:text-[#5CD1C5]'
                    }`}
                  >
                    {metric.value}
                  </p>
                  <p className="text-[11px] font-medium text-[var(--ux-ink-2)] leading-tight">
                    {metric.label}
                  </p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-3.5">
              <a
                href="#systems"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#169C68] hover:bg-[#117E53] dark:bg-[#5CE2AE] dark:hover:bg-[#7EECC0] text-white dark:text-[#07140E] font-bold text-sm shadow-[4px_4px_0px_#121A15] dark:shadow-[4px_4px_0px_#0EA5A4] hover:translate-x-[1px] hover:translate-y-[1px] transition-all whitespace-nowrap"
              >
                <span>Khám Phá Dự Án Chất</span>
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </a>
              <a
                href="/trien-lam"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenGalleryScreen();
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl border-2 border-[#121A15] dark:border-[#5CE2AE] bg-[var(--ux-surface)] text-[var(--ux-ink)] font-bold text-sm transition-colors whitespace-nowrap"
              >
                <span>Check Album {GALLERY_ARTWORKS.length} Ảnh</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-5 px-3 py-2">
            <div className="relative max-w-[370px] mx-auto">
              <div
                aria-hidden="true"
                className="absolute inset-0 translate-x-3 translate-y-3 rounded-3xl bg-gradient-to-br from-[#169C68] to-[#0EA5A4]"
              />
              <figure className="relative rounded-3xl overflow-hidden border-2 border-[#121A15] dark:border-[#F2F5ED] bg-[#070C09] aspect-[4/5]">
                <img
                  src={PORTFOLIO_PROFILE.realPortraitSrc}
                  alt={`Chân dung năng động kỹ sư ${PORTFOLIO_PROFILE.fullLegalName}`}
                  width={675}
                  height={1200}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-[50%_18%]"
                />
                <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-[#050C08]/95 via-[#091A12]/55 to-transparent" />
                <figcaption className="absolute inset-x-0 bottom-0 p-5 text-white space-y-1">
                  <p className="font-mono text-xs text-[#5CE2AE]">MISA SJC · NINJA 400 · GUITAR</p>
                  <p className="font-display text-2xl font-bold">{PORTFOLIO_PROFILE.fullLegalName}</p>
                </figcaption>
              </figure>
            </div>
          </div>
        </div>
      )}

      {/* 6. HOÀI CỔ — Tạp Chí Giấy Cũ, Máy Chữ & Khung Ảnh Polaroid 35mm */}
      {template === 'retro' && (
        <div key="tpl-retro" className="ux-page-enter rounded-2xl border-2 border-dashed border-[#A67B5B] dark:border-[#785535] bg-[#F4ECD8] dark:bg-[#16120E] p-6 sm:p-9 lg:p-10 space-y-8 shadow-inner">
          <div className="border-y-2 border-[#432818] dark:border-[#D6B89C] py-3 flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#5C3D2E] dark:text-[#D6B89C]">
            <span className="font-bold tracking-wider uppercase">
              ẤN BẢN LƯU TRỮ SỐ 04 · HÀ NỘI (2022 – 2026)
            </span>
            <span>MÃ CUỘN PHIM: 35MM-ISO400 · ĐÃ LƯU KHO</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <p className="font-mono text-xs uppercase tracking-widest text-[#B45309] dark:text-[#F59E0B] font-semibold">
                NHẬT KÝ KỸ SƯ HỆ THỐNG · {PORTFOLIO_PROFILE.birthInfo.toUpperCase()}
              </p>
              <h1 className="font-display font-bold text-4xl sm:text-5xl leading-[1.1] text-[#2C1810] dark:text-[#F5E6D3] text-balance">
                Những Dòng Code Bền Bỉ Từ Ngày Đầu Chập Chững Đến Senior .NET.
              </h1>
              <p className="text-sm sm:text-base text-[#5C3D2E] dark:text-[#D6B89C] leading-[1.8] text-pretty">
                Từ những đêm trắng 02:38 sáng bên ly mì nóng ở cửa hàng tiện lợi, hàng trăm giờ tối
                ưu từng câu SQL legacy xuống mili-giây, đến hôm nay đồng hành cùng đồng đội tại MISA
                — mỗi hệ thống đều là một cuốn nhật ký đáng trân trọng.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <a
                  href="#systems"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#432818] hover:bg-[#2C1810] dark:bg-[#B45309] dark:hover:bg-[#92400E] text-[#FDF8EF] font-mono text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  <span>LẬT TRANG DỰ ÁN ↓</span>
                </a>
                <a
                  href="/trien-lam"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenGalleryScreen();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-dashed border-[#6B4226] dark:border-[#D6B89C] text-[#432818] dark:text-[#F5E6D3] font-mono text-xs sm:text-sm font-semibold hover:bg-[#EADBC2]/60 dark:hover:bg-[#241C14] transition-colors whitespace-nowrap"
                >
                  <span>XEM CUỘN PHIM {GALLERY_ARTWORKS.length} KHOẢNH KHẮC →</span>
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex justify-center">
              <figure className="p-3.5 pb-7 bg-white dark:bg-[#231C15] border border-[#D4C3A3] dark:border-[#4A3B2C] shadow-[0_18px_36px_-16px_rgba(67,40,24,0.35)] max-w-[300px] w-full rounded-sm">
                <div className="aspect-[4/4.6] overflow-hidden bg-[#16120E] border border-[#E5D7BF] dark:border-[#3A2D20]">
                  <img
                    src={PORTFOLIO_PROFILE.realPortraitSrc}
                    alt={`Ảnh Polaroid hoài cổ của ${PORTFOLIO_PROFILE.fullLegalName}`}
                    width={675}
                    height={1200}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-[50%_18%] sepia-[.28] contrast-[1.04]"
                  />
                </div>
                <figcaption className="pt-4 font-mono text-xs text-[#432818] dark:text-[#F3E5D0] flex items-center justify-between gap-2">
                  <span className="font-bold">LÊ VĂN THUẬN</span>
                  <span className="text-[#92400E] dark:text-[#FBBF24]">HÀ NỘI ’22–’26</span>
                </figcaption>
              </figure>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-5 border-t border-dashed border-[#A67B5B] dark:border-[#634832]">
            {HERO_METRICS.map((metric, idx) => (
              <div key={metric.id} className="space-y-1">
                <p className="font-mono text-[11px] text-[#92400E] dark:text-[#FBBF24]">
                  ARCHIVE #0{idx + 1}
                </p>
                <p className="font-mono text-2xl font-bold text-[#2C1810] dark:text-[#F5E6D3]">
                  {metric.value}
                </p>
                <p className="text-xs text-[#5C3D2E] dark:text-[#D6B89C] leading-snug">
                  {metric.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
