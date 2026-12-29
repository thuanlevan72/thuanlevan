interface ServerlessReq {
  method?: string;
}

interface ServerlessRes {
  status: (code: number) => ServerlessRes;
  setHeader: (name: string, value: string) => void;
  json: (payload: unknown) => void;
}

export default function handler(_req: ServerlessReq, res: ServerlessRes): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'ok',
    uptimeSec: Math.floor(process.uptime()),
    serverNow: Date.now(),
    buildId: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'vercel-prod',
    boardOnlineRoomsCount: 0,
    cardOnlineRoomsCount: 0,
    activeWsClients: 0,
    usersCount: 0,
    aiConfigured: Boolean(
      (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()) ||
        (process.env.GEMINI_API_KEY_BACKUP && process.env.GEMINI_API_KEY_BACKUP.trim())
    ),
  });
}
