import type { CSSProperties } from 'react';
import {
  AI_AGENT_EXPERIENCE,
  AI_AGENT_PRINCIPLES,
  SKILL_GROUPS,
} from '../data/portfolioData.ts';
import { useLiquidPointer } from '../hooks/useLiquidPointer.ts';
import { useScrollReveal } from '../hooks/useScrollReveal.ts';
import { ProfileTemplateId } from '../utils/portfolioLogic.ts';

interface SkillsSectionProps {
  template: ProfileTemplateId;
}

export function SkillsSection({ template }: SkillsSectionProps) {
  const isQuiet = template === 'introvert';
  const reveal = useScrollReveal<HTMLElement>();
  const liquidPointer = useLiquidPointer();

  return (
    <section
      id="skills"
      ref={reveal.ref}
      data-template={template}
      className={`cv-auto-section scroll-mt-24 space-y-12 pt-6 ux-reveal ${reveal.visible ? 'ux-reveal-visible' : ''} ${isQuiet ? 'max-w-3xl mx-auto' : ''}`}
    >
      <div className="space-y-8">
        <div className="border-b border-[var(--ux-line)] pb-6 space-y-2 max-w-2xl">
          <p
            className={`text-xs font-mono uppercase tracking-[0.12em] font-semibold ${
              template === 'classical'
                ? 'text-[#9E2A2B] dark:text-[#E05252]'
                : template === 'retro'
                ? 'text-[#B45309] dark:text-[#F59E0B]'
                : template === 'youthful'
                ? 'text-[#0D9488] dark:text-[#5CE2AE]'
                : 'text-[var(--ux-accent)]'
            }`}
          >
            {template === 'classical'
              ? 'Tứ Trụ Binh Pháp Kỹ Nghệ & Đạo Cụ AI'
              : template === 'retro'
              ? 'BẢNG KÊ KỸ THUẬT LƯU TRỮ · SPECIFICATION INDEX'
              : 'Năng Lực Kỹ Thuật & Sáng Tạo'}
          </p>
          <h2 className="font-display font-semibold text-3xl sm:text-4xl tracking-[-0.02em] text-[var(--ux-ink)]">
            Công Nghệ Chuyên Sâu Đã Kiểm Chứng
          </h2>
          <p className="text-sm sm:text-base text-[var(--ux-ink-2)] leading-relaxed text-pretty">
            Kết hợp giữa nền tảng Backend C# .NET chịu tải cao và tư duy điều phối AI Agent hiện đại.
          </p>
        </div>

        {/* 1. HIỆN ĐẠI — Lucian Modular Bento Grid */}
        {template === 'modern' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {SKILL_GROUPS.map((group, idx) => (
              <div
                key={group.id}
                style={{ '--ux-stagger-i': idx } as CSSProperties}
                {...liquidPointer}
                className="soft-card ux-liquid-interactive ux-liquid-3d ux-card-glow ux-stagger-item p-6 sm:p-7 rounded-3xl flex flex-col justify-between gap-4"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-2xl font-semibold text-[var(--ux-ink)]">
                      {group.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--ux-ink-2)]">
                      {group.description}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold text-[var(--ux-accent)] shrink-0">
                    0{idx + 1}
                  </span>
                </div>

                <p className="pt-3.5 border-t border-[var(--ux-line)] font-mono text-xs sm:text-[13px] leading-relaxed text-[var(--ux-accent)]">
                  {group.items.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* 2. CỔ TRANG — Tứ Trụ Thủy Mặc */}
        {template === 'classical' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SKILL_GROUPS.map((group, idx) => (
              <div
                key={group.id}
                className="p-6 rounded-2xl bg-[#FBF6EC] dark:bg-[#120E0B] border-2 border-[#DFCDAE] dark:border-[#3F2F1D] space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-1.5 border-b border-[#DFCDAE] dark:border-[#3A2B1B] pb-3">
                  <span className="font-mono text-xs font-bold text-[#9E2A2B] dark:text-[#F4B860]">
                    TRỤ 0{idx + 1}
                  </span>
                  <h3 className="font-display text-2xl font-semibold text-[#2A1B12] dark:text-[#F5E6D0]">
                    {group.title}
                  </h3>
                  <p className="text-xs text-[#5C4633] dark:text-[#C8B29A]">{group.description}</p>
                </div>
                <ul className="space-y-1.5 text-[13px] text-[#3B2618] dark:text-[#E8D5BC]">
                  {group.items.map((item) => (
                    <li key={item} className="leading-snug flex items-start gap-2">
                      <span className="text-[#B48332] dark:text-[#D4A359]" aria-hidden="true">
                        ·
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* 3. HƯỚNG NỘI — Chỉ Mục Đơn Sắc Tối Giản */}
        {template === 'introvert' && (
          <div className="divide-y divide-[var(--ux-line)] border-y border-[var(--ux-line)]">
            {SKILL_GROUPS.map((group, idx) => (
              <div
                key={group.id}
                className="py-5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-baseline"
              >
                <div className="sm:col-span-4">
                  <span className="font-mono text-xs text-[var(--ux-ink-3)] mr-2">0{idx + 1}.</span>
                  <h3 className="inline font-display text-lg font-medium text-[var(--ux-ink)]">
                    {group.title}
                  </h3>
                </div>
                <p className="sm:col-span-8 font-mono text-xs text-[var(--ux-ink-2)] leading-relaxed">
                  {group.items.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* 4. HƯỚNG NGOẠI — Thẻ Nổi Bật Tương Phản Mạnh */}
        {template === 'extrovert' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {SKILL_GROUPS.map((group, idx) => (
              <div
                key={group.id}
                className="p-6 rounded-3xl bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line),0_18px_36px_-22px_rgba(22,156,104,0.25)] space-y-4"
              >
                <div className="space-y-1">
                  <span className="font-mono text-xs font-bold text-[var(--ux-accent)]">
                    CORE 0{idx + 1}
                  </span>
                  <h3 className="font-display text-2xl font-bold text-[var(--ux-ink)]">
                    {group.title}
                  </h3>
                  <p className="text-xs text-[var(--ux-ink-2)]">{group.description}</p>
                </div>
                <ul className="space-y-1.5 pt-2 border-t border-[var(--ux-line)] text-xs sm:text-[13px] font-medium text-[var(--ux-ink)]">
                  {group.items.map((item) => (
                    <li key={item}>• {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}

        {/* 5. TRẺ TRUNG — Khối Lệch Nhịp 7+5 Mosaic */}
        {template === 'youthful' && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
            {SKILL_GROUPS.map((group, idx) => {
              const spanClass =
                idx === 0 || idx === 3 ? 'md:col-span-7' : 'md:col-span-5';
              return (
                <div
                  key={group.id}
                  className={`${spanClass} p-6 rounded-2xl bg-[var(--ux-surface)] border-2 border-[#121A15] dark:border-[#5CD1C5]/50 shadow-[5px_5px_0px_#0D9488] dark:shadow-[5px_5px_0px_#169C68] space-y-3`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-2xl font-bold text-[var(--ux-ink)]">
                      {group.title}
                    </h3>
                    <span className="font-mono text-xs font-bold text-[#169C68] dark:text-[#5CE2AE]">
                      #0{idx + 1}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--ux-ink-2)]">
                    {group.description}
                  </p>
                  <p className="font-mono text-xs sm:text-[13px] font-semibold text-[var(--ux-ink)] pt-2 border-t border-dashed border-[var(--ux-line)]">
                    {group.items.join(' · ')}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* 6. HOÀI CỔ — Sổ Tay Máy Chữ */}
        {template === 'retro' && (
          <div className="rounded-2xl border-2 border-dashed border-[#A67B5B] dark:border-[#785535] bg-[#F4ECD8]/90 dark:bg-[#16120E] p-6 sm:p-8 divide-y divide-dashed divide-[#A67B5B]/70 dark:divide-[#5C422B]">
            {SKILL_GROUPS.map((group, idx) => (
              <div
                key={group.id}
                className="py-4 first:pt-0 last:pb-0 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline"
              >
                <div className="md:col-span-4 space-y-0.5">
                  <p className="font-mono text-[11px] font-bold text-[#92400E] dark:text-[#FBBF24]">
                    SPEC SHEET 0{idx + 1}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#2C1810] dark:text-[#F5E6D3]">
                    {group.title}
                  </h3>
                </div>
                <p className="md:col-span-3 text-xs text-[#5C3D2E] dark:text-[#D6B89C]">
                  {group.description}
                </p>
                <p className="md:col-span-5 font-mono text-xs text-[#432818] dark:text-[#FDE68A] leading-relaxed">
                  {group.items.join(' · ')}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Practical AI Agent Workflow */}
      <div
        id="ai-agents"
        className="scroll-mt-24 pt-4 space-y-8 border-t border-[var(--ux-line)]"
      >
        <div className="space-y-2 max-w-3xl pt-4">
          <p className="text-xs font-mono uppercase tracking-[0.12em] font-semibold text-[var(--ux-accent)]">
            Trợ Lý Công Việc Thực Chiến · Claude · Gemini · Codex · Grok
          </p>
          <h3 className="font-display font-semibold text-2xl sm:text-3xl tracking-[-0.015em] text-[var(--ux-ink)]">
            Kinh Nghiệm Sử Dụng AI Agent Hàng Ngày
          </h3>
          <p className="text-sm sm:text-base text-[var(--ux-ink-2)] leading-relaxed text-pretty">
            Thay vì dùng AI theo cảm tính, tôi chia rõ công việc cho từng AI Agent theo đúng điểm
            mạnh — giúp đọc hiểu hệ thống nhanh hơn, giảm lỗi vặt và vẫn giữ quyền kiểm soát hoàn
            toàn ở từng dòng code.
          </p>
        </div>

        {/* Modern uses 12-Col Matrix Table; Introvert uses calm 1-Col list; Others use styled 2x2 Grids */}
        {template === 'modern' ? (
          <div className="rounded-3xl bg-[var(--ux-surface)] shadow-[0_0_0_1px_var(--ux-line),0_20px_44px_-28px_var(--ux-shadow-strong)] overflow-hidden">
            <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3.5 bg-[var(--ux-surface-2)] border-b border-[var(--ux-line)] text-[11px] font-mono uppercase tracking-wider text-[var(--ux-ink-3)]">
              <div className="col-span-3">AI Agent</div>
              <div className="col-span-4">Chuyên Môn Chính</div>
              <div className="col-span-5">Ví Dụ Thực Tế &amp; Kết Quả</div>
            </div>
            <div className="divide-y divide-[var(--ux-line)]">
              {AI_AGENT_EXPERIENCE.map((agent, idx) => (
                <div
                  key={agent.id}
                  className="grid grid-cols-1 md:grid-cols-12 gap-4 px-5 sm:px-6 py-5 items-start transition-colors hover:bg-[var(--ux-surface-2)]/45"
                >
                  <div className="md:col-span-3 space-y-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-xs text-[var(--ux-accent)]">
                        0{idx + 1}.
                      </span>
                      <h4 className="font-display text-2xl font-semibold text-[var(--ux-ink)]">
                        {agent.name}
                      </h4>
                    </div>
                    <p className="text-xs font-mono text-[var(--ux-ink-3)]">
                      {agent.provider}
                    </p>
                  </div>

                  <div className="md:col-span-4 space-y-1.5">
                    <p className="text-sm font-semibold text-[var(--ux-accent)]">
                      {agent.roleSummary}
                    </p>
                    <p className="text-xs sm:text-sm text-[var(--ux-ink-2)] leading-relaxed">
                      {agent.simpleUsage}
                    </p>
                  </div>

                  <div className="md:col-span-5 space-y-2">
                    <ul className="space-y-1.5 text-xs sm:text-[13px] text-[var(--ux-ink)]">
                      {agent.realTaskExamples.map((example) => (
                        <li key={example} className="flex items-start gap-2 leading-relaxed">
                          <span
                            aria-hidden="true"
                            className="text-[var(--ux-accent)] shrink-0"
                          >
                            —
                          </span>
                          <span>{example}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs font-medium text-[var(--ux-mint)]">
                      Kết quả: {agent.projectImpact}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : template === 'introvert' ? (
          <div className="divide-y divide-[var(--ux-line)] border-y border-[var(--ux-line)]">
            {AI_AGENT_EXPERIENCE.map((agent, idx) => (
              <article key={agent.id} className="py-5 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h4 className="font-display text-xl font-medium text-[var(--ux-ink)]">
                    0{idx + 1}. {agent.name} — {agent.roleSummary}
                  </h4>
                  <span className="font-mono text-xs text-[var(--ux-ink-3)]">{agent.provider}</span>
                </div>
                <p className="text-sm text-[var(--ux-ink-2)] leading-[1.8]">
                  {agent.simpleUsage}
                </p>
              </article>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            {AI_AGENT_EXPERIENCE.map((agent, idx) => (
              <article
                key={agent.id}
                className={`p-6 sm:p-7 rounded-2xl flex flex-col justify-between space-y-5 ${
                  template === 'classical'
                    ? 'bg-[#FBF6EC] dark:bg-[#120E0B] border-2 border-[#DFCDAE] dark:border-[#3F2F1D]'
                    : template === 'retro'
                    ? 'bg-[#F4ECD8] dark:bg-[#16120E] border-2 border-dashed border-[#A67B5B] dark:border-[#785535]'
                    : template === 'youthful'
                    ? 'bg-[var(--ux-surface)] border-2 border-[#121A15] dark:border-[#5CE2AE]/50 shadow-[5px_5px_0px_#169C68] dark:shadow-[5px_5px_0px_#0D9488]'
                    : 'soft-card rounded-3xl'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[var(--ux-line)] pb-3.5">
                    <div>
                      <span className="font-mono text-xs text-[var(--ux-accent)] mr-2">
                        0{idx + 1}.
                      </span>
                      <h4 className="inline font-display text-2xl font-semibold text-[var(--ux-ink)]">
                        {agent.name}
                      </h4>
                    </div>
                    <span className="text-xs font-mono text-[var(--ux-ink-3)]">
                      {agent.provider}
                    </span>
                  </div>

                  <p className="text-sm font-semibold text-[var(--ux-accent)]">
                    {agent.roleSummary}
                  </p>

                  <p className="text-sm text-[var(--ux-ink-2)] leading-relaxed">
                    {agent.simpleUsage}
                  </p>

                  <ul className="space-y-2 pt-1 text-[13px] text-[var(--ux-ink)]">
                    {agent.realTaskExamples.map((example) => (
                      <li key={example} className="flex items-start gap-2.5 leading-relaxed">
                        <span
                          aria-hidden="true"
                          className="text-[var(--ux-accent)] shrink-0"
                        >
                          —
                        </span>
                        <span>{example}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-3.5 border-t border-[var(--ux-line)] text-xs font-medium text-[var(--ux-ink)]">
                  Kết quả thực tế: {agent.projectImpact}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* 3 Clear Working Principles with AI */}
        <div
          className={`p-6 sm:p-7 rounded-3xl ${
            template === 'classical'
              ? 'bg-[#FBF6EC] dark:bg-[#120E0B] border-2 border-[#DFCDAE] dark:border-[#3F2F1D]'
              : template === 'retro'
              ? 'bg-[#F4ECD8] dark:bg-[#16120E] border-2 border-dashed border-[#A67B5B] dark:border-[#785535]'
              : 'bg-[var(--ux-surface-2)] shadow-[0_0_0_1px_var(--ux-line)]'
          }`}
        >
          <p className="text-xs font-mono uppercase tracking-[0.12em] font-semibold text-[var(--ux-accent)] mb-4">
            3 Nguyên Tắc Dùng AI An Toàn Trong Dự Án Thật
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 sm:gap-6">
            {AI_AGENT_PRINCIPLES.map((principle) => (
              <div key={principle.id} className="space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--ux-ink)]">
                  {principle.title}
                </h4>
                <p className="text-xs sm:text-[13px] text-[var(--ux-ink-2)] leading-relaxed">
                  {principle.detail}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
