import crypto from 'node:crypto';

export interface ServerlessReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
  socket?: { remoteAddress?: string };
}

export interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

export const DEFAULT_ADMIN_EMAIL = 'thuanlevan72@gmail.com';
export const ADMIN_COOKIE_NAME = 'chronos_admin_session';
export const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_PREFIX = 'chronos-admin-v1';

export interface AdminSessionPayload {
  v: 1;
  email: string;
  name?: string;
  picture?: string;
  iat: number;
  exp: number;
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export interface RateLimiter {
  check: (key: string, nowMs?: number) => RateLimitResult;
}

export function createRateLimiter(options: RateLimiterOptions): RateLimiter {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const buckets = new Map<string, number[]>();
  let lastPruneMs = 0;

  const prune = (now: number) => {
    if (now - lastPruneMs < windowMs && buckets.size < 2000) return;
    lastPruneMs = now;
    const cutoff = now - windowMs;
    for (const [k, timestamps] of buckets.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) buckets.delete(k);
      else buckets.set(k, fresh);
    }
  };

  return {
    check(key: string, nowMs: number = Date.now()): RateLimitResult {
      prune(nowMs);
      const cutoff = nowMs - windowMs;
      const active = (buckets.get(key) ?? []).filter((t) => t > cutoff);
      if (active.length >= maxRequests) {
        const oldest = active[0] ?? nowMs;
        const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - nowMs) / 1000));
        buckets.set(key, active);
        return { allowed: false, remaining: 0, retryAfterSec };
      }
      active.push(nowMs);
      buckets.set(key, active);
      return {
        allowed: true,
        remaining: Math.max(0, maxRequests - active.length),
        retryAfterSec: 0,
      };
    },
  };
}

export function applyApiSecurityHeaders(res: ServerlessRes): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=(), usb=()');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader('Cache-Control', 'no-store');
}

export function getHeader(headers: ServerlessReq['headers'], name: string): string | undefined {
  if (!headers) return undefined;
  const target = name.toLowerCase();
  for (const [k, v] of Object.entries(headers)) {
    if (k.toLowerCase() !== target) continue;
    if (typeof v === 'string') return v;
    if (Array.isArray(v) && typeof v[0] === 'string') return v[0];
    return undefined;
  }
  return undefined;
}

export function getClientIp(req: ServerlessReq): string {
  const trustProxy = Boolean(process.env.VERCEL || process.env.TRUST_PROXY === 'true');
  if (trustProxy) {
    const fwd = getHeader(req.headers, 'x-forwarded-for');
    if (fwd) {
      const first = fwd.split(',')[0]?.trim();
      if (first) return first;
    }
    const real = getHeader(req.headers, 'x-real-ip')?.trim();
    if (real) return real;
  }
  return req.socket?.remoteAddress?.trim() || 'unknown';
}

export function maskEmail(email: string): string {
  const trimmed = String(email || '').trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 0 || atIdx === trimmed.length - 1) return '***';
  const local = trimmed.slice(0, atIdx);
  const domain = trimmed.slice(atIdx + 1);
  const prefix = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${prefix}***@${domain}`;
}

export function getAllowedAdminEmails(): string[] {
  const raw = process.env.ADMIN_EMAILS;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const list = raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0 && s.includes('@'));
    if (list.length > 0) return Array.from(new Set(list));
  }
  return [DEFAULT_ADMIN_EMAIL];
}

export function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && getAllowedAdminEmails().includes(normalized);
}

export function deriveSigningKey(): Buffer | null {
  const seed = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_BACKUP ||
    ''
  ).trim();
  if (!seed) return null;
  return crypto.createHash('sha256').update(`chronosflow-admin-hmac-v1:${seed}`).digest();
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (!k) continue;
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

export function extractAdminToken(headers: ServerlessReq['headers']): string | null {
  const fromHeader = getHeader(headers, 'x-admin-token');
  if (fromHeader && fromHeader.trim()) return fromHeader.trim();
  const fromCookie = parseCookies(getHeader(headers, 'cookie'))[ADMIN_COOKIE_NAME];
  return fromCookie && fromCookie.trim() ? fromCookie.trim() : null;
}

export function signSession(user: {
  email: string;
  name?: string;
  picture?: string;
}): { token: string; expiresAt: number } | null {
  const key = deriveSigningKey();
  if (!key) return null;
  const email = user.email.trim().toLowerCase();
  if (!isAllowedAdminEmail(email)) return null;
  const now = Date.now();
  const expiresAt = now + ADMIN_SESSION_TTL_MS;
  const payload: AdminSessionPayload = {
    v: 1,
    email,
    ...(user.name ? { name: user.name.trim().slice(0, 100) } : {}),
    ...(user.picture ? { picture: user.picture.trim().slice(0, 400) } : {}),
    iat: now,
    exp: expiresAt,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const data = `${TOKEN_PREFIX}.${encodedPayload}`;
  const sig = crypto.createHmac('sha256', key).update(data).digest('base64url');
  return { token: `${data}.${sig}`, expiresAt };
}

export function verifySession(token: string | null): AdminSessionPayload | null {
  if (!token) return null;
  const key = deriveSigningKey();
  if (!key) return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [prefix, encodedPayload, encodedSig] = parts;
  if (prefix !== TOKEN_PREFIX || !encodedPayload || !encodedSig) return null;
  if (!/^[A-Za-z0-9\-_]+$/.test(encodedPayload) || !/^[A-Za-z0-9\-_]+$/.test(encodedSig)) return null;

  const actualSig = Buffer.from(encodedSig, 'base64url');
  const expectedSig = crypto.createHmac('sha256', key).update(`${prefix}.${encodedPayload}`).digest();
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encodedPayload, 'base64url').toString('utf8')
    ) as Partial<AdminSessionPayload>;
    if (parsed.v !== 1 || typeof parsed.email !== 'string' || !isAllowedAdminEmail(parsed.email)) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= Date.now()) {
      return null;
    }
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat)) return null;
    return {
      v: 1,
      email: parsed.email.trim().toLowerCase(),
      ...(typeof parsed.name === 'string' ? { name: parsed.name } : {}),
      ...(typeof parsed.picture === 'string' ? { picture: parsed.picture } : {}),
      iat: parsed.iat,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}

export function verifyPasscode(passcode: unknown): boolean {
  const configured = typeof process.env.ADMIN_PASSCODE === 'string' ? process.env.ADMIN_PASSCODE.trim() : '';
  if (!configured || typeof passcode !== 'string' || !passcode.trim()) return false;
  const a = crypto.createHash('sha256').update(passcode.trim()).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isSecureRequest(req: ServerlessReq): boolean {
  const proto = getHeader(req.headers, 'x-forwarded-proto');
  return Boolean(process.env.VERCEL || proto === 'https');
}

export function buildSessionCookie(token: string, maxAgeSec: number, secure: boolean): string {
  const parts = [
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function parseBody<T = Record<string, unknown>>(raw: unknown): T {
  if (!raw) return {} as T;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return {} as T;
    }
  }
  return (typeof raw === 'object' ? raw : {}) as T;
}

export function extractByokKey(headers: ServerlessReq['headers'], fallback?: unknown): string | null {
  const raw =
    getHeader(headers, 'x-gemini-api-key') ?? (typeof fallback === 'string' ? fallback : undefined);
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || trimmed.length > 256 || /[\s\r\n]/.test(trimmed)) return null;
  return trimmed;
}

export function hasServerGeminiKey(): boolean {
  return Boolean(
    (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) ||
      (process.env.GEMINI_API_KEY_BACKUP && process.env.GEMINI_API_KEY_BACKUP.trim())
  );
}
