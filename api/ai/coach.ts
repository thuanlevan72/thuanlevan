import { GoogleGenAI, Type } from '@google/genai';

interface ServerlessReq {
  method?: string;
  body?: unknown;
}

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

  const apiKeys = collectKeys(
    process.env.GEMINI_API_KEY,
    process.env.GEMINI_API_KEY_BACKUP
  );
  if (apiKeys.length === 0) {
    res.status(503).json({
      error:
        'Chưa cấu hình GEMINI_API_KEY trên Vercel Environment Variables. Hãy thêm key trong Vercel Settings → Environment Variables và Redeploy.',
    });
    return;
  }

  const body = parseBody(req.body);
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

  const prompt = `Bạn là AI Auto-Planner của ChronosFlow cho người dùng ${userName}.
Mục tiêu: PHẢI LUÔN trả về mảng "suggestedBlocks" gồm 3–6 khối công việc thực tế, không chồng lấn, bằng tiếng Việt để hệ thống TỰ ĐIỀN THẲNG LÊN LỊCH.

Quy tắc thời gian (đơn vị: phút tính từ 00:00, ví dụ 08:30 = 510, 09:00 = 540, 14:00 = 840, 17:30 = 1050):
- Đỉnh cao trí tuệ (ưu tiên Deep Work cognitiveLoad="high"): ${formatMinToHHMM(peakStart)} (${peakStart}) – ${formatMinToHHMM(peakEnd)} (${peakEnd})
- Trũng năng lượng (ưu tiên việc nhẹ cognitiveLoad="low" hoặc họp flexType="meeting"): ${formatMinToHHMM(troughStart)} (${troughStart}) – ${formatMinToHHMM(troughEnd)} (${troughEnd})
- ${protectLunch ? `BẮT BUỘC NÉ GIỜ TRƯA: ${formatMinToHHMM(lunchStart)} (${lunchStart}) – ${formatMinToHHMM(lunchEnd)} (${lunchEnd})` : 'Không bắt buộc né giờ trưa'}
- startMin bội số 15, nằm trong 480..1260; durationMin bội số 15, nằm trong 30..180.
- Nếu có yêu cầu riêng từ người dùng, BẮT BUỘC ưu tiên tạo đúng các khối theo yêu cầu đó.
- Nếu có danh sách đầu việc chưa xếp, ưu tiên dùng đúng title và taskId tương ứng.
- Nếu lịch trống và không có task, hãy lập sẵn một lịch mẫu năng suất cao trong ngày (08:30–18:00).

Yêu cầu từ người dùng: ${userPrompt || '(Tự lập lịch tối ưu nhất cho hôm nay theo nhịp sinh học)'}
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
    res.status(502).json({
      error: lastErr instanceof Error ? lastErr.message : 'Lỗi kết nối Gemini API trên Vercel.',
    });
    return;
  }

  try {
    const parsed = JSON.parse(responseText) as Record<string, unknown>;
    res.status(200).json({ ...parsed, modelUsed, keySlotUsed });
  } catch {
    res.status(502).json({ error: 'Gemini API trả về JSON không hợp lệ.' });
  }
}
