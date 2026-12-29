import crypto from 'node:crypto';
import { GoogleGenAI, Type } from '@google/genai';

interface ServerlessReq {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  body?: unknown;
}

const DEFAULT_ADMIN_EMAIL = 'thuanlevan72@gmail.com';
const ADMIN_COOKIE_NAME = 'chronos_admin_session';
const TOKEN_PREFIX = 'chronos-admin-v1';

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
  end: () => void;
}

interface IncomingBlock {
  startMin?: number;
  durationMin?: number;
  title?: string;
  flexType?: string;
  cognitiveLoad?: string;
}

interface IncomingTask {
  id?: string;
  title?: string;
  estimatedMinutes?: number;
  cognitiveLoad?: string;
  urgent?: boolean;
  important?: boolean;
}

interface IncomingCoachBody {
  userName?: string;
  userPrompt?: string;
  userApiKey?: string;
  isToday?: boolean;
  targetDateIso?: string;
  currentTimeMin?: number;
  minStartMin?: number;
  protectLunch?: boolean;
  lunchStartMin?: number;
  lunchEndMin?: number;
  energyProfile?: {
    peakStartMin?: number;
    peakEndMin?: number;
    troughStartMin?: number;
    troughEndMin?: number;
  };
  dayBlocks?: IncomingBlock[];
  unscheduledTasks?: IncomingTask[];
}

const DEFAULT_MODEL_CHAIN = [
  'gemini-3.5-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
] as const;

function formatMinToHHMM(min: number): string {
  const safe = Math.max(0, Math.min(24 * 60 - 1, Math.round(min)));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function collectKeys(...rawKeys: Array<string | undefined>): string[] {
  const out: string[] = [];
  for (const raw of rawKeys) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (trimmed.length > 0 && !out.includes(trimmed)) out.push(trimmed);
  }
  return out;
}

function buildModels(primary?: string): string[] {
  const cleaned = typeof primary === 'string' ? primary.trim() : '';
  const ordered = cleaned
    ? [cleaned, ...DEFAULT_MODEL_CHAIN]
    : [...DEFAULT_MODEL_CHAIN];
  return Array.from(new Set(ordered.filter((m) => m.length > 0)));
}

function parseBody(raw: unknown): IncomingCoachBody {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as IncomingCoachBody;
    } catch {
      return {};
    }
  }
  if (typeof raw === 'object') return raw as IncomingCoachBody;
  return {};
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

function verifyAdminSession(headers: ServerlessReq['headers']): string | null {
  const rawToken =
    getHeader(headers, 'x-admin-token')?.trim() ||
    parseCookies(getHeader(headers, 'cookie'))[ADMIN_COOKIE_NAME]?.trim() ||
    '';
  if (!rawToken) return null;
  const seed = (
    process.env.ADMIN_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    process.env.GEMINI_API_KEY_BACKUP ||
    ''
  ).trim();
  if (!seed) return null;
  const parts = rawToken.split('.');
  if (parts.length !== 3) return null;
  const [prefix, encodedPayload, encodedSig] = parts;
  if (prefix !== TOKEN_PREFIX || !encodedPayload || !encodedSig) return null;
  if (!/^[A-Za-z0-9\-_]+$/.test(encodedPayload) || !/^[A-Za-z0-9\-_]+$/.test(encodedSig)) return null;

  const key = crypto.createHash('sha256').update(`chronosflow-admin-hmac-v1:${seed}`).digest();
  const actualSig = Buffer.from(encodedSig, 'base64url');
  const expectedSig = crypto.createHmac('sha256', key).update(`${prefix}.${encodedPayload}`).digest();
  if (actualSig.length !== expectedSig.length || !crypto.timingSafeEqual(actualSig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8')) as {
      v?: number;
      email?: string;
      iat?: number;
      exp?: number;
    };
    if (parsed.v !== 1 || typeof parsed.email !== 'string') return null;
    const email = parsed.email.trim().toLowerCase();
    if (!getAllowedAdminEmails().includes(email)) return null;
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp) || parsed.exp <= Date.now()) {
      return null;
    }
    if (typeof parsed.iat !== 'number' || !Number.isFinite(parsed.iat)) return null;
    return email;
  } catch {
    return null;
  }
}

function extractByokKey(headers: ServerlessReq['headers'], fallback?: unknown): string | null {
  const raw =
    getHeader(headers, 'x-gemini-api-key') ?? (typeof fallback === 'string' ? fallback : undefined);
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || trimmed.length > 256 || /[\s\r\n]/.test(trimmed)) return null;
  return trimmed;
}

export default async function handler(req: ServerlessReq, res: ServerlessRes): Promise<void> {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed. Use POST.' });
    return;
  }

  const body = parseBody(req.body);
  const serverKeys = collectKeys(
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP
  );
  const preferredMode = getHeader(req.headers, 'x-ai-auth-mode')?.trim().toLowerCase();
  const byokKey = extractByokKey(req.headers, body.userApiKey);
  const adminEmail = verifyAdminSession(req.headers);

  let authMode: 'admin' | 'byok';
  let apiKeys: string[];

  if (preferredMode === 'byok') {
    if (!byokKey) {
      res.status(401).json({
        code: 'AI_AUTH_REQUIRED',
        error: 'Gemini API Key cá nhân chưa hợp lệ (tối thiểu 16 ký tự, không có khoảng trắng).',
      });
      return;
    }
    authMode = 'byok';
    apiKeys = [byokKey];
  } else if (adminEmail) {
    if (serverKeys.length > 0) {
      authMode = 'admin';
      apiKeys = serverKeys;
    } else if (byokKey) {
      authMode = 'byok';
      apiKeys = [byokKey];
    } else {
      res.status(503).json({
        code: 'SERVER_KEY_MISSING',
        error:
          'Chưa cấu hình GEMINI_API_KEY trên Vercel Environment Variables. Hãy thêm key trong Vercel Settings → Environment Variables và Redeploy hoặc nhập API Key cá nhân.',
      });
      return;
    }
  } else if (byokKey) {
    authMode = 'byok';
    apiKeys = [byokKey];
  } else {
    res.status(401).json({
      code: 'AI_AUTH_REQUIRED',
      error: `Tính năng Gemini AI yêu cầu đăng nhập Admin (${getAllowedAdminEmails().join(', ')}) hoặc tự nhập Gemini API Key cá nhân.`,
    });
    return;
  }
  const userName = typeof body.userName === 'string' && body.userName.trim()
    ? body.userName.trim().slice(0, 80)
    : 'Người dùng ChronosFlow';
  const userPrompt = typeof body.userPrompt === 'string' ? body.userPrompt.trim().slice(0, 600) : '';
  const peakStart = typeof body.energyProfile?.peakStartMin === 'number' ? body.energyProfile.peakStartMin : 8 * 60 + 30;
  const peakEnd = typeof body.energyProfile?.peakEndMin === 'number' ? body.energyProfile.peakEndMin : 11 * 60 + 30;
  const troughStart = typeof body.energyProfile?.troughStartMin === 'number' ? body.energyProfile.troughStartMin : 13 * 60 + 30;
  const troughEnd = typeof body.energyProfile?.troughEndMin === 'number' ? body.energyProfile.troughEndMin : 15 * 60 + 30;
  const protectLunch = body.protectLunch !== false;
  const lunchStart = typeof body.lunchStartMin === 'number' ? body.lunchStartMin : 12 * 60;
  const lunchEnd = typeof body.lunchEndMin === 'number' ? body.lunchEndMin : 13 * 60;
  const isToday = body.isToday === true;
  const targetDateIso = typeof body.targetDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.targetDateIso.trim())
    ? body.targetDateIso.trim()
    : '';
  const hasCurrentTime = typeof body.currentTimeMin === 'number' && Number.isFinite(body.currentTimeMin);
  const currentTimeMin = hasCurrentTime ? Math.max(0, Math.min(24 * 60 - 1, Math.round(body.currentTimeMin!))) : null;
  const effectiveMinStart = isToday && (typeof body.minStartMin === 'number' || currentTimeMin !== null)
    ? Math.max(
        6 * 60,
        Math.min(
          22 * 60 + 30,
          typeof body.minStartMin === 'number' && Number.isFinite(body.minStartMin)
            ? Math.ceil(body.minStartMin / 15) * 15
            : Math.ceil(currentTimeMin! / 15) * 15
        )
      )
    : null;
  const lunchAlreadyPassed = effectiveMinStart !== null && effectiveMinStart >= lunchEnd;

  const dayBlocks = Array.isArray(body.dayBlocks)
    ? body.dayBlocks
        .filter((b) => b && typeof b === 'object')
        .sort((a, b) => Number(a.startMin ?? 0) - Number(b.startMin ?? 0))
    : [];

  const unscheduledTasks = Array.isArray(body.unscheduledTasks)
    ? body.unscheduledTasks.filter((t) => t && typeof t === 'object').slice(0, 20)
    : [];

  let deepMin = 0;
  let totalMin = 0;
  for (const b of dayBlocks) {
    const dur = Math.max(0, Number(b.durationMin ?? 0));
    totalMin += dur;
    if (String(b.cognitiveLoad ?? '').toLowerCase() === 'high') deepMin += dur;
  }
  const deepRatioPct = totalMin > 0 ? Math.round((deepMin / totalMin) * 100) : 0;

  const scheduleSummary = dayBlocks
    .slice(0, 40)
    .map((b) => {
      const s = Number(b.startMin ?? 0);
      const d = Math.max(0, Number(b.durationMin ?? 0));
      return `- ${formatMinToHHMM(s)}–${formatMinToHHMM(s + d)} | ${String(b.title ?? 'Khối công việc').slice(0, 120)} [${String(b.flexType ?? 'soft')}, trí lực: ${String(b.cognitiveLoad ?? 'medium')}]`;
    })
    .join('\n');

  const taskSummary = unscheduledTasks
    .map(
      (t) =>
        `- id="${String(t.id ?? '')}" | ${String(t.title ?? '').slice(0, 100)} (${Number(t.estimatedMinutes ?? 45)}p, trí lực: ${String(t.cognitiveLoad ?? 'medium')}, urgent=${Boolean(t.urgent)}, important=${Boolean(t.important)})`
    )
    .join('\n');

  const timeAwarenessBlock =
    isToday && effectiveMinStart !== null
      ? `NGÀY ĐANG LẬP LỊCH: ${targetDateIso || 'Hôm nay'} (HÔM NAY). Giờ hiện tại: ${formatMinToHHMM(currentTimeMin ?? effectiveMinStart)}.
QUY TẮC BẮT BUỘC (GIỜ HIỆN TẠI):
- TUYỆT ĐỐI KHÔNG lập bất kỳ khối nào có startMin < ${effectiveMinStart} (${formatMinToHHMM(effectiveMinStart)})!
- Mọi khung giờ buổi sáng/trưa đã qua (${formatMinToHHMM(effectiveMinStart)} trở về trước) PHẢI BỎ QUA HOÀN TOÀN.
- Chỉ trả về 1–4 khối thực tế cho thời gian CÒN LẠI hôm nay từ ${formatMinToHHMM(effectiveMinStart)} (${effectiveMinStart}) đến 22:30 (1350).
- ${lunchAlreadyPassed ? 'Giờ ăn trưa đã qua, KHÔNG tạo khối nghỉ/ăn trưa.' : protectLunch ? `NÉ GIỜ TRƯA: ${formatMinToHHMM(lunchStart)} (${lunchStart}) – ${formatMinToHHMM(lunchEnd)} (${lunchEnd}).` : 'Không bắt buộc né giờ trưa.'}`
      : `NGÀY ĐANG LẬP LỊCH: ${targetDateIso || 'Ngày mục tiêu'} (ngày tương lai / nguyên ngày).
- startMin bội số 15, nằm trong 480..1260; durationMin bội số 15, nằm trong 30..180.
- ${protectLunch ? `BẮT BUỘC NÉ GIỜ TRƯA: ${formatMinToHHMM(lunchStart)} (${lunchStart}) – ${formatMinToHHMM(lunchEnd)} (${lunchEnd})` : 'Không bắt buộc né giờ trưa'}
- Mục tiêu: trả về mảng "suggestedBlocks" gồm 3–6 khối công việc thực tế, không chồng lấn.`;

  const prompt = `Bạn là AI Auto-Planner của ChronosFlow cho người dùng ${userName}.
Mục tiêu: PHẢI LUÔN trả về mảng "suggestedBlocks" không chồng lấn bằng tiếng Việt để hệ thống TỰ ĐIỀN THẲNG LÊN LỊCH.

Quy tắc thời gian (đơn vị: phút tính từ 00:00, ví dụ 08:30 = 510, 14:00 = 840, 17:15 = 1035, 19:00 = 1140):
${timeAwarenessBlock}
- Đỉnh cao trí tuệ (ưu tiên Deep Work cognitiveLoad="high"): ${formatMinToHHMM(peakStart)} (${peakStart}) – ${formatMinToHHMM(peakEnd)} (${peakEnd})
- Trũng năng lượng (ưu tiên việc nhẹ cognitiveLoad="low" hoặc họp flexType="meeting"): ${formatMinToHHMM(troughStart)} (${troughStart}) – ${formatMinToHHMM(troughEnd)} (${troughEnd})
- Nếu có yêu cầu riêng từ người dùng, BẮT BUỘC ưu tiên tạo đúng các khối theo yêu cầu đó (nhưng nếu là hôm nay thì vẫn không xếp vào giờ đã qua trừ khi user ghi rõ giờ).
- Nếu có danh sách đầu việc chưa xếp, ưu tiên dùng đúng title và taskId tương ứng.
- Nếu lịch trống và không có task, hãy lập lịch thực tế phù hợp đúng khung giờ còn lại.

Yêu cầu từ người dùng: ${userPrompt || (isToday && effectiveMinStart !== null ? `(Lập lịch thực tế cho phần còn lại hôm nay từ ${formatMinToHHMM(effectiveMinStart)} đến tối)` : '(Tự lập lịch tối ưu nhất theo nhịp sinh học)')}
Tỷ lệ Deep Work hiện tại: ${deepRatioPct}%
Lịch hiện có:
${scheduleSummary || '(Chưa có khối thời gian nào)'}
Kho đầu việc chưa xếp:
${taskSummary || '(Không có đầu việc chờ)'}`;

  const candidateModels = buildModels(process.env.GEMINI_MODEL);
  let responseText: string | undefined;
  let modelUsed = candidateModels[0];
  let keySlotUsed = 1;
  let lastErr: unknown = null;

  for (let keyIdx = 0; keyIdx < apiKeys.length && !responseText; keyIdx += 1) {
    const ai = new GoogleGenAI({
      apiKey: apiKeys[keyIdx],
      httpOptions: { timeout: 12000, headers: { 'User-Agent': 'aistudio-build' } },
    });
    for (const model of candidateModels) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                recommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                energyRiskLevel: { type: Type.STRING },
                suggestedBlocks: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      startMin: { type: Type.INTEGER },
                      durationMin: { type: Type.INTEGER },
                      flexType: { type: Type.STRING },
                      cognitiveLoad: { type: Type.STRING },
                      taskId: { type: Type.STRING },
                      notes: { type: Type.STRING },
                    },
                    required: ['title', 'startMin', 'durationMin', 'flexType', 'cognitiveLoad'],
                  },
                },
              },
              required: ['headline', 'recommendations', 'energyRiskLevel', 'suggestedBlocks'],
            },
          },
        });
        if (response.text) {
          responseText = response.text;
          modelUsed = model;
          keySlotUsed = keyIdx + 1;
          break;
        }
      } catch (err) {
        lastErr = err;
      }
    }
  }

  if (!responseText) {
    const rawMsg = lastErr instanceof Error ? lastErr.message : 'Lỗi kết nối Gemini API trên Vercel.';
    const errorMsg =
      authMode === 'byok'
        ? `API Key cá nhân không hợp lệ hoặc hết hạn mức Gemini: ${rawMsg}`
        : rawMsg;
    res.status(502).json({ error: errorMsg, authMode });
    return;
  }

  try {
    const parsed = JSON.parse(responseText) as Record<string, unknown>;
    res.status(200).json({
      ...parsed,
      modelUsed,
      keySlotUsed,
      authMode,
      ...(authMode === 'admin' && adminEmail ? { adminEmail } : {}),
    });
  } catch {
    res.status(502).json({ error: 'Gemini API trả về JSON không hợp lệ.' });
  }
}
