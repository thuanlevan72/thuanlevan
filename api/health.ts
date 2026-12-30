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
    service: 'ChronosFlow Vercel Serverless API',
    runtime: 'vercel',
    aiConfigured: hasServerGeminiKey(),
  });
}
