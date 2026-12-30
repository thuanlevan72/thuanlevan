import {
  buildCanonicalUrl,
  getRouteSeoMeta,
  parseAppRoute,
} from './portfolioLogic.ts';

function escapeHtmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function resolveOnlineInviteGameLabel(playParam: string): string {
  const p = playParam.trim().toLowerCase();
  if (p === 'chess' || p === 'covua' || p === 'co-vua' || p === 'co_vua') return 'Cờ Vua';
  if (p === 'go' || p === 'covay' || p === 'co-vay' || p === 'co_vay' || p === 'baduk' || p === 'weiqi') {
    return 'Cờ Vây';
  }
  if (p === 'tienlen' || p === 'tien-len' || p === 'tien_len' || p === 'tlmn' || p === 'tlmb') {
    return p === 'tlmb' ? 'Tiến Lên Miền Bắc' : 'Tiến Lên Miền Nam';
  }
  if (p === 'phom' || p === 'tala' || p === 'ta-la' || p === 'ta_la') return 'Phỏm (Tá Lả)';
  return 'Cờ Tướng';
}

function replaceMetaById(html: string, id: string, attr: 'content' | 'href', value: string): string {
  const escaped = escapeHtmlAttr(value);
  const re = new RegExp(`(<(?:meta|link)[^>]*id="${id}"[^>]*${attr}=")[^"]*(")`, 'i');
  if (re.test(html)) {
    return html.replace(re, `$1${escaped}$2`);
  }
  return html;
}

export function injectRouteSeoHtml(
  html: string,
  reqPath: string,
  query: Record<string, string | undefined>,
  origin: string
): string {
  const route = parseAppRoute(reqPath, '');
  const meta = getRouteSeoMeta(route);

  let title = meta.title;
  let description = meta.description;
  const roomRaw = typeof query.room === 'string' ? query.room.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  const playRaw = typeof query.play === 'string' ? query.play.trim() : '';

  if (route === 'game' && roomRaw.length >= 4 && roomRaw.length <= 10) {
    const gameLabel = resolveOnlineInviteGameLabel(playRaw);
    title = `Mời vào phòng #${roomRaw} · ${gameLabel} Online — Thuận Lê Game Hub`;
    description = `Chạm để vào ngay bàn ${gameLabel} Online phòng #${roomRaw} cùng bạn bè (WebSocket độ trễ thấp, không cần cài đặt).`;
  }

  const canonicalUrl = buildCanonicalUrl(origin, meta.path);
  const ogImageUrl = buildCanonicalUrl(origin, '/og-cover.jpg?v=2');

  let out = html.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtmlAttr(title)}</title>`);
  out = replaceMetaById(out, 'canonical-link', 'href', canonicalUrl);
  out = replaceMetaById(
    out,
    'meta-robots',
    'content',
    route === 'not_found' ? 'noindex, nofollow' : 'index, follow'
  );
  out = replaceMetaById(out, 'meta-description', 'content', description);
  out = replaceMetaById(out, 'meta-keywords', 'content', meta.keywords);
  out = replaceMetaById(out, 'og-type', 'content', meta.ogType);
  out = replaceMetaById(out, 'og-url', 'content', canonicalUrl);
  out = replaceMetaById(out, 'og-title', 'content', title);
  out = replaceMetaById(out, 'og-description', 'content', description);
  out = replaceMetaById(out, 'og-image', 'content', ogImageUrl);
  out = replaceMetaById(out, 'og-image-alt', 'content', meta.ogImageAlt);
  out = replaceMetaById(out, 'twitter-title', 'content', title);
  out = replaceMetaById(out, 'twitter-description', 'content', description);
  out = replaceMetaById(out, 'twitter-image', 'content', ogImageUrl);
  out = replaceMetaById(out, 'twitter-image-alt', 'content', meta.ogImageAlt);
  return out;
}
