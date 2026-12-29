import crypto from 'node:crypto';

export const DEFAULT_ADMIN_EMAIL = 'thuanlevan72@gmail.com';
export const ADMIN_COOKIE_NAME = 'chronos_admin_session';
export const ADMIN_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const TOKEN_PREFIX = 'chronos-admin-v1';

export type EnvLike = Record<string, string | undefined>;

export interface AdminSessionPayload {
  v: 1;
  email: string;
  name?: string;
  picture?: string;
  iat: number;
  exp: number;
}

export type HeaderMap = Record<string, string | string[] | undefined>;

export function getAllowedAdminEmails(env: EnvLike): string[] {
  const raw = env.ADMIN_EMAILS;
  if (typeof raw === 'string' && raw.trim().length > 0) {
    const list = raw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length > 0 && s.includes('@'));
    if (list.length > 0) return Array.from(new Set(list));
  }
  return [DEFAULT_ADMIN_EMAIL];
}

export function isAllowedAdminEmail(email: string, env: EnvLike): boolean {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  return getAllowedAdminEmails(env).includes(normalized);
}

export function deriveAdminSigningKey(env: EnvLike): Buffer | null {
  const seed = (
    env.ADMIN_SESSION_SECRET ||
    env.GEMINI_API_KEY ||
    env.GEMINI_API_KEY_BACKUP ||
    ''
  ).trim();
  if (!seed) return null;
  return crypto.createHash('sha256').update(`chronosflow-admin-hmac-v1:${seed}`).digest();
}

function base64UrlEncode(input: Buffer | string): string {
  return Buffer.from(input).toString('base64url');
}

function base64UrlDecode(input: string): Buffer | null {
  try {
    if (!input || !/^[A-Za-z0-9\-_]+$/.test(input)) return null;
    return Buffer.from(input, 'base64url');
  } catch {
    return null;
  }
}

export function signAdminSessionToken(
  user: { email: string; name?: string; picture?: string },
  env: EnvLike,
  nowMs = Date.now()
): { token: string; expiresAt: number } | null {
  const key = deriveAdminSigningKey(env);
  if (!key) return null;
  const normalizedEmail = user.email.trim().toLowerCase();
  if (!isAllowedAdminEmail(normalizedEmail, env)) return null;

  const expiresAt = nowMs + ADMIN_SESSION_TTL_MS;
  const payload: AdminSessionPayload = {
    v: 1,
    email: normalizedEmail,
    ...(user.name ? { name: user.name.trim().slice(0, 100) } : {}),
    ...(user.picture ? { picture: user.picture.trim().slice(0, 400) } : {}),
    iat: nowMs,
    exp: expiresAt,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const data = `${TOKEN_PREFIX}.${encodedPayload}`;
  const sig = crypto.createHmac('sha256', key).update(data).digest();
  return {
    token: `${data}.${base64UrlEncode(sig)}`,
    expiresAt,
  };
}

export function verifyAdminSessionToken(
  token: string | null | undefined,
  env: EnvLike,
  nowMs = Date.now()
): AdminSessionPayload | null {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  if (!trimmed) return null;

  const key = deriveAdminSigningKey(env);
  if (!key) return null;

  const parts = trimmed.split('.');
  if (parts.length !== 3) return null;
  const [prefix, encodedPayload, encodedSig] = parts;
  if (prefix !== TOKEN_PREFIX || !encodedPayload || !encodedSig) return null;

  const actualSig = base64UrlDecode(encodedSig);
  if (!actualSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', key)
    .update(`${prefix}.${encodedPayload}`)
    .digest();

  if (actualSig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(actualSig, expectedSig)) return null;

  const payloadBuf = base64UrlDecode(encodedPayload);
  if (!payloadBuf) return null;

  try {
    const parsed = JSON.parse(payloadBuf.toString('utf8')) as Partial<AdminSessionPayload>;
    if (parsed.v !== 1) return null;
    if (typeof parsed.email !== 'string' || !isAllowedAdminEmail(parsed.email, env)) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= nowMs) {
      return null;
    }
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat)) {
      return null;
    }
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

export function parseCookieHeader(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (typeof cookieHeader !== 'string' || !cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const name = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    if (!name) continue;
    try {
      out[name] = decodeURIComponent(rawVal);
    } catch {
      out[name] = rawVal;
    }
  }
  return out;
}

export function extractHeaderString(headers: HeaderMap | undefined, name: string): string | undefined {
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

export function extractAdminTokenFromHeaders(headers: HeaderMap | undefined): string | null {
  const headerToken = extractHeaderString(headers, 'x-admin-token');
  if (headerToken && headerToken.trim()) return headerToken.trim();
  const cookies = parseCookieHeader(extractHeaderString(headers, 'cookie'));
  const cookieToken = cookies[ADMIN_COOKIE_NAME];
  return cookieToken && cookieToken.trim() ? cookieToken.trim() : null;
}

export function extractByokKeyFromHeaders(
  headers: HeaderMap | undefined,
  bodyFallback?: unknown
): string | null {
  const raw =
    extractHeaderString(headers, 'x-gemini-api-key') ??
    (typeof bodyFallback === 'string' ? bodyFallback : undefined);
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || trimmed.length > 256) return null;
  if (/[\s\r\n]/.test(trimmed)) return null;
  return trimmed;
}

export function verifyAdminPasscode(passcode: unknown, env: EnvLike): boolean {
  const configured = typeof env.ADMIN_PASSCODE === 'string' ? env.ADMIN_PASSCODE.trim() : '';
  if (!configured) return false;
  if (typeof passcode !== 'string') return false;
  const candidate = passcode.trim();
  if (!candidate) return false;

  const actualHash = crypto.createHash('sha256').update(candidate).digest();
  const expectedHash = crypto.createHash('sha256').update(configured).digest();
  return crypto.timingSafeEqual(actualHash, expectedHash);
}

export type VerifyGoogleResult =
  | {
      ok: true;
      email: string;
      name?: string;
      picture?: string;
    }
  | {
      ok: false;
      status: 401 | 403 | 502 | 503;
      error: string;
    };

interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string | number;
  name?: string;
  picture?: string;
}

export async function verifyGoogleIdToken(
  credential: unknown,
  expectedClientId: string | undefined,
  env: EnvLike,
  fetchImpl: typeof fetch = fetch,
  nowMs = Date.now()
): Promise<VerifyGoogleResult> {
  const clientId = typeof expectedClientId === 'string' ? expectedClientId.trim() : '';
  if (!clientId) {
    return {
      ok: false,
      status: 503,
      error: 'Máy chủ chưa cấu hình GOOGLE_CLIENT_ID. Hãy thêm GOOGLE_CLIENT_ID vào môi trường rồi thử lại.',
    };
  }
  if (typeof credential !== 'string' || credential.trim().length < 20) {
    return {
      ok: false,
      status: 401,
      error: 'Thiếu hoặc sai định dạng Google ID Token.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  let info: GoogleTokenInfo;
  try {
    const resp = await fetchImpl(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential.trim())}`,
      { method: 'GET', signal: controller.signal }
    );
    if (!resp.ok) {
      return {
        ok: false,
        status: 401,
        error: 'Google ID Token không hợp lệ hoặc đã hết hạn.',
      };
    }
    info = (await resp.json()) as GoogleTokenInfo;
  } catch {
    return {
      ok: false,
      status: 502,
      error: 'Không thể xác thực token với Google OAuth. Vui lòng thử lại.',
    };
  } finally {
    clearTimeout(timer);
  }

  if (info.aud !== clientId) {
    return {
      ok: false,
      status: 401,
      error: 'Google ID Token không khớp GOOGLE_CLIENT_ID của ứng dụng.',
    };
  }
  if (info.iss !== 'https://accounts.google.com' && info.iss !== 'accounts.google.com') {
    return {
      ok: false,
      status: 401,
      error: 'Nguồn phát hành Google ID Token không hợp lệ.',
    };
  }
  const emailVerified = info.email_verified === true || info.email_verified === 'true';
  if (!emailVerified || typeof info.email !== 'string' || !info.email.trim()) {
    return {
      ok: false,
      status: 401,
      error: 'Email Google chưa được xác minh.',
    };
  }
  const expSec = typeof info.exp === 'number' ? info.exp : Number(info.exp);
  if (!Number.isFinite(expSec) || expSec * 1000 <= nowMs) {
    return {
      ok: false,
      status: 401,
      error: 'Phiên đăng nhập Google đã hết hạn. Vui lòng đăng nhập lại.',
    };
  }

  const email = info.email.trim().toLowerCase();
  if (!isAllowedAdminEmail(email, env)) {
    const allowed = getAllowedAdminEmails(env).join(', ');
    return {
      ok: false,
      status: 403,
      error: `Tài khoản ${email} không có quyền Admin (${allowed}). Bạn vẫn có thể dùng Gemini API Key cá nhân.`,
    };
  }

  return {
    ok: true,
    email,
    ...(typeof info.name === 'string' && info.name.trim() ? { name: info.name.trim() } : {}),
    ...(typeof info.picture === 'string' && info.picture.trim() ? { picture: info.picture.trim() } : {}),
  };
}

export type ResolveAiKeysResult =
  | {
      ok: true;
      authMode: 'admin';
      adminEmail: string;
      apiKeys: string[];
    }
  | {
      ok: true;
      authMode: 'byok';
      apiKeys: [string];
    }
  | {
      ok: false;
      status: 401 | 503;
      code: 'AI_AUTH_REQUIRED' | 'SERVER_KEY_MISSING';
      error: string;
    };

export function resolveAiExecutionKeys(params: {
  headers: HeaderMap | undefined;
  bodyUserApiKey?: unknown;
  env: EnvLike;
  serverKeys: string[];
  nowMs?: number;
}): ResolveAiKeysResult {
  const { headers, bodyUserApiKey, env, serverKeys, nowMs = Date.now() } = params;
  const preferredMode = extractHeaderString(headers, 'x-ai-auth-mode')?.trim().toLowerCase();
  const byokKey = extractByokKeyFromHeaders(headers, bodyUserApiKey);

  // Explicit BYOK mode: NEVER touch server keys
  if (preferredMode === 'byok') {
    if (!byokKey) {
      return {
        ok: false,
        status: 401,
        code: 'AI_AUTH_REQUIRED',
        error: 'Gemini API Key cá nhân chưa hợp lệ (tối thiểu 16 ký tự, không có khoảng trắng).',
      };
    }
    return { ok: true, authMode: 'byok', apiKeys: [byokKey] };
  }

  // Check verified Admin session
  const adminToken = extractAdminTokenFromHeaders(headers);
  const verifiedAdmin = verifyAdminSessionToken(adminToken, env, nowMs);
  if (verifiedAdmin) {
    if (serverKeys.length === 0) {
      if (byokKey) {
        return { ok: true, authMode: 'byok', apiKeys: [byokKey] };
      }
      return {
        ok: false,
        status: 503,
        code: 'SERVER_KEY_MISSING',
        error: 'Máy chủ chưa cấu hình GEMINI_API_KEY cho Admin. Hãy cấu hình biến môi trường hoặc nhập API Key cá nhân.',
      };
    }
    return {
      ok: true,
      authMode: 'admin',
      adminEmail: verifiedAdmin.email,
      apiKeys: serverKeys,
    };
  }

  // Unauthenticated caller with valid BYOK key
  if (byokKey) {
    return { ok: true, authMode: 'byok', apiKeys: [byokKey] };
  }

  const allowed = getAllowedAdminEmails(env).join(', ');
  return {
    ok: false,
    status: 401,
    code: 'AI_AUTH_REQUIRED',
    error: `Tính năng Gemini AI yêu cầu đăng nhập Admin (${allowed}) hoặc tự nhập Gemini API Key cá nhân.`,
  };
}
