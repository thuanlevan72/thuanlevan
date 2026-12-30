import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { GoogleGenAI, Type } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import {
  OnlineBoardRoomManager,
  type PersistedOnlineRoom,
} from './src/utils/onlineBoardRoomManager.ts';
import {
  BOARD_WS_PATH,
  type OnlineBoardGameType,
  type OnlineClientMessage,
  type OnlineServerMessage,
} from './src/utils/onlineBoardProtocol.ts';
import {
  OnlineCardRoomManager,
  type PersistedCardRoom,
} from './src/utils/onlineCardRoomManager.ts';
import {
  CARD_WS_PATH,
  type OnlineCardClientMessage,
  type OnlineCardGameType,
  type OnlineCardServerMessage,
} from './src/utils/onlineCardProtocol.ts';
import type { ChronosDatabase } from './src/utils/chronosTypes.ts';
import { createInitialChronosDatabase } from './src/utils/chronosSeed.ts';
import {
  computeDeepVsShallowStats,
  formatMinToHHMM,
} from './src/utils/chronosEngine.ts';
import {
  isViteClientModuleId,
  patchViteClientWithoutHmr,
} from './src/utils/viteClientPatch.ts';
import { injectRouteSeoHtml } from './src/utils/seoHtmlInjector.ts';
import { parseAppRoute } from './src/utils/portfolioLogic.ts';
import { createRateLimiter } from './src/utils/apiRateLimiter.ts';
import {
  buildSecurityHeaders,
  csvEscapeSafe,
  isAllowedWsOrigin,
  isStaticAssetRequestPath,
  maskEmailForPublic,
  resolveClientIp,
  signWorkspaceSession,
  verifyWorkspaceSession,
  WORKSPACE_COOKIE_NAME,
  WORKSPACE_SESSION_TTL_MS,
} from './src/utils/serverSecurity.ts';
import {
  buildGeminiCandidateModels,
  collectGeminiApiKeys,
} from './src/utils/geminiFallback.ts';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_TTL_MS,
  extractAdminTokenFromHeaders,
  getAllowedAdminEmails,
  parseCookieHeader,
  resolveAiExecutionKeys,
  signAdminSessionToken,
  verifyAdminPasscode,
  verifyAdminSessionToken,
  verifyGoogleIdToken,
} from './src/utils/aiAuth.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const USERS_DIR = path.join(DATA_DIR, 'users');
const LEGACY_DB_FILE = path.join(DATA_DIR, 'chronosflow-db.json');
const BOARD_ROOMS_FILE = path.join(DATA_DIR, 'board-online-rooms.json');
const CARD_ROOMS_FILE = path.join(DATA_DIR, 'card-online-rooms.json');

let writeQueue: Promise<unknown> = Promise.resolve();

function sanitizeUserId(raw: unknown): string {
  if (typeof raw !== 'string') return 'guest-default';
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
  if (cleaned.length < 3 || cleaned.length > 48) return 'guest-default';
  return cleaned;
}

function getUserDbFile(userId: string): string {
  return path.join(USERS_DIR, `${sanitizeUserId(userId)}.json`);
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(USERS_DIR)) {
    fs.mkdirSync(USERS_DIR, { recursive: true });
  }
}

function writeUserDbAtomic(userId: string, db: ChronosDatabase): ChronosDatabase {
  ensureDataDir();
  const safeId = sanitizeUserId(userId);
  const filePath = getUserDbFile(safeId);
  const stamped: ChronosDatabase = {
    ...db,
    userId: safeId,
    lastSavedAt: new Date().toISOString(),
  };
  const tmpFile = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(stamped, null, 2), 'utf8');
  fs.renameSync(tmpFile, filePath);
  return stamped;
}

function readOrSeedUserDb(
  userId: string,
  seedHints?: { userName?: string; userRole?: string; workspaceName?: string }
): ChronosDatabase {
  ensureDataDir();
  const safeId = sanitizeUserId(userId);
  const filePath = getUserDbFile(safeId);
  if (!fs.existsSync(filePath)) {
    const initial = createInitialChronosDatabase({
      userId: safeId,
      userName: seedHints?.userName,
      userRole: seedHints?.userRole,
      workspaceName: seedHints?.workspaceName,
    });
    return writeUserDbAtomic(safeId, initial);
  }
  try {
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as ChronosDatabase;
    if (!parsed || !Array.isArray(parsed.tasks) || !Array.isArray(parsed.blocks)) {
      throw new Error('Invalid local JSON database schema');
    }
    return { ...parsed, userId: safeId };
  } catch (err) {
    console.error(`[ChronosFlow DB] Corrupted DB for ${safeId}, backing up and re-seeding:`, err);
    if (fs.existsSync(filePath)) {
      fs.copyFileSync(filePath, `${filePath}.bak-${Date.now()}`);
    }
    return writeUserDbAtomic(
      safeId,
      createInitialChronosDatabase({
        userId: safeId,
        userName: seedHints?.userName,
        userRole: seedHints?.userRole,
        workspaceName: seedHints?.workspaceName,
      })
    );
  }
}

function listAllUserWorkspaces(): Array<{
  userId: string;
  userName: string;
  userRole: string;
  workspaceName: string;
  lastSavedAt: string;
}> {
  ensureDataDir();
  const files = fs.readdirSync(USERS_DIR).filter((f) => f.endsWith('.json'));
  const summaries: Array<{
    userId: string;
    userName: string;
    userRole: string;
    workspaceName: string;
    lastSavedAt: string;
  }> = [];

  for (const file of files) {
    try {
      const raw = fs.readFileSync(path.join(USERS_DIR, file), 'utf8');
      const parsed = JSON.parse(raw) as Partial<ChronosDatabase>;
      const uid = file.replace(/\.json$/, '');
      if (parsed && typeof parsed.userName === 'string') {
        summaries.push({
          userId: uid,
          userName: parsed.userName,
          userRole: parsed.userRole ?? 'Member',
          workspaceName: parsed.workspaceName ?? `ChronosFlow · ${parsed.userName}`,
          lastSavedAt: parsed.lastSavedAt ?? '',
        });
      }
    } catch {
      // Skip unreadable file
    }
  }

  return summaries.sort((a, b) => b.lastSavedAt.localeCompare(a.lastSavedAt));
}

function resolveUserIdFromRequest(req: express.Request): string {
  const fromQuery = typeof req.query.userId === 'string' ? req.query.userId : undefined;
  const fromHeader = req.header('x-chronos-user');
  const fromBody =
    req.body && typeof (req.body as { userId?: unknown }).userId === 'string'
      ? (req.body as { userId: string }).userId
      : undefined;
  return sanitizeUserId(fromQuery ?? fromHeader ?? fromBody ?? 'guest-default');
}

function enqueueDbTask<T>(fn: () => T | Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => {});
  return next;
}

function isValidChronosDbPayload(body: unknown): body is ChronosDatabase {
  if (!body || typeof body !== 'object') return false;
  const candidate = body as Partial<ChronosDatabase>;
  return (
    Array.isArray(candidate.okrs) &&
    Array.isArray(candidate.projects) &&
    Array.isArray(candidate.tasks) &&
    Array.isArray(candidate.blocks) &&
    typeof candidate.energyProfile === 'object' &&
    candidate.energyProfile !== null &&
    typeof candidate.rpg === 'object' &&
    candidate.rpg !== null
  );
}

function csvEscape(value: string | number): string {
  return csvEscapeSafe(value);
}

const WORKSPACE_SESSION_SECRET =
  (process.env.ADMIN_SESSION_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
const MAX_WORKSPACES = 200;
const MAX_WS_CONNECTIONS_PER_IP = 20;
const MAX_SSE_CONNECTIONS_PER_IP = 10;
const TRUST_PROXY = process.env.TRUST_PROXY === 'true' || Boolean(process.env.VERCEL);

function getReqIp(req: http.IncomingMessage): string {
  return resolveClientIp({
    forwardedFor: req.headers['x-forwarded-for'],
    remoteAddress: req.socket.remoteAddress,
    trustProxy: TRUST_PROXY,
  });
}

function isHttpsRequest(req: express.Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return req.secure || proto === 'https';
}

function getWorkspaceAccess(req: express.Request): { isAdmin: boolean; ownedIds: Set<string> } {
  const session = verifyAdminSessionToken(
    extractAdminTokenFromHeaders(req.headers),
    process.env
  );
  const cookies = parseCookieHeader(
    typeof req.headers.cookie === 'string' ? req.headers.cookie : undefined
  );
  const owned = verifyWorkspaceSession(cookies[WORKSPACE_COOKIE_NAME], WORKSPACE_SESSION_SECRET);
  return {
    isAdmin: Boolean(session),
    ownedIds: new Set(owned),
  };
}

function setWorkspaceCookie(req: express.Request, res: express.Response, ownedIds: Set<string>): void {
  const token = signWorkspaceSession(Array.from(ownedIds), WORKSPACE_SESSION_SECRET);
  const maxAgeSec = Math.floor(WORKSPACE_SESSION_TTL_MS / 1000);
  const parts = [
    `${WORKSPACE_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure');
  }
  res.append('Set-Cookie', parts.join('; '));
}

const DEV_BOOT_BUILT_AT = new Date().toISOString();
const DEV_BOOT_BUILD_ID = `dev-${Date.now().toString(36)}`;

function applyNoCacheHeaders(res: express.Response): void {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

function readServerBuildInfo(distDir: string): {
  buildId: string;
  builtAt: string;
  mode: 'production' | 'development';
} {
  if (process.env.NODE_ENV === 'production') {
    const versionFile = path.join(distDir, 'version.json');
    try {
      if (fs.existsSync(versionFile)) {
        const parsed = JSON.parse(fs.readFileSync(versionFile, 'utf8')) as {
          buildId?: string;
          builtAt?: string;
        };
        if (typeof parsed.buildId === 'string' && parsed.buildId.trim()) {
          return {
            buildId: parsed.buildId.trim(),
            builtAt:
              typeof parsed.builtAt === 'string' && parsed.builtAt.trim()
                ? parsed.builtAt.trim()
                : DEV_BOOT_BUILT_AT,
            mode: 'production',
          };
        }
      }
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        const stat = fs.statSync(indexFile);
        return {
          buildId: `prod-${Math.floor(stat.mtimeMs).toString(36)}`,
          builtAt: stat.mtime.toISOString(),
          mode: 'production',
        };
      }
    } catch {
      // Fallback to boot id
    }
    return {
      buildId: DEV_BOOT_BUILD_ID,
      builtAt: DEV_BOOT_BUILT_AT,
      mode: 'production',
    };
  }

  return {
    buildId: process.env.CHRONOS_DEV_BUILD_ID || DEV_BOOT_BUILD_ID,
    builtAt: process.env.CHRONOS_DEV_BUILT_AT || DEV_BOOT_BUILT_AT,
    mode: 'development',
  };
}

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    process.env.CHRONOS_DEV_BUILD_ID ||= DEV_BOOT_BUILD_ID;
    process.env.CHRONOS_DEV_BUILT_AT ||= DEV_BOOT_BUILT_AT;
  }

  // Clean up old shared single-user DB if present so every user operates isolated under data/users/
  ensureDataDir();
  if (fs.existsSync(LEGACY_DB_FILE)) {
    try {
      fs.unlinkSync(LEGACY_DB_FILE);
    } catch {
      // Ignore cleanup failure
    }
  }

  const distDir = path.resolve(process.cwd(), 'dist');
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Security headers (including CSP on HTML responses and HSTS on HTTPS)
  app.use((req, res, next) => {
    const secHeaders = buildSecurityHeaders({
      isHttps: isHttpsRequest(req),
      isApi: req.path.startsWith('/api/'),
    });
    for (const [k, v] of Object.entries(secHeaders)) {
      res.setHeader(k, v);
    }
    next();
  });

  // Zero-dependency gzip compression for JSON & HTML responses >= 1KB (skips SSE & binary)
  app.use((req, res, next) => {
    const accept = String(req.headers['accept-encoding'] || '');
    if (
      !accept.includes('gzip') ||
      req.path.endsWith('/events') ||
      req.path.startsWith('/ws/')
    ) {
      next();
      return;
    }
    const origSend = res.send.bind(res);
    res.send = function gzipSend(body?: unknown) {
      try {
        if (
          res.headersSent ||
          res.getHeader('Content-Encoding') ||
          body === undefined ||
          body === null
        ) {
          return origSend(body);
        }
        const ct = String(res.getHeader('Content-Type') || '');
        const isCompressible =
          ct.includes('application/json') ||
          ct.includes('text/html') ||
          ct.includes('text/plain') ||
          ct.includes('application/javascript') ||
          typeof body === 'string' ||
          (!ct && typeof body === 'object' && !Buffer.isBuffer(body));
        if (!isCompressible) return origSend(body);
        const buf = Buffer.isBuffer(body)
          ? body
          : typeof body === 'string'
          ? Buffer.from(body, 'utf8')
          : Buffer.from(JSON.stringify(body), 'utf8');
        if (buf.byteLength < 1024) return origSend(body);
        const gz = zlib.gzipSync(buf);
        if (!ct && typeof body === 'object') {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(gz.byteLength));
        return origSend(gz);
      } catch {
        return origSend(body);
      }
    } as typeof res.send;
    next();
  });

  // Per-IP sliding-window API rate limiters
  const authRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 10 });
  const aiRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 20 });
  const dbWriteRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 120 });
  const rpcRateLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 240 });
  const enforceRate = (
    limiter: ReturnType<typeof createRateLimiter>,
    req: express.Request,
    res: express.Response
  ): boolean => {
    const ip = getReqIp(req);
    const check = limiter.check(ip);
    if (!check.allowed) {
      res.setHeader('Retry-After', String(check.retryAfterSec));
      res.status(429).json({
        error: `Quá nhiều yêu cầu. Vui lòng thử lại sau ${check.retryAfterSec}s.`,
      });
      return false;
    }
    return true;
  };

  app.get('/api/version', (_req, res) => {
    applyNoCacheHeaders(res);
    res.json(readServerBuildInfo(distDir));
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/version.json', (_req, res) => {
      applyNoCacheHeaders(res);
      res.json(readServerBuildInfo(distDir));
    });
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'ChronosFlow Server (Per-User Storage & Online Board Games)',
      wsPath: BOARD_WS_PATH,
      aiConfigured: collectGeminiApiKeys(
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_API_KEY_BACKUP
      ).length > 0,
    });
  });

  const boardRooms = new OnlineBoardRoomManager();

  const loadPersistedBoardRooms = (): void => {
    ensureDataDir();
    if (!fs.existsSync(BOARD_ROOMS_FILE)) return;
    try {
      const raw = fs.readFileSync(BOARD_ROOMS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        boardRooms.importPersistedState(parsed as PersistedOnlineRoom[], {
          markDisconnectedOnBoot: true,
        });
      }
    } catch (err) {
      console.error('[OnlineBoard] Failed to restore persisted rooms:', err);
    }
  };

  let persistRoomsTimer: ReturnType<typeof setTimeout> | null = null;

  const flushPersistBoardRoomsSync = (): void => {
    if (persistRoomsTimer) {
      clearTimeout(persistRoomsTimer);
      persistRoomsTimer = null;
    }
    try {
      ensureDataDir();
      const snapshotList = boardRooms.exportPersistedState();
      const tmpFile = `${BOARD_ROOMS_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(snapshotList), 'utf8');
      fs.renameSync(tmpFile, BOARD_ROOMS_FILE);
    } catch (err) {
      console.error('[OnlineBoard] Failed to persist rooms to disk:', err);
    }
  };

  const schedulePersistBoardRooms = (): void => {
    if (persistRoomsTimer) return;
    persistRoomsTimer = setTimeout(() => {
      persistRoomsTimer = null;
      flushPersistBoardRoomsSync();
    }, 250);
    persistRoomsTimer.unref();
  };

  loadPersistedBoardRooms();

  interface WsClientMeta {
    token: string;
    lobbyFilter?: OnlineBoardGameType;
    isAlive: boolean;
  }

  interface SseClientMeta {
    res: express.Response;
    token: string;
    lobbyFilter?: OnlineBoardGameType;
  }

  const socketToClient = new Map<WebSocket, WsClientMeta>();
  const tokenToSockets = new Map<string, Set<WebSocket>>();
  const tokenToSseClients = new Map<string, Set<SseClientMeta>>();
  const wsIpCounts = new Map<string, number>();
  const sseIpCounts = new Map<string, number>();

  const incIpCount = (map: Map<string, number>, ip: string): number => {
    const next = (map.get(ip) ?? 0) + 1;
    map.set(ip, next);
    return next;
  };

  const decIpCount = (map: Map<string, number>, ip: string): void => {
    const next = (map.get(ip) ?? 0) - 1;
    if (next <= 0) {
      map.delete(ip);
    } else {
      map.set(ip, next);
    }
  };

  const sendWs = (ws: WebSocket, msg: OnlineServerMessage): void => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  };

  const sendSse = (res: express.Response, msg: OnlineServerMessage): void => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(msg)}\n\n`);
    }
  };

  const sendToToken = (token: string, msg: OnlineServerMessage): void => {
    const raw = JSON.stringify(msg);
    const sockets = tokenToSockets.get(token);
    if (sockets) {
      for (const sock of sockets) {
        if (sock.readyState === WebSocket.OPEN) {
          sock.send(raw);
        }
      }
    }
    const sseSet = tokenToSseClients.get(token);
    if (sseSet) {
      for (const client of sseSet) {
        if (!client.res.writableEnded) {
          client.res.write(`data: ${raw}\n\n`);
        }
      }
    }
  };

  const hasAnyActiveConnection = (token: string): boolean => {
    const wsCount = tokenToSockets.get(token)?.size ?? 0;
    const sseCount = tokenToSseClients.get(token)?.size ?? 0;
    return wsCount > 0 || sseCount > 0;
  };

  const broadcastRoom = (roomCode: string, tokens: string[]): void => {
    for (const token of tokens) {
      if (boardRooms.isPlayerSuspended(token)) continue;
      const snapshot = boardRooms.getSnapshotForToken(roomCode, token);
      if (snapshot) {
        sendToToken(token, { type: 'room_state', snapshot });
      }
    }
  };

  const broadcastLobby = (): void => {
    for (const [sock, meta] of socketToClient.entries()) {
      if (sock.readyState === WebSocket.OPEN) {
        sendWs(sock, {
          type: 'lobby_rooms',
          rooms: boardRooms.listPublicRooms(meta.lobbyFilter),
        });
      }
    }
    for (const sseSet of tokenToSseClients.values()) {
      for (const client of sseSet) {
        if (!client.res.writableEnded) {
          sendSse(client.res, {
            type: 'lobby_rooms',
            rooms: boardRooms.listPublicRooms(client.lobbyFilter),
          });
        }
      }
    }
  };

  const sanitizeClientToken = (raw: unknown): string => {
    if (typeof raw === 'string') {
      const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleaned.length >= 6 && cleaned.length <= 64) {
        return cleaned;
      }
    }
    return `pl-${crypto.randomBytes(8).toString('hex')}`;
  };

  const executeOnlineAction = (
    token: string,
    msg: OnlineClientMessage,
    onDirect: (directMsg: OnlineServerMessage) => void
  ): void => {
    const handleRoomResult = (
      res: ReturnType<OnlineBoardRoomManager['createRoom']>,
      options?: { notifyLeftToken?: { token: string; roomCode: string } }
    ) => {
      if (!res.ok) {
        onDirect({
          type: 'error',
          code: res.code,
          message: res.message,
          ...(res.targetGameType ? { targetGameType: res.targetGameType } : {}),
        });
        return;
      }
      if (res.extraAffectedRooms) {
        for (const extra of res.extraAffectedRooms) {
          broadcastRoom(extra.roomCode, extra.affectedTokens);
        }
      }
      if (options?.notifyLeftToken) {
        const leftMsg: OnlineServerMessage = {
          type: 'room_left',
          roomCode: options.notifyLeftToken.roomCode,
        };
        sendToToken(options.notifyLeftToken.token, leftMsg);
        onDirect(leftMsg);
      }
      broadcastRoom(res.roomCode, res.affectedTokens);
      if (res.broadcastLobby) {
        broadcastLobby();
      }
      schedulePersistBoardRooms();
    };

    switch (msg.type) {
      case 'create_room': {
        handleRoomResult(
          boardRooms.createRoom(token, msg.playerName, {
            gameType: msg.gameType,
            seatPref: msg.seatPref,
            isPublic: msg.isPublic,
            timeControl: msg.timeControl,
            boardSize: msg.boardSize,
          })
        );
        break;
      }
      case 'join_room': {
        handleRoomResult(
          boardRooms.joinRoom(token, msg.roomCode, msg.playerName, {
            asSpectator: msg.asSpectator,
            expectedGameType: msg.expectedGameType,
          })
        );
        break;
      }
      case 'quick_match': {
        handleRoomResult(
          boardRooms.quickMatch(token, msg.gameType, msg.playerName, msg.timeControl)
        );
        break;
      }
      case 'leave_room': {
        const prevCode = msg.roomCode || boardRooms.getPlayerRoomCode(token) || '';
        const res = boardRooms.leaveRoom(token, prevCode, { keepSeat: Boolean(msg.keepSeat) });
        handleRoomResult(res, {
          notifyLeftToken: { token, roomCode: res.ok ? res.roomCode : prevCode },
        });
        break;
      }
      case 'make_move': {
        handleRoomResult(
          boardRooms.submitMove(token, msg.roomCode, msg.from, msg.to, msg.promotion)
        );
        break;
      }
      case 'pass_turn': {
        handleRoomResult(boardRooms.passTurn(token, msg.roomCode));
        break;
      }
      case 'resign': {
        handleRoomResult(boardRooms.resign(token, msg.roomCode));
        break;
      }
      case 'offer_draw': {
        handleRoomResult(boardRooms.offerDraw(token, msg.roomCode));
        break;
      }
      case 'respond_draw': {
        handleRoomResult(boardRooms.respondDraw(token, msg.roomCode, Boolean(msg.accept)));
        break;
      }
      case 'request_rematch': {
        handleRoomResult(boardRooms.requestRematch(token, msg.roomCode));
        break;
      }
      case 'send_chat': {
        handleRoomResult(boardRooms.sendChat(token, msg.roomCode, msg.text));
        break;
      }
      case 'claim_disconnect_win': {
        handleRoomResult(
          boardRooms.claimDisconnectOutcome(
            token,
            msg.roomCode,
            msg.outcome === 'draw' ? 'draw' : 'win'
          )
        );
        break;
      }
    }
  };

  const parseBoardGameFilter = (raw: unknown): OnlineBoardGameType | undefined =>
    raw === 'chess' || raw === 'xiangqi' || raw === 'go' ? raw : undefined;

  app.get('/api/board-online/rooms', (req, res) => {
    applyNoCacheHeaders(res);
    const gameType = parseBoardGameFilter(req.query.gameType);
    res.json({
      rooms: boardRooms.listPublicRooms(gameType),
      serverNow: Date.now(),
    });
  });

  app.get('/api/board-online/state', (req, res) => {
    applyNoCacheHeaders(res);
    const token = sanitizeClientToken(req.query.playerToken);
    const playerName = typeof req.query.playerName === 'string' ? req.query.playerName : 'Kỳ Thủ';
    const gameType = parseBoardGameFilter(req.query.gameType);

    const isSuspended = boardRooms.isPlayerSuspended(token);
    if (!isSuspended) {
      const reconnected = boardRooms.markConnected(token, true);
      if (reconnected) {
        boardRooms.updatePlayerName(token, playerName);
      }
    }
    const activeRoomCode = isSuspended ? null : boardRooms.getPlayerRoomCode(token);
    const snapshot = activeRoomCode ? boardRooms.getSnapshotForToken(activeRoomCode, token) : null;

    res.json({
      playerToken: token,
      serverNow: Date.now(),
      activeRoomCode,
      lobbyRooms: boardRooms.listPublicRooms(gameType),
      snapshot,
    });
  });

  app.get('/api/board-online/events', (req, res) => {
    const clientIp = getReqIp(req);
    if ((sseIpCounts.get(clientIp) ?? 0) >= MAX_SSE_CONNECTIONS_PER_IP) {
      res.status(429).json({ error: 'Quá nhiều kết nối SSE từ địa chỉ IP này.' });
      return;
    }
    incIpCount(sseIpCounts, clientIp);
    applyNoCacheHeaders(res);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    const token = sanitizeClientToken(req.query.playerToken);
    const playerName = typeof req.query.playerName === 'string' ? req.query.playerName : 'Kỳ Thủ';
    const lobbyFilter = parseBoardGameFilter(req.query.gameType);

    const client: SseClientMeta = { res, token, lobbyFilter };
    let set = tokenToSseClients.get(token);
    if (!set) {
      set = new Set();
      tokenToSseClients.set(token, set);
    }
    set.add(client);

    const isSuspended = boardRooms.isPlayerSuspended(token);
    if (!isSuspended) {
      const reconnected = boardRooms.markConnected(token, true);
      if (reconnected) {
        boardRooms.updatePlayerName(token, playerName);
        broadcastRoom(reconnected.roomCode, reconnected.affectedTokens);
      }
    }

    const activeRoomCode = isSuspended ? null : boardRooms.getPlayerRoomCode(token);
    sendSse(res, {
      type: 'welcome',
      playerToken: token,
      serverNow: Date.now(),
      activeRoomCode,
    });
    sendSse(res, {
      type: 'lobby_rooms',
      rooms: boardRooms.listPublicRooms(lobbyFilter),
    });
    if (activeRoomCode) {
      const snap = boardRooms.getSnapshotForToken(activeRoomCode, token);
      if (snap) {
        sendSse(res, { type: 'room_state', snapshot: snap });
      }
    }

    const pingTimer = setInterval(() => {
      if (!res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 20_000);
    pingTimer.unref();

    req.on('close', () => {
      decIpCount(sseIpCounts, clientIp);
      clearInterval(pingTimer);
      const currentSet = tokenToSseClients.get(token);
      if (currentSet) {
        currentSet.delete(client);
        if (currentSet.size === 0) {
          tokenToSseClients.delete(token);
        }
      }
      if (!hasAnyActiveConnection(token)) {
        const updated = boardRooms.markConnected(token, false);
        if (updated) {
          broadcastRoom(updated.roomCode, updated.affectedTokens);
        }
      }
    });
  });

  app.post('/api/board-online/rpc', (req, res) => {
    if (!enforceRate(rpcRateLimiter, req, res)) return;
    applyNoCacheHeaders(res);
    const body = (req.body ?? {}) as {
      playerToken?: unknown;
      playerName?: unknown;
      gameType?: unknown;
      message?: OnlineClientMessage;
    };
    const token = sanitizeClientToken(body.playerToken);
    const msg = body.message;
    if (!msg || typeof msg.type !== 'string') {
      res.status(400).json({ error: 'Thông điệp không hợp lệ.' });
      return;
    }

    const directMessages: OnlineServerMessage[] = [];
    const lobbyFilter = parseBoardGameFilter(body.gameType);

    if (msg.type === 'ping') {
      directMessages.push({ type: 'pong', serverNow: Date.now() });
    } else if (msg.type === 'hello') {
      const isSuspended = boardRooms.isPlayerSuspended(token);
      if (!isSuspended) {
        const reconnected = boardRooms.markConnected(token, true);
        if (reconnected) {
          boardRooms.updatePlayerName(token, msg.playerName);
          broadcastRoom(reconnected.roomCode, reconnected.affectedTokens);
        }
      }
      const activeRoomCode = isSuspended ? null : boardRooms.getPlayerRoomCode(token);
      directMessages.push({
        type: 'welcome',
        playerToken: token,
        serverNow: Date.now(),
        activeRoomCode,
      });
      directMessages.push({
        type: 'lobby_rooms',
        rooms: boardRooms.listPublicRooms(lobbyFilter),
      });
      if (activeRoomCode) {
        const snap = boardRooms.getSnapshotForToken(activeRoomCode, token);
        if (snap) {
          directMessages.push({ type: 'room_state', snapshot: snap });
        }
      }
    } else if (msg.type === 'subscribe_lobby') {
      const filter = parseBoardGameFilter(msg.gameType);
      directMessages.push({
        type: 'lobby_rooms',
        rooms: boardRooms.listPublicRooms(filter),
      });
    } else {
      executeOnlineAction(token, msg, (directMsg) => {
        directMessages.push(directMsg);
      });
    }

    const activeRoomCode = boardRooms.isPlayerSuspended(token)
      ? null
      : boardRooms.getPlayerRoomCode(token);
    const snapshot = activeRoomCode ? boardRooms.getSnapshotForToken(activeRoomCode, token) : null;
    if (
      snapshot &&
      !directMessages.some((m) => m.type === 'room_state') &&
      !directMessages.some((m) => m.type === 'room_left')
    ) {
      directMessages.push({ type: 'room_state', snapshot });
    }

    res.json({
      ok: true,
      playerToken: token,
      serverNow: Date.now(),
      messages: directMessages,
      lobbyRooms: boardRooms.listPublicRooms(lobbyFilter),
      snapshot,
    });
  });

  // =========================================================================
  // Online Card Games (Tiến Lên Nam/Bắc & Phỏm — 2–4P hidden-hand rooms)
  // =========================================================================
  const cardRooms = new OnlineCardRoomManager();
  const loadPersistedCardRooms = (): void => {
    ensureDataDir();
    if (!fs.existsSync(CARD_ROOMS_FILE)) return;
    try {
      const raw = fs.readFileSync(CARD_ROOMS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        cardRooms.importPersistedState(parsed as PersistedCardRoom[]);
      }
    } catch (err) {
      console.error('[OnlineCard] Failed to restore persisted card rooms:', err);
    }
  };

  let persistCardTimer: ReturnType<typeof setTimeout> | null = null;
  const flushPersistCardRoomsSync = (): void => {
    if (persistCardTimer) {
      clearTimeout(persistCardTimer);
      persistCardTimer = null;
    }
    try {
      ensureDataDir();
      const snapshotList = cardRooms.exportPersistedState();
      const tmpFile = `${CARD_ROOMS_FILE}.${process.pid}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(snapshotList), 'utf8');
      fs.renameSync(tmpFile, CARD_ROOMS_FILE);
    } catch (err) {
      console.error('[OnlineCard] Failed to persist card rooms:', err);
    }
  };
  const schedulePersistCardRooms = (): void => {
    if (persistCardTimer) return;
    persistCardTimer = setTimeout(() => {
      persistCardTimer = null;
      flushPersistCardRoomsSync();
    }, 300);
    persistCardTimer.unref();
  };
  loadPersistedCardRooms();

  interface CardWsMeta {
    token: string;
    lobbyFilter?: OnlineCardGameType;
    isAlive: boolean;
  }
  interface CardSseMeta {
    res: express.Response;
    token: string;
    lobbyFilter?: OnlineCardGameType;
  }
  const cardSocketToMeta = new Map<WebSocket, CardWsMeta>();
  const cardTokenToSockets = new Map<string, Set<WebSocket>>();
  const cardTokenToSse = new Map<string, Set<CardSseMeta>>();
  const cardBotTimers = new Map<string, ReturnType<typeof setTimeout>>();

  const parseCardGameFilter = (raw: unknown): OnlineCardGameType | undefined =>
    raw === 'tien_len' || raw === 'phom' ? raw : undefined;

  const sendCardToken = (token: string, msg: OnlineCardServerMessage): void => {
    const raw = JSON.stringify(msg);
    const sockets = cardTokenToSockets.get(token);
    if (sockets) {
      for (const s of sockets) {
        if (s.readyState === WebSocket.OPEN) s.send(raw);
      }
    }
    const sses = cardTokenToSse.get(token);
    if (sses) {
      for (const c of sses) {
        if (!c.res.writableEnded) c.res.write(`data: ${raw}\n\n`);
      }
    }
  };

  const broadcastCardRoom = (roomCode: string, tokens: string[]): void => {
    for (const t of tokens) {
      const snap = cardRooms.getSnapshotForToken(roomCode, t);
      if (snap) sendCardToken(t, { type: 'room_state', snapshot: snap });
    }
  };

  const broadcastCardLobby = (): void => {
    for (const [sock, meta] of cardSocketToMeta.entries()) {
      if (sock.readyState === WebSocket.OPEN) {
        sock.send(
          JSON.stringify({
            type: 'lobby_rooms',
            rooms: cardRooms.listPublicRooms(meta.lobbyFilter),
          })
        );
      }
    }
    for (const set of cardTokenToSse.values()) {
      for (const c of set) {
        if (!c.res.writableEnded) {
          c.res.write(
            `data: ${JSON.stringify({
              type: 'lobby_rooms',
              rooms: cardRooms.listPublicRooms(c.lobbyFilter),
            })}\n\n`
          );
        }
      }
    }
  };

  const scheduleCardBotStep = (roomCode: string): void => {
    const existing = cardBotTimers.get(roomCode);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(() => {
      cardBotTimers.delete(roomCode);
      const stepped = cardRooms.stepBotIfNeeded(roomCode);
      if (!stepped) return;
      broadcastCardRoom(stepped.roomCode, stepped.affectedTokens);
      if (stepped.broadcastLobby) broadcastCardLobby();
      schedulePersistCardRooms();
      if (stepped.needsBotStep) scheduleCardBotStep(roomCode);
    }, 650);
    timer.unref();
    cardBotTimers.set(roomCode, timer);
  };

  const executeCardAction = (
    token: string,
    msg: OnlineCardClientMessage,
    onDirect: (m: OnlineCardServerMessage) => void
  ): void => {
    const handle = (
      res: ReturnType<OnlineCardRoomManager['createRoom']>,
      notifyLeftCode?: string
    ) => {
      if (!res.ok) {
        onDirect({
          type: 'error',
          code: res.code,
          message: res.message,
          ...(res.targetGameType ? { targetGameType: res.targetGameType } : {}),
        });
        return;
      }
      if (res.extraAffectedRooms) {
        for (const extra of res.extraAffectedRooms) {
          broadcastCardRoom(extra.roomCode, extra.affectedTokens);
        }
      }
      if (notifyLeftCode) {
        const leftMsg: OnlineCardServerMessage = { type: 'room_left', roomCode: notifyLeftCode };
        sendCardToken(token, leftMsg);
        onDirect(leftMsg);
      }
      broadcastCardRoom(res.roomCode, res.affectedTokens);
      if (res.broadcastLobby) broadcastCardLobby();
      if (res.needsBotStep) scheduleCardBotStep(res.roomCode);
      schedulePersistCardRooms();
    };

    switch (msg.type) {
      case 'create_room':
        handle(
          cardRooms.createRoom(token, msg.playerName, {
            gameType: msg.gameType,
            variant: msg.variant,
            maxPlayers: msg.maxPlayers,
            isPublic: msg.isPublic,
          })
        );
        break;
      case 'join_room':
        handle(
          cardRooms.joinRoom(token, msg.roomCode, msg.playerName, {
            asSpectator: msg.asSpectator,
            expectedGameType: msg.expectedGameType,
          })
        );
        break;
      case 'quick_match':
        handle(cardRooms.quickMatch(token, msg.gameType, msg.playerName, msg.variant));
        break;
      case 'leave_room': {
        const prev = msg.roomCode || cardRooms.getPlayerRoomCode(token) || '';
        const res = cardRooms.leaveRoom(token, prev);
        handle(res, res.ok ? res.roomCode : prev);
        break;
      }
      case 'set_variant':
        handle(cardRooms.setVariant(token, msg.roomCode, msg.variant));
        break;
      case 'add_bot':
        handle(cardRooms.addBot(token, msg.roomCode));
        break;
      case 'remove_bot':
        handle(cardRooms.removeBot(token, msg.roomCode, msg.seatIndex));
        break;
      case 'start_match':
        handle(cardRooms.startMatch(token, msg.roomCode));
        break;
      case 'tien_len_play':
        handle(cardRooms.tienLenPlay(token, msg.roomCode, msg.cardIds));
        break;
      case 'tien_len_pass':
        handle(cardRooms.tienLenPass(token, msg.roomCode));
        break;
      case 'phom_draw':
        handle(cardRooms.phomDraw(token, msg.roomCode));
        break;
      case 'phom_eat':
        handle(cardRooms.phomEat(token, msg.roomCode));
        break;
      case 'phom_send':
        handle(
          cardRooms.phomSend(token, msg.roomCode, msg.cardId, msg.targetSeat, msg.targetMeldIndex)
        );
        break;
      case 'phom_finish_send':
        handle(cardRooms.phomFinishSend(token, msg.roomCode));
        break;
      case 'phom_discard':
        handle(cardRooms.phomDiscard(token, msg.roomCode, msg.cardId));
        break;
      case 'request_rematch':
        handle(cardRooms.requestRematch(token, msg.roomCode));
        break;
      case 'send_chat':
        handle(cardRooms.sendChat(token, msg.roomCode, msg.text));
        break;
    }
  };

  app.get('/api/card-online/rooms', (req, res) => {
    applyNoCacheHeaders(res);
    res.json({
      rooms: cardRooms.listPublicRooms(parseCardGameFilter(req.query.gameType)),
      serverNow: Date.now(),
    });
  });

  app.get('/api/card-online/state', (req, res) => {
    applyNoCacheHeaders(res);
    const token = sanitizeClientToken(req.query.token);
    const gameType = parseCardGameFilter(req.query.gameType);
    const active = cardRooms.getPlayerRoomCode(token);
    const snapshot = active ? cardRooms.getSnapshotForToken(active, token) : null;
    res.json({
      playerToken: token,
      lobbyRooms: cardRooms.listPublicRooms(gameType),
      snapshot,
      serverNow: Date.now(),
    });
  });

  app.get('/api/card-online/events', (req, res) => {
    const clientIp = getReqIp(req);
    if ((sseIpCounts.get(clientIp) ?? 0) >= MAX_SSE_CONNECTIONS_PER_IP) {
      res.status(429).json({ error: 'Quá nhiều kết nối SSE từ địa chỉ IP này.' });
      return;
    }
    incIpCount(sseIpCounts, clientIp);
    applyNoCacheHeaders(res);
    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    const token = sanitizeClientToken(req.query.token);
    const lobbyFilter = parseCardGameFilter(req.query.gameType);
    const meta: CardSseMeta = { res, token, lobbyFilter };
    let set = cardTokenToSse.get(token);
    if (!set) {
      set = new Set();
      cardTokenToSse.set(token, set);
    }
    set.add(meta);
    cardRooms.markConnected(token, true);
    const ping = setInterval(() => {
      if (!res.writableEnded) res.write(': ping\n\n');
    }, 20_000);
    ping.unref();
    req.on('close', () => {
      decIpCount(sseIpCounts, clientIp);
      clearInterval(ping);
      cardTokenToSse.get(token)?.delete(meta);
      if ((cardTokenToSse.get(token)?.size ?? 0) === 0) cardTokenToSse.delete(token);
      if (
        (cardTokenToSockets.get(token)?.size ?? 0) === 0 &&
        (cardTokenToSse.get(token)?.size ?? 0) === 0
      ) {
        const upd = cardRooms.markConnected(token, false);
        if (upd) broadcastCardRoom(upd.roomCode, upd.affectedTokens);
      }
    });
  });

  app.post('/api/card-online/rpc', (req, res) => {
    if (!enforceRate(rpcRateLimiter, req, res)) return;
    applyNoCacheHeaders(res);
    const body = (req.body ?? {}) as {
      playerToken?: unknown;
      playerName?: unknown;
      message?: OnlineCardClientMessage;
    };
    const token = sanitizeClientToken(body.playerToken);
    const msg = body.message;
    if (!msg || typeof msg.type !== 'string') {
      res.status(400).json({ error: 'Thông điệp không hợp lệ.' });
      return;
    }
    const messages: OnlineCardServerMessage[] = [];
    if (msg.type === 'ping') {
      messages.push({ type: 'pong', serverNow: Date.now() });
    } else if (msg.type === 'hello') {
      cardRooms.markConnected(token, true);
      cardRooms.updatePlayerName(token, String(msg.playerName ?? ''));
      messages.push({
        type: 'welcome',
        playerToken: token,
        serverNow: Date.now(),
        activeRoomCode: cardRooms.getPlayerRoomCode(token),
      });
    } else if (msg.type === 'subscribe_lobby') {
      messages.push({
        type: 'lobby_rooms',
        rooms: cardRooms.listPublicRooms(parseCardGameFilter(msg.gameType)),
      });
    } else {
      executeCardAction(token, msg, (m) => messages.push(m));
    }
    const active = cardRooms.getPlayerRoomCode(token);
    res.json({
      ok: true,
      messages,
      lobbyRooms: cardRooms.listPublicRooms(),
      snapshot: active ? cardRooms.getSnapshotForToken(active, token) : null,
    });
  });

  app.get('/api/users', async (req, res) => {
    try {
      const { isAdmin, ownedIds } = getWorkspaceAccess(req);
      if (!isAdmin && ownedIds.size === 0) {
        res.json({ users: [] });
        return;
      }
      const users = await enqueueDbTask(() => listAllUserWorkspaces());
      res.json({
        users: isAdmin ? users : users.filter((u) => ownedIds.has(u.userId)),
      });
    } catch {
      res.status(500).json({ error: 'Không thể liệt kê danh sách người dùng.' });
    }
  });

  app.get('/api/db', async (req, res) => {
    const userId = resolveUserIdFromRequest(req);
    const userName = typeof req.query.userName === 'string' ? req.query.userName : undefined;
    const userRole = typeof req.query.userRole === 'string' ? req.query.userRole : undefined;
    const { isAdmin, ownedIds } = getWorkspaceAccess(req);
    try {
      ensureDataDir();
      const filePath = getUserDbFile(userId);
      const exists = fs.existsSync(filePath);
      if (exists) {
        if (!isAdmin && !ownedIds.has(userId)) {
          res.status(403).json({
            error: 'Bạn không có quyền truy cập không gian làm việc này.',
          });
          return;
        }
        const db = await enqueueDbTask(() => readOrSeedUserDb(userId, { userName, userRole }));
        res.json({
          db,
          userId,
          storagePath: `data/users/${userId}.json`,
        });
        return;
      }
      // Do NOT write new files to disk on GET (prevents disk exhaustion DoS).
      // Grant ownership cookie so subsequent PUT /api/db persists this workspace.
      const db = createInitialChronosDatabase({ userId, userName, userRole });
      ownedIds.add(userId);
      setWorkspaceCookie(req, res, ownedIds);
      res.json({
        db,
        userId,
        storagePath: `data/users/${userId}.json`,
        ephemeral: true,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể đọc cơ sở dữ liệu JSON của người dùng.',
      });
    }
  });

  app.put('/api/db', async (req, res) => {
    if (!enforceRate(dbWriteRateLimiter, req, res)) return;
    const userId = resolveUserIdFromRequest(req);
    const payload = req.body as unknown;
    if (!isValidChronosDbPayload(payload)) {
      res.status(400).json({ error: 'Dữ liệu ChronosDatabase không hợp lệ.' });
      return;
    }
    const { isAdmin, ownedIds } = getWorkspaceAccess(req);
    try {
      ensureDataDir();
      const filePath = getUserDbFile(userId);
      const exists = fs.existsSync(filePath);
      if (exists) {
        if (!isAdmin && !ownedIds.has(userId)) {
          res.status(403).json({
            error: 'Bạn không có quyền ghi đè không gian làm việc này.',
          });
          return;
        }
      } else if (!isAdmin) {
        const count = fs.readdirSync(USERS_DIR).filter((f) => f.endsWith('.json')).length;
        if (count >= MAX_WORKSPACES) {
          res.status(429).json({
            error: 'Đã đạt giới hạn số lượng không gian làm việc trên máy chủ.',
          });
          return;
        }
      }
      const saved = await enqueueDbTask(() => writeUserDbAtomic(userId, payload));
      ownedIds.add(userId);
      setWorkspaceCookie(req, res, ownedIds);
      res.json({
        db: saved,
        userId,
        storagePath: `data/users/${userId}.json`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể ghi cơ sở dữ liệu JSON xuống ổ đĩa.',
      });
    }
  });

  app.post('/api/db/reset', async (req, res) => {
    if (!enforceRate(dbWriteRateLimiter, req, res)) return;
    const userId = resolveUserIdFromRequest(req);
    const body = (req.body ?? {}) as {
      userName?: string;
      userRole?: string;
      workspaceName?: string;
    };
    const { isAdmin, ownedIds } = getWorkspaceAccess(req);
    try {
      ensureDataDir();
      const filePath = getUserDbFile(userId);
      const exists = fs.existsSync(filePath);
      if (exists) {
        if (!isAdmin && !ownedIds.has(userId)) {
          res.status(403).json({
            error: 'Bạn không có quyền đặt lại không gian làm việc này.',
          });
          return;
        }
      } else if (!isAdmin) {
        const count = fs.readdirSync(USERS_DIR).filter((f) => f.endsWith('.json')).length;
        if (count >= MAX_WORKSPACES) {
          res.status(429).json({
            error: 'Đã đạt giới hạn số lượng không gian làm việc trên máy chủ.',
          });
          return;
        }
      }
      const fresh = await enqueueDbTask(() =>
        writeUserDbAtomic(
          userId,
          createInitialChronosDatabase({
            userId,
            userName: body.userName,
            userRole: body.userRole,
            workspaceName: body.workspaceName,
          })
        )
      );
      ownedIds.add(userId);
      setWorkspaceCookie(req, res, ownedIds);
      res.json({
        db: fresh,
        userId,
        storagePath: `data/users/${userId}.json`,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Không thể khôi phục dữ liệu mẫu.',
      });
    }
  });

  app.get('/api/export/json', async (req, res) => {
    const userId = resolveUserIdFromRequest(req);
    const { isAdmin, ownedIds } = getWorkspaceAccess(req);
    try {
      ensureDataDir();
      const filePath = getUserDbFile(userId);
      if (!fs.existsSync(filePath) || (!isAdmin && !ownedIds.has(userId))) {
        res.status(403).json({
          error: 'Bạn không có quyền xuất dữ liệu của không gian làm việc này.',
        });
        return;
      }
      const db = await enqueueDbTask(() => readOrSeedUserDb(userId));
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="chronosflow-${userId}-${db.baseDateISO}.json"`
      );
      res.send(JSON.stringify(db, null, 2));
    } catch {
      res.status(500).json({ error: 'Lỗi xuất file JSON.' });
    }
  });

  app.get('/api/export/csv', async (req, res) => {
    const userId = resolveUserIdFromRequest(req);
    const { isAdmin, ownedIds } = getWorkspaceAccess(req);
    try {
      ensureDataDir();
      const filePath = getUserDbFile(userId);
      if (!fs.existsSync(filePath) || (!isAdmin && !ownedIds.has(userId))) {
        res.status(403).json({
          error: 'Bạn không có quyền xuất báo cáo của không gian làm việc này.',
        });
        return;
      }
      const db = await enqueueDbTask(() => readOrSeedUserDb(userId));
      const projectMap = new Map(db.projects.map((p) => [p.id, p.name]));
      const memberMap = new Map(db.teamMembers.map((m) => [m.id, m.name]));

      const headers = [
        'Mã Task',
        'Tên công việc',
        'Dự án',
        'Người phụ trách',
        'Trạng thái',
        'Tải trí lực',
        'Ước lượng (phút)',
        'Thực tế (phút)',
        'Chênh lệch (phút)',
      ];
      const rows = db.tasks.map((t) => [
        csvEscape(t.id),
        csvEscape(t.title),
        csvEscape(projectMap.get(t.projectId) ?? t.projectId),
        csvEscape(memberMap.get(t.assigneeId) ?? t.assigneeId),
        csvEscape(t.status),
        csvEscape(t.cognitiveLoad),
        csvEscape(t.estimatedMinutes),
        csvEscape(t.actualMinutes),
        csvEscape(t.actualMinutes - t.estimatedMinutes),
      ]);

      const csvBody = '\uFEFF' + [headers.map(csvEscape).join(','), ...rows.map((r) => r.join(','))].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="chronosflow-${userId}-${db.baseDateISO}.csv"`
      );
      res.send(csvBody);
    } catch {
      res.status(500).json({ error: 'Lỗi xuất báo cáo Timesheet CSV.' });
    }
  });

  const buildAdminCookieHeader = (req: express.Request, token: string, maxAgeSec: number): string => {
    const isSecure = req.secure || req.headers['x-forwarded-proto'] === 'https';
    const parts = [
      `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}`,
      'Path=/',
      'HttpOnly',
      'SameSite=Lax',
      `Max-Age=${maxAgeSec}`,
    ];
    if (isSecure) parts.push('Secure');
    return parts.join('; ');
  };

  app.get('/api/ai/auth', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const allowedEmails = getAllowedAdminEmails(process.env);
    const googleClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    const serverKeys = collectGeminiApiKeys(
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_BACKUP
    );
    const passcodeEnabled = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const session = verifyAdminSessionToken(
      extractAdminTokenFromHeaders(req.headers),
      process.env
    );
    res.json({
      authenticated: Boolean(session),
      email: session?.email ?? null,
      name: session?.name ?? null,
      picture: session?.picture ?? null,
      expiresAt: session?.exp ?? null,
      adminEmail: session ? allowedEmails[0] : maskEmailForPublic(allowedEmails[0]),
      googleClientId: googleClientId || null,
      serverKeyConfigured: serverKeys.length > 0,
      passcodeEnabled,
    });
  });

  app.post('/api/ai/auth', async (req, res) => {
    if (!enforceRate(authRateLimiter, req, res)) return;
    res.setHeader('Cache-Control', 'no-store');
    const allowedEmails = getAllowedAdminEmails(process.env);
    const mode = typeof req.body?.mode === 'string' ? req.body.mode.trim().toLowerCase() : 'google';

    if (mode === 'passcode') {
      const passcodeEnabled = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
      if (!passcodeEnabled) {
        res.status(403).json({ error: 'Máy chủ chưa bật đăng nhập bằng mã Admin.' });
        return;
      }
      if (!verifyAdminPasscode(req.body?.passcode, process.env)) {
        res.status(401).json({ error: 'Mã Admin không chính xác.' });
        return;
      }
      const signed = signAdminSessionToken({ email: allowedEmails[0], name: 'Admin' }, process.env);
      if (!signed) {
        res.status(503).json({ error: 'Chưa cấu hình ADMIN_SESSION_SECRET hoặc GEMINI_API_KEY trên máy chủ.' });
        return;
      }
      res.setHeader('Set-Cookie', buildAdminCookieHeader(req, signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000)));
      res.json({
        ok: true,
        email: allowedEmails[0],
        name: 'Admin',
        picture: null,
        expiresAt: signed.expiresAt,
      });
      return;
    }

    const googleClientId = (process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
    const verified = await verifyGoogleIdToken(req.body?.credential, googleClientId, process.env);
    if (!verified.ok) {
      res.status(verified.status).json({ error: verified.error });
      return;
    }
    const signed = signAdminSessionToken(
      { email: verified.email, name: verified.name, picture: verified.picture },
      process.env
    );
    if (!signed) {
      res.status(503).json({ error: 'Chưa cấu hình khóa ký phiên trên máy chủ.' });
      return;
    }
    res.setHeader('Set-Cookie', buildAdminCookieHeader(req, signed.token, Math.floor(ADMIN_SESSION_TTL_MS / 1000)));
    res.json({
      ok: true,
      email: verified.email,
      name: verified.name ?? null,
      picture: verified.picture ?? null,
      expiresAt: signed.expiresAt,
    });
  });

  app.delete('/api/ai/auth', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Set-Cookie', buildAdminCookieHeader(req, '', 0));
    res.json({ ok: true });
  });

  app.post('/api/ai/coach', async (req, res) => {
    if (!enforceRate(aiRateLimiter, req, res)) return;
    const serverKeys = collectGeminiApiKeys(
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_BACKUP
    );
    const keyResolution = resolveAiExecutionKeys({
      headers: req.headers,
      bodyUserApiKey: req.body?.userApiKey,
      env: process.env,
      serverKeys,
    });
    if (!keyResolution.ok) {
      res.status(keyResolution.status).json({
        code: keyResolution.code,
        error: keyResolution.error,
      });
      return;
    }
    const apiKeys = keyResolution.apiKeys;
    const authMode = keyResolution.authMode;
    const adminEmail = keyResolution.authMode === 'admin' ? keyResolution.adminEmail : undefined;

    const userId = resolveUserIdFromRequest(req);
    try {
      const db = await enqueueDbTask(() => readOrSeedUserDb(userId));
      const dayOffset = typeof req.body?.dayOffset === 'number' ? req.body.dayOffset : 0;
      const dayBlocks = Array.isArray(req.body?.dayBlocks)
        ? (req.body.dayBlocks as Array<{
            startMin?: number;
            durationMin?: number;
            title?: string;
            flexType?: string;
            cognitiveLoad?: string;
          }>).sort((a, b) => Number(a.startMin ?? 0) - Number(b.startMin ?? 0))
        : db.blocks
            .filter((b) => b.dayOffset === dayOffset)
            .sort((a, b) => a.startMin - b.startMin);

      const userPrompt = typeof req.body?.userPrompt === 'string'
        ? req.body.userPrompt.trim().slice(0, 600)
        : '';
      const protectLunch = req.body?.protectLunch !== false;
      const lunchStartMin = typeof req.body?.lunchStartMin === 'number'
        ? req.body.lunchStartMin
        : db.energyProfile.lunchStartMin ?? 12 * 60;
      const lunchEndMin = typeof req.body?.lunchEndMin === 'number'
        ? req.body.lunchEndMin
        : db.energyProfile.lunchEndMin ?? 13 * 60;
      const isToday = req.body?.isToday === true;
      const targetDateIso =
        typeof req.body?.targetDateIso === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.targetDateIso.trim())
          ? req.body.targetDateIso.trim()
          : '';
      const hasCurrentTime = typeof req.body?.currentTimeMin === 'number' && Number.isFinite(req.body.currentTimeMin);
      const currentTimeMin = hasCurrentTime
        ? Math.max(0, Math.min(24 * 60 - 1, Math.round(req.body.currentTimeMin)))
        : null;
      const effectiveMinStart =
        isToday && (typeof req.body?.minStartMin === 'number' || currentTimeMin !== null)
          ? Math.max(
              6 * 60,
              Math.min(
                22 * 60 + 30,
                typeof req.body?.minStartMin === 'number' && Number.isFinite(req.body.minStartMin)
                  ? Math.ceil(req.body.minStartMin / 15) * 15
                  : Math.ceil(currentTimeMin! / 15) * 15
              )
            )
          : null;
      const lunchAlreadyPassed = effectiveMinStart !== null && effectiveMinStart >= lunchEndMin;
      const unscheduledTasks = Array.isArray(req.body?.unscheduledTasks)
        ? (req.body.unscheduledTasks as Array<{
            id?: string;
            title?: string;
            estimatedMinutes?: number;
            cognitiveLoad?: string;
            urgent?: boolean;
            important?: boolean;
          }>).slice(0, 20)
        : db.tasks.filter((t) => t.status === 'inbox').slice(0, 20);

      const stats = computeDeepVsShallowStats(dayBlocks as typeof db.blocks);
      const scheduleSummary = dayBlocks
        .map(
          (b) =>
            `- ${formatMinToHHMM(Number(b.startMin ?? 0))}–${formatMinToHHMM(Number(b.startMin ?? 0) + Number(b.durationMin ?? 0))} | ${b.title ?? 'Khối công việc'} [${b.flexType ?? 'soft'}, trí lực: ${b.cognitiveLoad ?? 'medium'}]`
        )
        .join('\n');
      const taskSummary = unscheduledTasks
        .map(
          (t) =>
            `- id="${String(t.id ?? '')}" | ${String(t.title ?? '').slice(0, 100)} (${Number(t.estimatedMinutes ?? 45)}p, trí lực: ${String(t.cognitiveLoad ?? 'medium')}, urgent=${Boolean(t.urgent)}, important=${Boolean(t.important)})`
        )
        .join('\n');

      const candidateModels = buildGeminiCandidateModels(process.env.GEMINI_MODEL);
      const timeAwarenessBlock =
        isToday && effectiveMinStart !== null
          ? `NGÀY ĐANG LẬP LỊCH: ${targetDateIso || 'Hôm nay'} (HÔM NAY). Giờ hiện tại: ${formatMinToHHMM(currentTimeMin ?? effectiveMinStart)}.
QUY TẮC BẮT BUỘC (GIỜ HIỆN TẠI):
- TUYỆT ĐỐI KHÔNG lập bất kỳ khối nào có startMin < ${effectiveMinStart} (${formatMinToHHMM(effectiveMinStart)})!
- Mọi khung giờ buổi sáng/trưa đã qua (${formatMinToHHMM(effectiveMinStart)} trở về trước) PHẢI BỎ QUA HOÀN TOÀN.
- Chỉ trả về 1–4 khối thực tế cho thời gian CÒN LẠI hôm nay từ ${formatMinToHHMM(effectiveMinStart)} (${effectiveMinStart}) đến 22:30 (1350).
- ${lunchAlreadyPassed ? 'Giờ ăn trưa đã qua, KHÔNG tạo khối nghỉ/ăn trưa.' : protectLunch ? `NÉ GIỜ TRƯA: ${formatMinToHHMM(lunchStartMin)} (${lunchStartMin}) – ${formatMinToHHMM(lunchEndMin)} (${lunchEndMin}).` : 'Không bắt buộc né giờ trưa.'}`
          : `NGÀY ĐANG LẬP LỊCH: ${targetDateIso || 'Ngày mục tiêu'} (ngày tương lai / nguyên ngày).
- startMin bội số 15, nằm trong 480..1260; durationMin bội số 15, nằm trong 30..180.
- ${protectLunch ? `BẮT BUỘC NÉ GIỜ TRƯA: ${formatMinToHHMM(lunchStartMin)} (${lunchStartMin}) – ${formatMinToHHMM(lunchEndMin)} (${lunchEndMin})` : 'Không bắt buộc né giờ trưa'}
- Mục tiêu: trả về mảng "suggestedBlocks" gồm 3–6 khối công việc thực tế, không chồng lấn.`;

      const prompt = `Bạn là AI Auto-Planner của ChronosFlow cho người dùng ${db.userName}.
Mục tiêu: PHẢI LUÔN trả về mảng "suggestedBlocks" không chồng lấn bằng tiếng Việt để hệ thống TỰ ĐIỀN THẲNG LÊN LỊCH.

Quy tắc thời gian (đơn vị: phút tính từ 00:00, ví dụ 08:30 = 510, 14:00 = 840, 17:15 = 1035, 19:00 = 1140):
${timeAwarenessBlock}
- Đỉnh cao trí tuệ (ưu tiên Deep Work cognitiveLoad="high"): ${formatMinToHHMM(db.energyProfile.peakStartMin)} (${db.energyProfile.peakStartMin}) – ${formatMinToHHMM(db.energyProfile.peakEndMin)} (${db.energyProfile.peakEndMin})
- Trũng năng lượng (ưu tiên việc nhẹ cognitiveLoad="low" hoặc họp flexType="meeting"): ${formatMinToHHMM(db.energyProfile.troughStartMin)} (${db.energyProfile.troughStartMin}) – ${formatMinToHHMM(db.energyProfile.troughEndMin)} (${db.energyProfile.troughEndMin})
- Nếu có yêu cầu riêng từ người dùng, BẮT BUỘC ưu tiên tạo đúng các khối theo yêu cầu đó (nhưng nếu là hôm nay thì vẫn không xếp vào giờ đã qua trừ khi user ghi rõ giờ).
- Nếu có danh sách đầu việc chưa xếp, ưu tiên dùng đúng title và taskId tương ứng.
- Nếu lịch trống và không có task, hãy lập lịch thực tế phù hợp đúng khung giờ còn lại.

Yêu cầu từ người dùng: ${userPrompt || (isToday && effectiveMinStart !== null ? `(Lập lịch thực tế cho phần còn lại hôm nay từ ${formatMinToHHMM(effectiveMinStart)} đến tối)` : '(Tự lập lịch tối ưu nhất theo nhịp sinh học)')}
Tỷ lệ Deep Work hiện tại: ${stats.deepRatioPct}%
Lịch hiện có:
${scheduleSummary || '(Chưa có khối thời gian nào)'}
Kho đầu việc chưa xếp:
${taskSummary || '(Không có đầu việc chờ)'}`;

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
        throw lastErr ?? new Error('Gemini API không trả về nội dung.');
      }

      const parsed = JSON.parse(responseText) as Record<string, unknown>;
      res.json({
        ...parsed,
        modelUsed,
        keySlotUsed,
        authMode,
        ...(adminEmail ? { adminEmail } : {}),
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : 'Lỗi kết nối Gemini API trên máy chủ.';
      res.status(502).json({
        error:
          authMode === 'byok'
            ? `API Key cá nhân không hợp lệ hoặc hết hạn mức Gemini: ${rawMsg}`
            : rawMsg,
        authMode,
      });
    }
  });

  app.get('/api/telemetry', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      uptimeSec: Math.floor(process.uptime()),
      serverNow: Date.now(),
      buildId: readServerBuildInfo(distDir).buildId,
      boardOnlineRoomsCount: boardRooms.listPublicRooms().length,
      cardOnlineRoomsCount: cardRooms.listPublicRooms().length,
      activeWsClients: socketToClient.size + cardSocketToMeta.size,
      usersCount: listAllUserWorkspaces().length,
      aiConfigured: collectGeminiApiKeys(
        process.env.GEMINI_API_KEY,
        process.env.GEMINI_API_KEY_BACKUP
      ).length > 0,
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    app.get('/sw.js', (_req, res) => {
      applyNoCacheHeaders(res);
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.send(
        `self.addEventListener('install', () => { self.skipWaiting(); });
self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.map((k) => caches.delete(k)));
    await self.registration.unregister();
  })());
});`
      );
    });

    app.use((req, res, next) => {
      if (
        req.method === 'GET' &&
        (req.headers.accept?.includes('text/html') || req.path === '/' || !path.extname(req.path))
      ) {
        applyNoCacheHeaders(res);
      }
      next();
    });

    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
      plugins: [
        {
          name: 'disable-vite-client-ws-when-hmr-off',
          enforce: 'post',
          transform(code, id) {
            if (isViteClientModuleId(id)) {
              return {
                code: patchViteClientWithoutHmr(code),
                map: null,
              };
            }
          },
        },
      ],
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distDir, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === 'index.html' ||
            base === 'sw.js' ||
            base === 'registerSW.js' ||
            base === 'manifest.webmanifest' ||
            base === 'version.json'
          ) {
            applyNoCacheHeaders(res);
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        },
      })
    );
    let cachedProdIndexHtml: string | null = null;
    app.get('*', (req, res) => {
      applyNoCacheHeaders(res);
      if (isStaticAssetRequestPath(req.path)) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      const indexPath = path.join(distDir, 'index.html');
      try {
        if (cachedProdIndexHtml === null) {
          cachedProdIndexHtml = fs.readFileSync(indexPath, 'utf8');
        }
        const proto = (req.header('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
        const host = req.header('host') || `localhost:${PORT}`;
        const queryObj: Record<string, string | undefined> = {};
        for (const [k, v] of Object.entries(req.query)) {
          if (typeof v === 'string') queryObj[k] = v;
        }
        const route = parseAppRoute(req.path, '');
        const injected = injectRouteSeoHtml(cachedProdIndexHtml, req.path, queryObj, `${proto}://${host}`);
        res.status(route === 'not_found' ? 404 : 200).type('html').send(injected);
      } catch {
        res.sendFile(indexPath);
      }
    });
  }

  const httpServer = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 32 * 1024,
  });
  const cardWss = new WebSocketServer({
    noServer: true,
    maxPayload: 32 * 1024,
  });

  httpServer.on('upgrade', (req, socket, head) => {
    let pathname = '';
    try {
      pathname = new URL(req.url ?? '', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }
    if (!isAllowedWsOrigin(req.headers.origin, req.headers.host)) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    const clientIp = getReqIp(req);
    if ((wsIpCounts.get(clientIp) ?? 0) >= MAX_WS_CONNECTIONS_PER_IP) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    if (pathname === BOARD_WS_PATH) {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
      return;
    }
    if (pathname === CARD_WS_PATH) {
      cardWss.handleUpgrade(req, socket, head, (ws) => {
        cardWss.emit('connection', ws, req);
      });
      return;
    }
    socket.destroy();
  });

  const bindTokenToSocket = (ws: WebSocket, meta: WsClientMeta, newToken: string): void => {
    if (meta.token && meta.token !== newToken) {
      const prevSet = tokenToSockets.get(meta.token);
      prevSet?.delete(ws);
      if (prevSet && prevSet.size === 0) {
        tokenToSockets.delete(meta.token);
      }
    }
    meta.token = newToken;
    let set = tokenToSockets.get(newToken);
    if (!set) {
      set = new Set();
      tokenToSockets.set(newToken, set);
    }
    set.add(ws);
  };

  wss.on('error', (err) => {
    console.error('[OnlineBoard WS] Server error:', err);
  });

  wss.on('connection', (ws, req) => {
    const clientIp = getReqIp(req);
    incIpCount(wsIpCounts, clientIp);
    const wsMsgLimiter = createRateLimiter({ windowMs: 10_000, maxRequests: 60 });
    const initialToken = `pl-${crypto.randomBytes(8).toString('hex')}`;
    const meta: WsClientMeta = {
      token: initialToken,
      isAlive: true,
    };
    socketToClient.set(ws, meta);
    bindTokenToSocket(ws, meta, initialToken);

    ws.on('error', () => {
      // Prevent unhandled socket error from crashing the server process
    });

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (rawBuf) => {
      if (!wsMsgLimiter.check('sock').allowed) {
        sendWs(ws, { type: 'error', code: 'RATE_LIMITED', message: 'Gửi thao tác quá nhanh, vui lòng chậm lại.' });
        return;
      }
      let msg: OnlineClientMessage;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as OnlineClientMessage;
      } catch {
        sendWs(ws, { type: 'error', code: 'BAD_JSON', message: 'Dữ liệu kết nối không hợp lệ.' });
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;

      if (msg.type === 'ping') {
        sendWs(ws, { type: 'pong', serverNow: Date.now() });
        return;
      }

      if (msg.type === 'hello') {
        const resolvedToken = sanitizeClientToken(msg.playerToken);
        bindTokenToSocket(ws, meta, resolvedToken);
        const isSuspended = boardRooms.isPlayerSuspended(resolvedToken);
        if (!isSuspended) {
          const reconnected = boardRooms.markConnected(resolvedToken, true);
          if (reconnected) {
            boardRooms.updatePlayerName(resolvedToken, msg.playerName);
            broadcastRoom(reconnected.roomCode, reconnected.affectedTokens);
          }
        }
        const activeRoomCode = isSuspended ? null : boardRooms.getPlayerRoomCode(resolvedToken);
        sendWs(ws, {
          type: 'welcome',
          playerToken: resolvedToken,
          serverNow: Date.now(),
          activeRoomCode,
        });
        sendWs(ws, {
          type: 'lobby_rooms',
          rooms: boardRooms.listPublicRooms(meta.lobbyFilter),
        });
        if (activeRoomCode) {
          const snap = boardRooms.getSnapshotForToken(activeRoomCode, resolvedToken);
          if (snap) {
            sendWs(ws, { type: 'room_state', snapshot: snap });
          }
        }
        return;
      }

      if (msg.type === 'subscribe_lobby') {
        meta.lobbyFilter = parseBoardGameFilter(msg.gameType);
        sendWs(ws, {
          type: 'lobby_rooms',
          rooms: boardRooms.listPublicRooms(meta.lobbyFilter),
        });
        return;
      }

      executeOnlineAction(meta.token, msg, (directMsg) => {
        if (directMsg.type !== 'room_left') {
          sendWs(ws, directMsg);
        }
      });
    });

    ws.on('close', () => {
      decIpCount(wsIpCounts, clientIp);
      socketToClient.delete(ws);
      const set = tokenToSockets.get(meta.token);
      if (set) {
        set.delete(ws);
        if (set.size === 0) {
          tokenToSockets.delete(meta.token);
        }
      }
      if (!hasAnyActiveConnection(meta.token)) {
        const updated = boardRooms.markConnected(meta.token, false);
        if (updated) {
          broadcastRoom(updated.roomCode, updated.affectedTokens);
        }
      }
    });
  });

  const heartbeatTimer = setInterval(() => {
    for (const [sock, meta] of socketToClient.entries()) {
      if (!meta.isAlive) {
        sock.terminate();
        continue;
      }
      meta.isAlive = false;
      sock.ping();
    }
  }, 25_000);
  heartbeatTimer.unref();

  const clockTimer = setInterval(() => {
    const expiredRooms = boardRooms.tickTimeouts();
    if (expiredRooms.length > 0) {
      for (const item of expiredRooms) {
        broadcastRoom(item.roomCode, item.affectedTokens);
      }
      broadcastLobby();
      schedulePersistBoardRooms();
    }
  }, 1_000);
  clockTimer.unref();

  const cleanupTimer = setInterval(() => {
    if (boardRooms.pruneExpiredRooms()) {
      broadcastLobby();
      schedulePersistBoardRooms();
    }
    if (cardRooms.pruneExpiredRooms()) {
      broadcastCardLobby();
      schedulePersistCardRooms();
    }
  }, 60_000);
  cleanupTimer.unref();

  cardWss.on('error', (err) => {
    console.error('[OnlineCard WS] Server error:', err);
  });

  const bindCardToken = (ws: WebSocket, meta: CardWsMeta, nextToken: string): void => {
    if (meta.token && meta.token !== nextToken) {
      const prev = cardTokenToSockets.get(meta.token);
      prev?.delete(ws);
      if (prev && prev.size === 0) cardTokenToSockets.delete(meta.token);
    }
    meta.token = nextToken;
    let set = cardTokenToSockets.get(nextToken);
    if (!set) {
      set = new Set();
      cardTokenToSockets.set(nextToken, set);
    }
    set.add(ws);
  };

  cardWss.on('connection', (ws, req) => {
    const clientIp = getReqIp(req);
    incIpCount(wsIpCounts, clientIp);
    const wsMsgLimiter = createRateLimiter({ windowMs: 10_000, maxRequests: 60 });
    const initialToken = `cp-${crypto.randomBytes(8).toString('hex')}`;
    const meta: CardWsMeta = { token: initialToken, isAlive: true };
    cardSocketToMeta.set(ws, meta);
    bindCardToken(ws, meta, initialToken);
    ws.on('error', () => {});
    ws.on('pong', () => {
      meta.isAlive = true;
    });
    ws.on('message', (rawBuf) => {
      if (!wsMsgLimiter.check('sock').allowed) {
        ws.send(JSON.stringify({ type: 'error', code: 'RATE_LIMITED', message: 'Gửi thao tác quá nhanh, vui lòng chậm lại.' }));
        return;
      }
      let msg: OnlineCardClientMessage;
      try {
        msg = JSON.parse(rawBuf.toString('utf8')) as OnlineCardClientMessage;
      } catch {
        ws.send(JSON.stringify({ type: 'error', code: 'BAD_JSON', message: 'Dữ liệu không hợp lệ.' }));
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      if (msg.type === 'ping') {
        ws.send(JSON.stringify({ type: 'pong', serverNow: Date.now() }));
        return;
      }
      if (msg.type === 'hello') {
        const resolved = sanitizeClientToken(msg.playerToken);
        bindCardToken(ws, meta, resolved);
        const rec = cardRooms.markConnected(resolved, true);
        if (rec) {
          cardRooms.updatePlayerName(resolved, msg.playerName);
          broadcastCardRoom(rec.roomCode, rec.affectedTokens);
        }
        const active = cardRooms.getPlayerRoomCode(resolved);
        ws.send(
          JSON.stringify({
            type: 'welcome',
            playerToken: resolved,
            serverNow: Date.now(),
            activeRoomCode: active,
          })
        );
        ws.send(
          JSON.stringify({
            type: 'lobby_rooms',
            rooms: cardRooms.listPublicRooms(meta.lobbyFilter),
          })
        );
        if (active) {
          const snap = cardRooms.getSnapshotForToken(active, resolved);
          if (snap) ws.send(JSON.stringify({ type: 'room_state', snapshot: snap }));
        }
        return;
      }
      if (msg.type === 'subscribe_lobby') {
        meta.lobbyFilter = parseCardGameFilter(msg.gameType);
        ws.send(
          JSON.stringify({
            type: 'lobby_rooms',
            rooms: cardRooms.listPublicRooms(meta.lobbyFilter),
          })
        );
        return;
      }
      executeCardAction(meta.token, msg, (direct) => {
        if (direct.type !== 'room_left' && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify(direct));
        }
      });
    });
    ws.on('close', () => {
      decIpCount(wsIpCounts, clientIp);
      cardSocketToMeta.delete(ws);
      const set = cardTokenToSockets.get(meta.token);
      if (set) {
        set.delete(ws);
        if (set.size === 0) cardTokenToSockets.delete(meta.token);
      }
      if (
        (cardTokenToSockets.get(meta.token)?.size ?? 0) === 0 &&
        (cardTokenToSse.get(meta.token)?.size ?? 0) === 0
      ) {
        const upd = cardRooms.markConnected(meta.token, false);
        if (upd) broadcastCardRoom(upd.roomCode, upd.affectedTokens);
      }
    });
  });

  const cardHeartbeatTimer = setInterval(() => {
    for (const [sock, meta] of cardSocketToMeta.entries()) {
      if (!meta.isAlive) {
        sock.terminate();
        continue;
      }
      meta.isAlive = false;
      sock.ping();
    }
  }, 25_000);
  cardHeartbeatTimer.unref();

  process.once('SIGINT', () => {
    flushPersistBoardRoomsSync();
    flushPersistCardRoomsSync();
    process.exit(0);
  });
  process.once('SIGTERM', () => {
    flushPersistBoardRoomsSync();
    flushPersistCardRoomsSync();
    process.exit(0);
  });

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`[ChronosFlow] Server running on http://0.0.0.0:${PORT}`);
    console.log(`[ChronosFlow] Online Board Games WS active on ${BOARD_WS_PATH}`);
    console.log(`[ChronosFlow] Online Card Games WS active on ${CARD_WS_PATH}`);
    console.log(`[ChronosFlow] Per-User JSON DB Dir: ${USERS_DIR}`);
  });
}

startServer().catch((err) => {
  console.error('[ChronosFlow] Fatal server startup error:', err);
  process.exit(1);
});
