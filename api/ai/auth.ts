import crypto from 'node:crypto';

interface ServerlessReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

const DEFAULT_ADMIN_EMAIL = 'thuanlevan72@gmail.com';
const ADMIN_COOKIE_NAME = 'chronos_admin_session';
const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_PREFIX = 'chronos-admin-v1';

interface AdminSessionPayload {
  v: 1;
  email: string;
  name?: string;
  picture?: string;
  iat: number;
  exp: number;
}

interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string | number;
  name?: string;
  picture?: string;
}

function getAllowedAdminEmails(): string[] {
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

function isAllowedAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  return Boolean(normalized) && getAllowedAdminEmails().includes(normalized);
}

function deriveSigningKey(): Buffer | null {
  const seed = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_BACKUP ||
    ''
  ).trim();
  if (!seed) return null;
  return crypto.createHash('sha256').update(`chronosflow-admin-hmac-v1:${seed}`).digest();
}

function getHeader(headers: ServerlessReq['headers'], name: string): string | undefined {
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

function parseCookies(header: string | undefined): Record<string, string> {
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

function extractAdminToken(headers: ServerlessReq['headers']): string | null {
  const fromHeader = getHeader(headers, 'x-admin-token');
  if (fromHeader && fromHeader.trim()) return fromHeader.trim();
  const fromCookie = parseCookies(getHeader(headers, 'cookie'))[ADMIN_COOKIE_NAME];
  return fromCookie && fromCookie.trim() ? fromCookie.trim() : null;
}

function signSession(user: {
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

function verifySession(token: string | null): AdminSessionPayload | null {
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
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as Partial<AdminSessionPayload>;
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

function verifyPasscode(passcode: unknown): boolean {
  const configured = typeof process.env.ADMIN_PASSCODE === 'string' ? process.env.ADMIN_PASSCODE.trim() : '';
  if (!configured || typeof passcode !== 'string' || !passcode.trim()) return false;
  const a = crypto.createHash('sha256').update(passcode.trim()).digest();
  const b = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(a, b);
}

function isSecureRequest(req: ServerlessReq): boolean {
  const proto = getHeader(req.headers, 'x-forwarded-proto');
  return Boolean(process.env.VERCEL || proto === 'https');
}

function buildSessionCookie(token: string, maxAgeSec: number, secure: boolean): string {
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

function parseBody(raw: unknown): Record<string, unknown> {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

function hasServerGeminiKey(): boolean {
  return Boolean(
    (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) ||
      (process.env.GEMINI_API_KEY_BACKUP && process.env.GEMINI_API_KEY_BACKUP.trim())
  );
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  const allowedEmails = getAllowedAdminEmails();
  const googleClientId = getGoogleClientId();
  const serverKeyConfigured = hasServerGeminiKey();
  const passcodeEnabled = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());

  if (req.method === 'GET') {
    const session = verifySession(extractAdminToken(req.headers));
    res.status(200).json({
      authenticated: Boolean(session),
      email: session?.email ?? null,
      name: session?.name ?? null,
      picture: session?.picture ?? null,
      expiresAt: session?.exp ?? null,
      adminEmail: allowedEmails[0],
      googleClientId: googleClientId || null,
      serverKeyConfigured,
      passcodeEnabled,
    });
    return;
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', buildSessionCookie('', 0, isSecureRequest(req)));
    res.status(200).json({ ok: true });
    return;
  }

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed.' });
    return;
  }

  const body = parseBody(req.body);
  const mode = typeof body.mode === 'string' ? body.mode.trim().toLowerCase() : 'google';

  if (mode === 'passcode') {
    if (!passcodeEnabled) {
      res.status(403).json({ error: 'Máy chủ chưa bật đăng nhập bằng mã Admin.' });
      return;
    }
    if (!verifyPasscode(body.passcode)) {
      res.status(401).json({ error: 'Mã Admin không chính xác.' });
      return;
    }
    const signed = signSession({ email: allowedEmails[0], name: 'Admin' });
    if (!signed) {
      res.status(503).json({ error: 'Chưa cấu hình ADMIN_SESSION_SECRET hoặc GEMINI_API_KEY trên máy chủ.' });
      return;
    }
    res.setHeader('Set-Cookie', buildSessionCookie(signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000), isSecureRequest(req)));
    res.status(200).json({
      ok: true,
      adminToken: signed.token,
      email: allowedEmails[0],
      name: 'Admin',
      picture: null,
      expiresAt: signed.expiresAt,
    });
    return;
  }

  // Default: Google ID Token verification
  if (!googleClientId) {
    res.status(503).json({
      error: 'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID. Hãy thêm GOOGLE_CLIENT_ID trên Vercel Environment Variables rồi Redeploy.',
    });
    return;
  }
  const credential = typeof body.credential === 'string' ? body.credential.trim() : '';
  if (credential.length < 20) {
    res.status(401).json({ error: 'Thiếu hoặc sai định dạng Google ID Token.' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let info: GoogleTokenInfo;
  try {
    const resp = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
      { method: 'GET', signal: controller.signal }
    );
    if (!resp.ok) {
      res.status(401).json({ error: 'Google ID Token không hợp lệ hoặc đã hết hạn.' });
      return;
    }
    info = (await resp.json()) as GoogleTokenInfo;
  } catch {
    res.status(502).json({ error: 'Không thể xác thực token với Google OAuth.' });
    return;
  } finally {
    clearTimeout(timer);
  }

  if (info.aud !== googleClientId) {
    res.status(401).json({ error: 'Google ID Token không khớp GOOGLE_CLIENT_ID của ứng dụng.' });
    return;
  }
  if (info.iss !== 'https://accounts.google.com' && info.iss !== 'accounts.google.com') {
    res.status(401).json({ error: 'Nguồn phát hành Google ID Token không hợp lệ.' });
    return;
  }
  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  if (!emailVerified || typeof info.email !== 'string' || !info.email.trim()) {
    res.status(401).json({ error: 'Email Google chưa được xác minh.' });
    return;
  }
  const expSec = typeof info.exp === 'number' ? info.exp : Number(info.exp);
  if (!Number.isFinite(expSec) || expSec * 1000 <= Date.now()) {
    res.status(401).json({ error: 'Phiên đăng nhập Google đã hết hạn.' });
    return;
  }

  const email = info.email.trim().toLowerCase();
  if (!isAllowedAdminEmail(email)) {
    res.status(403).json({
      error: `Tài khoản ${email} không có quyền Admin (${allowedEmails.join(', ')}). Bạn vẫn có thể dùng Gemini API Key cá nhân.`,
    });
    return;
  }

  const signed = signSession({
    email,
    name: typeof info.name === 'string' ? info.name : undefined,
    picture: typeof info.picture === 'string' ? info.picture : undefined,
  });
  if (!signed) {
    res.status(503).json({ error: 'Chưa cấu hình khóa ký phiên trên máy chủ.' });
    return;
  }

  res.setHeader('Set-Cookie', buildSessionCookie(signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000), isSecureRequest(req)));
  res.status(200).json({
    ok: true,
    adminToken: signed.token,
    email,
    name: typeof info.name === 'string' ? info.name.trim() : null,
    picture: typeof info.picture === 'string' ? info.picture.trim() : null,
    expiresAt: signed.expiresAt,
  });
}
