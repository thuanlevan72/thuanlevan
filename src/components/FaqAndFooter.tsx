// Lucian UX/UI Prompt #424 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#424
// Lucian UX/UI Prompt #425 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#425
// Lucian UX/UI Prompt #418 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#418
// Lucian UX/UI Prompt #450 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#450
import { ArrowUp, Mail, Moon, Phone, RefreshCw, Sun } from 'lucide-react';
import { type MouseEvent, useState } from 'react';
import { FAQ_ITEMS, PORTFOLIO_PROFILE } from '../data/portfolioData.ts';
import { useLiquidPointer } from '../hooks/useLiquidPointer.ts';
import { useScrollReveal } from '../hooks/useScrollReveal.ts';
import { AppRoute, ThemeMode } from '../utils/portfolioLogic.ts';
import { BrandLogo } from './BrandLogo.tsx';

export function FaqAndCta() {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [spotlightPos, setSpotlightPos] = useState<{ x: string; y: string }>({
    x: '70%',
    y: '25%',
  });
  const faqReveal = useScrollReveal<HTMLElement>();
  const liquidPointer = useLiquidPointer();

  const handleCtaPointerMove = (e: MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / Math.max(1, rect.width)) * 100);
    const y = Math.round(((e.clientY - rect.top) / Math.max(1, rect.height)) * 100);
    setSpotlightPos({ x: `${x}%`, y: `${y}%` });
  };

  return (
    <>
      {/* Lucian #424 Single-Surface FAQ Accordion matching Schema.org FAQPage JSON-LD */}
      <section
        id="faq"
        ref={faqReveal.ref}
        className={`cv-auto-section scroll-mt-24 space-y-8 pt-6 ux-reveal ${faqReveal.visible ? 'ux-reveal-visible' : ''}`}
      >
        <div className="border-b border-[var(--ux-line)] pb-6 space-y-2 max-w-2xl">
          <p className="text-xs font-mono uppercase tracking-[0.14em] font-semibold text-[var(--ux-accent)]">
            Câu Hỏi Thường Gặp
          </p>
          <h2 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.02em] text-[var(--ux-ink)]">
            Thông Tin Hợp Tác &amp; Quy Trình Làm Việc
          </h2>
        </div>

        <div
          {...liquidPointer}
          className="ux-liquid-glass ux-liquid-interactive ux-liquid-3d rounded-3xl divide-y divide-[var(--ux-line)] overflow-hidden"
        >
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div
                key={item.question}
                data-open={isOpen ? 'true' : 'false'}
                className="ux-faq-item transition-colors duration-200 hover:bg-[var(--ux-surface-2)]/55"
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  className="ux-faq-btn w-full px-6 sm:px-8 py-5 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer group"
                >
                  <h3 className="font-display text-lg sm:text-2xl font-semibold tracking-[-0.01em] text-[var(--ux-ink)] group-hover:text-[var(--ux-accent)] transition-colors">
                    {item.question}
                  </h3>
                  <span className="ux-faq-pm" aria-hidden="true" />
                </button>

                <div
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="px-6 sm:px-8 pb-6 pt-0">
                      <p className="text-sm sm:text-base text-[var(--ux-ink-2)] leading-relaxed max-w-3xl border-t border-[var(--ux-line)] pt-4">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Lucian #425 Aurora Gradient Spotlight CTA */}
      <section
        id="contact"
        onMouseMove={handleCtaPointerMove}
        style={{
          backgroundImage: `radial-gradient(520px circle at ${spotlightPos.x} ${spotlightPos.y}, rgba(22, 156, 104, 0.24), transparent 62%)`,
        }}
        className="scroll-mt-24 relative overflow-hidden p-8 sm:p-12 rounded-3xl bg-[#0B120E] text-[#F2F5ED] shadow-[0_0_0_1px_rgba(242,245,237,0.12),0_32px_68px_-24px_rgba(7,20,14,0.68)]"
      >
        <div
          aria-hidden="true"
          className="ux-aurora-orb absolute -top-24 -right-20 w-80 h-80 rounded-full bg-[#169C68]/25 blur-3xl pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="ux-aurora-orb absolute -bottom-28 -left-16 w-72 h-72 rounded-full bg-[#0EA5A4]/20 blur-3xl pointer-events-none"
          style={{ animationDelay: '-5s' }}
        />

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#5CE2AE] font-semibold">
              Sẵn Sàng Cho Dự Án Mới · Hà Nội &amp; Remote
            </p>
            <h2 className="font-display font-semibold text-3xl sm:text-4xl lg:text-[42px] text-[#F2F5ED] leading-[1.12] tracking-[-0.02em] text-balance">
              Kết Nối Cho Dự Án Phần Mềm .NET Hoặc Sáng Tạo Thị Giác AI
            </h2>
            <p className="text-sm sm:text-base text-[#F2F5ED]/75 max-w-2xl leading-relaxed">
              Dù bạn đang tìm kiếm kỹ sư backend xây dựng hệ thống chịu tải cao hay giải pháp tạo
              nội dung hình ảnh – video AI mang đậm bản sắc thẩm mỹ Á Đông, hãy liên hệ trực tiếp
              với tôi.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href={PORTFOLIO_PROFILE.phoneHref}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#169C68] hover:bg-[#117E53] text-white font-semibold text-sm shadow-[0_12px_28px_-8px_rgba(22,156,104,0.58)] hover:-translate-y-0.5 transition-all duration-200 whitespace-nowrap"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                <span>Gọi Điện: {PORTFOLIO_PROFILE.phoneFormatted}</span>
              </a>

              <a
                href={PORTFOLIO_PROFILE.emailHref}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-[#F2F5ED] font-medium text-sm hover:-translate-y-0.5 transition-all duration-200 whitespace-nowrap"
              >
                <Mail className="w-4 h-4 text-[#5CD1C5]" aria-hidden="true" />
                <span>{PORTFOLIO_PROFILE.email}</span>
              </a>

              <a
                href={PORTFOLIO_PROFILE.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-white/15 hover:border-[#5CE2AE]/60 text-[#F2F5ED]/85 hover:text-white text-sm hover:-translate-y-0.5 transition-all duration-200 whitespace-nowrap"
              >
                <span>Facebook</span>
              </a>
            </div>
          </div>

          <div className="lg:col-span-4 flex lg:justify-end">
            <div className="w-40 h-52 sm:w-48 sm:h-60 rounded-2xl overflow-hidden shadow-[0_0_0_1px_rgba(242,245,237,0.18),0_24px_48px_-16px_rgba(0,0,0,0.65)] bg-[#070C09] shrink-0">
              <img
                src={PORTFOLIO_PROFILE.realPortraitSrc}
                alt={`Chân dung đời thực kỹ sư ${PORTFOLIO_PROFILE.fullLegalName}`}
                width={810}
                height={1440}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-[50%_20%]"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

interface GlobalFooterProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (route: AppRoute, sectionId?: string) => void;
  hasWebUpdate?: boolean;
  onOpenWebUpdate?: () => void;
}

export function GlobalFooter({
  theme,
  onToggleTheme,
  onNavigate,
  hasWebUpdate = false,
  onOpenWebUpdate,
}: GlobalFooterProps) {
  const handleScrollTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <footer className="ux-liquid-bar border-t border-[var(--ux-line)] pt-8 pb-28 md:pb-16 mt-10 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col lg:flex-row items-center justify-between gap-4 text-xs text-[var(--ux-ink-2)]">
        <div className="inline-flex items-center gap-2.5 text-center sm:text-left">
          <BrandLogo size={22} className="rounded-md shadow-xs" />
          <span>
            © 2026{' '}
            <strong className="text-[var(--ux-ink)] font-semibold">
              {PORTFOLIO_PROFILE.fullLegalName}
            </strong>{' '}
            ({PORTFOLIO_PROFILE.birthInfo}) · {PORTFOLIO_PROFILE.location}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
          <a
            href="/cv"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('cv');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            CV PDF
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/trien-lam"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('gallery');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            Triển Lãm Ảnh
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/studio"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('studio');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            Sáng Tác Nhạc
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/chronos"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('chronos');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            ChronosFlow
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/tai-chinh"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('finance');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            Tài Chính
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/game"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('game');
            }}
            className="hover:text-[var(--ux-accent)] hover:underline underline-offset-4 transition-colors"
          >
            Game
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href={PORTFOLIO_PROFILE.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--ux-ink)] hover:underline underline-offset-4 transition-colors"
          >
            GitHub
          </a>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <a
            href="/sitemap.xml"
            className="hover:text-[var(--ux-ink)] hover:underline underline-offset-4 transition-colors"
          >
            Sitemap XML
          </a>
          {onOpenWebUpdate && (
            <>
              <span aria-hidden="true" className="text-[var(--ux-line-2)]">
                ·
              </span>
              <button
                id="footer-web-update-btn"
                type="button"
                onClick={onOpenWebUpdate}
                className={`inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  hasWebUpdate
                    ? 'text-[var(--ux-accent)] font-semibold'
                    : 'hover:text-[var(--ux-ink)]'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{hasWebUpdate ? 'Có Bản Mới · Cập Nhật' : 'Cập Nhật Web'}</span>
              </button>
            </>
          )}
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <button
            id="footer-theme-toggle"
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-1.5 hover:text-[var(--ux-ink)] transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Moon className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
            ) : (
              <Sun className="w-3.5 h-3.5 text-[var(--ux-accent)]" aria-hidden="true" />
            )}
            <span>{theme === 'dark' ? 'Nền Tối' : 'Nền Sáng'}</span>
          </button>
          <span aria-hidden="true" className="text-[var(--ux-line-2)]">
            ·
          </span>
          <button
            type="button"
            onClick={handleScrollTop}
            aria-label="Cuộn về đầu trang"
            className="inline-flex items-center gap-1 text-[var(--ux-ink-2)] hover:text-[var(--ux-accent)] transition-colors cursor-pointer group"
          >
            <ArrowUp
              className="w-3.5 h-3.5 transition-transform duration-200 group-hover:-translate-y-0.5"
              aria-hidden="true"
            />
            <span>Đầu trang</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
