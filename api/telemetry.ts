import {
  applyApiSecurityHeaders,
  hasServerGeminiKey,
  type ServerlessReq,
  type ServerlessRes,
} from './_shared.ts';

export default function handler(_req: ServerlessReq, res: ServerlessRes): void {
  applyApiSecurityHeaders(res);
  res.status(200).json({
    status: 'ok',
    uptimeSec: Math.floor(process.uptime()),
    serverNow: Date.now(),
    buildId: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'vercel-prod',
    boardOnlineRoomsCount: 0,
    cardOnlineRoomsCount: 0,
    activeWsClients: 0,
    usersCount: 0,
    aiConfigured: hasServerGeminiKey(),
  });
}
