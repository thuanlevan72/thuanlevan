export type SiteLocale = 'vi' | 'en';

const LOCALE_STORAGE_KEY = 'thuan_site_locale_v1';

export function loadSiteLocale(): SiteLocale {
  if (typeof window === 'undefined' || !window.localStorage) return 'vi';
  try {
    return window.localStorage.getItem(LOCALE_STORAGE_KEY) === 'en' ? 'en' : 'vi';
  } catch {
    return 'vi';
  }
}

export function saveSiteLocale(locale: SiteLocale): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage errors
  }
}

export const NAV_LABELS: Record<
  SiteLocale,
  Record<'profile' | 'cv' | 'gallery' | 'studio' | 'chronos' | 'finance' | 'game', { label: string; shortLabel?: string }>
> = {
  vi: {
    profile: { label: 'Hồ Sơ' },
    cv: { label: 'CV PDF', shortLabel: 'CV' },
    gallery: { label: 'Triển Lãm Ảnh', shortLabel: 'Ảnh' },
    studio: { label: 'Sáng Tác' },
    chronos: { label: 'ChronosFlow', shortLabel: 'Chronos' },
    finance: { label: 'Tài Chính', shortLabel: 'Tiền' },
    game: { label: 'Game' },
  },
  en: {
    profile: { label: 'Profile' },
    cv: { label: 'CV PDF', shortLabel: 'CV' },
    gallery: { label: 'Gallery', shortLabel: 'Art' },
    studio: { label: 'Studio' },
    chronos: { label: 'ChronosFlow', shortLabel: 'Chronos' },
    finance: { label: 'Finance', shortLabel: 'Money' },
    game: { label: 'Games' },
  },
};

export const HERO_I18N: Record<
  SiteLocale,
  {
    badge: string;
    headline: string;
    bio: string;
    pillarBackend: string;
    pillarDb: string;
    pillarAi: string;
    ctaExplore: string;
    ctaGallery: string;
    themeLight: string;
    themeDark: string;
    connect: string;
  }
> = {
  vi: {
    badge: 'Kiến Trúc Hệ Thống & Tích Hợp AI · MISA SJC',
    headline: 'Xây Dựng Nền Tảng .NET Chịu Tải Cao & Luồng AI Thực Chiến.',
    bio: 'Gần 4 năm làm chủ C# .NET Core 8, Clean Architecture, Oracle/PostgreSQL dưới 50ms và điều phối hệ sinh thái AI Agent (Claude, Gemini, Codex, Grok) trong môi trường ngân hàng, bệnh viện thông minh và AI Media.',
    pillarBackend: 'Trọng Tâm Backend',
    pillarDb: 'Cơ Sở Dữ Liệu',
    pillarAi: 'Điều Phối AI Agent',
    ctaExplore: 'Khám Phá Hệ Thống',
    ctaGallery: 'Mở Triển Lãm Ảnh',
    themeLight: 'Nền Sáng',
    themeDark: 'Nền Tối',
    connect: 'Kết Nối',
  },
  en: {
    badge: 'Systems Architecture & AI Integration · MISA SJC',
    headline: 'Building High-Load .NET Platforms & Production AI Workflows.',
    bio: 'Nearly 4 years mastering C# .NET Core 8, Clean Architecture, sub-50ms Oracle/PostgreSQL tuning, and multi-agent AI orchestration (Claude, Gemini, Codex, Grok) across banking, smart healthcare, and AI Media.',
    pillarBackend: 'Backend Core',
    pillarDb: 'Databases',
    pillarAi: 'AI Orchestration',
    ctaExplore: 'Explore Systems',
    ctaGallery: 'Open Gallery',
    themeLight: 'Light',
    themeDark: 'Dark',
    connect: 'Contact',
  },
};

export const CV_SUMMARY_VI =
  'Kỹ sư hệ thống Senior .NET với gần 4 năm kinh nghiệm thực chiến (từ 08/2022 đến nay) trong việc thiết kế và vận hành các nền tảng doanh nghiệp chịu tải cao: Ngân hàng số & Phòng chống rửa tiền (Smart Form Agribank), Y tế thông minh (Phenikaa MEC với đội ngũ 60 kỹ sư), Công nghệ giáo dục (Lotus & Nguyễn Siêu) và Hệ sinh thái AI Media Generation (MISA OneAI for Family). Thế mạnh cốt lõi về C# .NET Core 8, Clean Architecture, CQRS, tối ưu truy vấn SQL/Oracle/PostgreSQL dưới 50ms, Apache Kafka, Redis và ứng dụng thành thạo AI Agent (Claude, Gemini, Codex, Grok) vào quy trình phát triển phần mềm an toàn.';

export const CV_SUMMARY_EN =
  'Senior .NET Systems Engineer with nearly 4 years of production experience (since 08/2022) designing and operating high-load enterprise platforms across Digital Banking & AML (Smart Form Agribank), Smart Healthcare (Phenikaa MEC, 60-engineer team), EdTech (Lotus & Nguyen Sieu), and AI Media Generation (MISA OneAI for Family). Core strengths include C# .NET Core 8, Clean Architecture, CQRS, sub-50ms SQL/Oracle/PostgreSQL tuning, Apache Kafka, Redis, and safe multi-agent AI orchestration (Claude, Gemini, Codex, Grok).';
