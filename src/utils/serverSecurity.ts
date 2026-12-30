import crypto from 'node:crypto';

export const WORKSPACE_COOKIE_NAME = 'chronos_ws_session';
export const WORKSPACE_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const WORKSPACE_TOKEN_PREFIX = 'chronos-ws-v1';
const MAX_OWNED_WORKSPACE_IDS = 24;

export interface SecurityHeaderOptions {
  isHttps?: boolean;
  isApi?: boolean;
}

export const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self' 'unsafe-inline' blob: https://accounts.google.com/gsi/client; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://accounts.google.com/gsi/style; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https://lh3.googleusercontent.com https://*.googleusercontent.com; media-src 'self' data: blob:; connect-src 'self' ws: wss: https://accounts.google.com https://oauth2.googleapis.com https://fonts.googleapis.com https://fonts.gstatic.com; frame-src 'self' https://accounts.google.com; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'";

/**
 * Neutralizes CSV formula injection (CWE-1236) for strings starting with =, +, -, @
 * (even after leading tab/CR) while leaving numeric values (including negative numbers) untouched.
 */
export function csvEscapeSafe(value: string | number): string {
  if (typeof value === 'number') {
    return String(value);
  }
  const raw = String(value);
  const neutralized = /^[\t\r]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

/**
 * Masks the local part of an email address for unauthenticated public responses.
 */
export function maskEmailForPublic(email: string): string {
  const trimmed = String(email || '').trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const prefix = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

/**
 * Builds consistent HTTP security headers for both Express and Vercel responses.
 */
export function buildSecurityHeaders(options: SecurityHeaderOptions = {}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), geolocation=(), payment=(), usb=()',
    'X-Frame-Options': 'SAMEORIGIN',
  };
  if (options.isHttps) {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  if (!options.isApi) {
    headers['Content-Security-Policy'] = CONTENT_SECURITY_POLICY;
  }
  return headers;
}

function sanitizeWorkspaceIdList(userIds: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const id of userIds) {
    if (typeof id !== 'string') continue;
    const cleaned = id.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleaned.length < 3 || cleaned.length > 48 || seen.has(cleaned)) continue;
    seen.add(cleaned);
    out.push(cleaned);
    if (out.length >= MAX_OWNED_WORKSPACE_IDS) break;
  }
  return out;
}

function deriveWorkspaceKey(secret: string): Buffer | null {
  const trimmed = typeof secret === 'string' ? secret.trim() : '';
  if (!trimmed) return null;
  return crypto.createHash('sha256').update(`chronosflow-ws-hmac-v1:${trimmed}`).digest();
}

interface WorkspaceSessionPayload {
  v: 1;
  ids: string[];
  iat: number;
  exp: number;
}

export function signWorkspaceSession(
  userIds: readonly string[],
  secret: string,
  nowMs: number = Date.now()
): string {
  const key = deriveWorkspaceKey(secret);
  if (!key) {
    throw new Error('Workspace session secret must be a non-empty string.');
  }
  const ids = sanitizeWorkspaceIdList(userIds);
  const payload: WorkspaceSessionPayload = {
    v: 1,
    ids,
    iat: nowMs,
    exp: nowMs + WORKSPACE_SESSION_TTL_MS,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const data = `${WORKSPACE_TOKEN_PREFIX}.${encodedPayload}`;
  const sig = crypto.createHmac('sha256', key).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyWorkspaceSession(
  cookieVal: string | undefined,
  secret: string,
  nowMs: number = Date.now()
): string[] {
  if (typeof cookieVal !== 'string' || !cookieVal.trim()) return [];
  const key = deriveWorkspaceKey(secret);
  if (!key) return [];
  const parts = cookieVal.trim().split('.');
  if (parts.length !== 3) return [];
  const [prefix, encodedPayload, encodedSig] = parts;
  if (prefix !== WORKSPACE_TOKEN_PREFIX || !encodedPayload || !encodedSig) return [];
  if (!/^[A-Za-z0-9\-_]+$/.test(encodedPayload) || !/^[A-Za-z0-9\-_]+$/.test(encodedSig)) {
    return [];
  }
  try {
    const actualSig = Buffer.from(encodedSig, 'base64url');
    const expectedSig = crypto
      .createHmac('sha256', key)
      .update(`${prefix}.${encodedPayload}`)
      .digest();
    if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
      return [];
    }
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<WorkspaceSessionPayload>;
    if (parsed.v !== 1 || !Array.isArray(parsed.ids)) return [];
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= nowMs) {
      return [];
    }
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat)) return [];
    return sanitizeWorkspaceIdList(parsed.ids);
  } catch {
    return [];
  }
}

function isLoopbackHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === '[::1]';
}

/**
 * Validates WebSocket Origin against Host to block Cross-Site WebSocket Hijacking (CSWSH).
 * Allows missing/empty Origin headers for non-browser clients (e.g., CLI/smoke tests).
 */
export function isAllowedWsOrigin(
  originHeader: string | undefined,
  hostHeader: string | undefined
): boolean {
  if (!originHeader || !originHeader.trim()) return true;
  if (!hostHeader || !hostHeader.trim()) return false;
  let parsedOrigin: URL;
  try {
    parsedOrigin = new URL(originHeader.trim());
  } catch {
    return false;
  }
  if (parsedOrigin.protocol !== 'http:' && parsedOrigin.protocol !== 'https:') {
    return false;
  }
  const normalizedHost = hostHeader.trim().toLowerCase();
  if (parsedOrigin.host.toLowerCase() === normalizedHost) {
    return true;
  }
  let parsedHostUrl: URL;
  try {
    parsedHostUrl = new URL(`${parsedOrigin.protocol}//${normalizedHost}`);
  } catch {
    return false;
  }
  return isLoopbackHost(parsedOrigin.hostname) && isLoopbackHost(parsedHostUrl.hostname);
}

/**
 * Resolves the caller IP address safely, ignoring spoofable X-Forwarded-For unless trustProxy is enabled.
 */
export function resolveClientIp(params: {
  forwardedFor?: string | string[];
  remoteAddress?: string;
  trustProxy?: boolean;
}): string {
  if (params.trustProxy) {
    const raw = Array.isArray(params.forwardedFor)
      ? params.forwardedFor[0]
      : params.forwardedFor;
    if (typeof raw === 'string' && raw.trim()) {
      const first = raw.split(',')[0]?.trim();
      if (first) return first;
    }
  }
  return (typeof params.remoteAddress === 'string' && params.remoteAddress.trim()) || 'unknown';
}

const STATIC_ASSET_PREFIXES = ['/assets/', '/audio/', '/fonts/', '/src/'] as const;
const STATIC_ASSET_EXT_RE =
  /\.(?:js|mjs|cjs|css|map|json|wasm|png|jpe?g|gif|webp|avif|svg|ico|mp3|ogg|wav|mp4|webm|ttf|otf|woff2?|webmanifest|txt|xml)$/i;

/**
 * Returns true for paths that refer to static assets (never rewrite to index.html).
 * Prevents stale hashed JS/CSS requests from receiving HTTP 200 text/html responses.
 */
export function isStaticAssetRequestPath(pathname: string): boolean {
  const clean = String(pathname || '').split('?')[0].split('#')[0].trim().toLowerCase();
  if (!clean) return false;
  if (STATIC_ASSET_PREFIXES.some((prefix) => clean.startsWith(prefix))) {
    return true;
  }
  return STATIC_ASSET_EXT_RE.test(clean);
}
