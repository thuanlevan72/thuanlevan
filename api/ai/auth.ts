import {
  ADMIN_SESSION_TTL_MS,
  applyApiSecurityHeaders,
  buildSessionCookie,
  createRateLimiter,
  extractAdminToken,
  getAllowedAdminEmails,
  getClientIp,
  hasServerGeminiKey,
  isAllowedAdminEmail,
  isSecureRequest,
  maskEmail,
  parseBody,
  type ServerlessReq,
  type ServerlessRes,
  signSession,
  verifyPasscode,
  verifySession,
} from '../_shared.ts';

interface GoogleTokenInfo {
  aud?: string;
  iss?: string;
  email?: string;
  email_verified?: string | boolean;
  exp?: string | number;
  name?: string;
  picture?: string;
}

const authRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });

function getGoogleClientId(): string {
  return (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  applyApiSecurityHeaders(res);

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
      adminEmail: session ? allowedEmails[0] : maskEmail(allowedEmails[0]),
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

  const rate = authRateLimiter.check(getClientIp(req));
  if (!rate.allowed) {
    res.setHeader('Retry-After', String(rate.retryAfterSec));
    res.status(429).json({
      error: `Quá nhiều yêu cầu xác thực. Vui lòng thử lại sau ${rate.retryAfterSec}s.`,
    });
    return;
  }

  const body = parseBody<Record<string, unknown>>(req.body);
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
    res.setHeader(
      'Set-Cookie',
      buildSessionCookie(signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000), isSecureRequest(req))
    );
    res.status(200).json({
      ok: true,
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
      error: `Tài khoản ${email} không có quyền Admin. Bạn vẫn có thể dùng Gemini API Key cá nhân.`,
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

  res.setHeader(
    'Set-Cookie',
    buildSessionCookie(signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000), isSecureRequest(req))
  );
  res.status(200).json({
    ok: true,
    email,
    name: typeof info.name === 'string' ? info.name.trim() : null,
    picture: typeof info.picture === 'string' ? info.picture.trim() : null,
    expiresAt: signed.expiresAt,
  });
}
