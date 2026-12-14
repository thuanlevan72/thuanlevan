import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardCoord as ChessBoardCoord, ChessPromotionType } from '../utils/chessEngine.ts';
import type { BoardCoord as XiangqiBoardCoord } from '../utils/xiangqiEngine.ts';
import { CloudBoardRelay } from '../utils/cloudBoardRelay.ts';
import {
  BOARD_WS_PATH,
  normalizeRoomCode,
  OnlineBoardGameType,
  OnlineBoardSeat,
  OnlineClientMessage,
  OnlineRoomSnapshot,
  OnlineRoomSummary,
  OnlineSeatPreference,
  OnlineServerMessage,
  OnlineTimeControlId,
  sanitizePlayerName,
} from '../utils/onlineBoardProtocol.ts';

const PLAYER_TOKEN_STORAGE_KEY = 'board-online-player-token';
const PLAYER_NAME_STORAGE_KEY = 'board-online-player-name';
const WS_HANDSHAKE_TIMEOUT_MS = 2200;
const HTTP_POLL_INTERVAL_MS = 1600;

function getOrCreateSessionPlayerToken(): string {
  if (typeof window === 'undefined') return 'pl-ssr-default';
  try {
    const existing = window.sessionStorage.getItem(PLAYER_TOKEN_STORAGE_KEY);
    if (existing && existing.length >= 8) {
      return existing;
    }
    const randomPart =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const next = `pl-${randomPart}`;
    window.sessionStorage.setItem(PLAYER_TOKEN_STORAGE_KEY, next);
    return next;
  } catch {
    return `pl-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

function readStoredPlayerName(): string {
  if (typeof window === 'undefined') return 'Kỳ Thủ';
  try {
    const raw = window.localStorage.getItem(PLAYER_NAME_STORAGE_KEY);
    if (raw) return sanitizePlayerName(raw);
  } catch {
    // Ignore storage failures
  }
  return `Kỳ Thủ ${Math.floor(100 + Math.random() * 900)}`;
}

export type OnlineConnectionStatus = 'idle' | 'connecting' | 'connected' | 'reconnecting' | 'error';
export type OnlineTransportKind = 'ws' | 'http' | 'relay' | null;

export interface UseOnlineBoardMatchOptions {
  gameType: OnlineBoardGameType;
  enabled: boolean;
  initialRoomCode?: string | null;
}

interface HttpStateResponse {
  playerToken: string;
  serverNow: number;
  activeRoomCode: string | null;
  lobbyRooms: OnlineRoomSummary[];
  snapshot: OnlineRoomSnapshot | null;
}

interface HttpRpcResponse {
  ok?: boolean;
  playerToken?: string;
  serverNow?: number;
  messages?: OnlineServerMessage[];
  lobbyRooms?: OnlineRoomSummary[];
  snapshot?: OnlineRoomSnapshot | null;
  error?: string;
}

export function useOnlineBoardMatch({
  gameType,
  enabled,
  initialRoomCode,
}: UseOnlineBoardMatchOptions) {
  const [playerToken, setPlayerToken] = useState<string>(() => getOrCreateSessionPlayerToken());
  const [playerName, setPlayerNameState] = useState<string>(() => readStoredPlayerName());
  const [connectionStatus, setConnectionStatus] = useState<OnlineConnectionStatus>('idle');
  const [transportKind, setTransportKind] = useState<OnlineTransportKind>(null);
  const [lobbyRooms, setLobbyRooms] = useState<OnlineRoomSummary[]>([]);
  const [roomSnapshot, setRoomSnapshot] = useState<OnlineRoomSnapshot | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clockTickNow, setClockTickNow] = useState<number>(() => Date.now());
  const [connectEpoch, setConnectEpoch] = useState<number>(0);

  const wsRef = useRef<WebSocket | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const relayRef = useRef<CloudBoardRelay | null>(null);
  const transportKindRef = useRef<OnlineTransportKind>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const wsWatchdogTimerRef = useRef<number | null>(null);
  const httpPollTimerRef = useRef<number | null>(null);
  const sseOpenRef = useRef<boolean>(false);
  const reconnectAttemptRef = useRef<number>(0);
  const pendingMessagesRef = useRef<OnlineClientMessage[]>([]);
  const autoJoinedCodeRef = useRef<string | null>(null);
  const playerTokenRef = useRef(playerToken);
  playerTokenRef.current = playerToken;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const serverOffsetMsRef = useRef<number>(0);
  const roomSnapshotRef = useRef<OnlineRoomSnapshot | null>(null);
  roomSnapshotRef.current = roomSnapshot;

  const setPlayerName = useCallback((nextRaw: string) => {
    setPlayerNameState(nextRaw);
    const sanitized = sanitizePlayerName(nextRaw);
    relayRef.current?.updatePlayerName(sanitized);
    try {
      window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, sanitized);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const clearTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (wsWatchdogTimerRef.current !== null) {
      window.clearTimeout(wsWatchdogTimerRef.current);
      wsWatchdogTimerRef.current = null;
    }
    if (httpPollTimerRef.current !== null) {
      window.clearInterval(httpPollTimerRef.current);
      httpPollTimerRef.current = null;
    }
  }, []);

  const persistToken = useCallback((nextToken: string | undefined) => {
    if (nextToken && nextToken !== playerTokenRef.current) {
      playerTokenRef.current = nextToken;
      setPlayerToken(nextToken);
      try {
        window.sessionStorage.setItem(PLAYER_TOKEN_STORAGE_KEY, nextToken);
      } catch {
        // Ignore
      }
    }
  }, []);

  const postHttpRpc = useCallback(
    async (msg: OnlineClientMessage): Promise<boolean> => {
      try {
        const res = await fetch('/api/board-online/rpc', {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            playerToken: playerTokenRef.current,
            playerName: sanitizePlayerName(playerNameRef.current),
            gameType,
            message: msg,
          }),
        });
        const contentType = res.headers.get('content-type') ?? '';
        if (!res.ok || !contentType.includes('application/json')) {
          return false;
        }
        const data = (await res.json()) as HttpRpcResponse;
        if (typeof data.serverNow === 'number') {
          serverOffsetMsRef.current = data.serverNow - Date.now();
        }
        persistToken(data.playerToken);
        setConnectionStatus('connected');
        setErrorMessage((prev) => (prev && prev.includes('máy chủ') ? null : prev));

        if (Array.isArray(data.lobbyRooms)) {
          setLobbyRooms(data.lobbyRooms.filter((r) => r.gameType === gameType));
        }
        if (Array.isArray(data.messages)) {
          for (const item of data.messages) {
            if (item.type === 'lobby_rooms') {
              setLobbyRooms(item.rooms.filter((r) => r.gameType === gameType));
            } else if (item.type === 'room_state') {
              if (item.snapshot.gameType === gameType) {
                setRoomSnapshot(item.snapshot);
                setErrorMessage(null);
              }
            } else if (item.type === 'room_left') {
              setRoomSnapshot((prev) =>
                prev && prev.roomCode === item.roomCode ? null : prev
              );
            } else if (item.type === 'error') {
              setErrorMessage(item.message);
            }
          }
        } else if (data.snapshot && data.snapshot.gameType === gameType) {
          setRoomSnapshot(data.snapshot);
          setErrorMessage(null);
        }
        return true;
      } catch {
        return false;
      }
    },
    [gameType, persistToken]
  );

  const sendMessage = useCallback(
    (msg: OnlineClientMessage) => {
      const ws = wsRef.current;
      if (transportKindRef.current === 'ws' && ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
        return;
      }
      if (transportKindRef.current === 'http') {
        void postHttpRpc(msg);
        return;
      }
      if (transportKindRef.current === 'relay' && relayRef.current) {
        relayRef.current.send(msg);
        return;
      }
      pendingMessagesRef.current.push(msg);
    },
    [postHttpRpc]
  );

  const retryConnect = useCallback(() => {
    reconnectAttemptRef.current = 0;
    setErrorMessage(null);
    setConnectEpoch((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }
      if (relayRef.current) {
        relayRef.current.destroy();
        relayRef.current = null;
      }
      transportKindRef.current = null;
      setTransportKind(null);
      pendingMessagesRef.current = [];
      setConnectionStatus('idle');
      return;
    }

    let disposed = false;

    const handleServerMessage = (
      parsed: OnlineServerMessage,
      dispatchReply: (reply: OnlineClientMessage) => void
    ) => {
      if (disposed || !parsed || typeof parsed.type !== 'string') return;
      switch (parsed.type) {
        case 'welcome': {
          serverOffsetMsRef.current = parsed.serverNow - Date.now();
          persistToken(parsed.playerToken);
          setConnectionStatus('connected');
          setErrorMessage((prev) =>
            prev && prev.includes('máy chủ') ? null : prev
          );

          const cleanInviteCode = normalizeRoomCode(initialRoomCode ?? '');
          if (
            cleanInviteCode &&
            autoJoinedCodeRef.current !== cleanInviteCode &&
            parsed.activeRoomCode !== cleanInviteCode
          ) {
            autoJoinedCodeRef.current = cleanInviteCode;
            dispatchReply({
              type: 'join_room',
              roomCode: cleanInviteCode,
              playerName: sanitizePlayerName(playerNameRef.current),
              expectedGameType: gameType,
            });
          }

          if (pendingMessagesRef.current.length > 0) {
            const queued = pendingMessagesRef.current.splice(0);
            for (const item of queued) {
              dispatchReply(item);
            }
          }
          break;
        }
        case 'lobby_rooms': {
          setLobbyRooms(parsed.rooms.filter((r) => r.gameType === gameType));
          break;
        }
        case 'room_state': {
          serverOffsetMsRef.current = parsed.snapshot.serverNow - Date.now();
          if (parsed.snapshot.gameType === gameType) {
            setRoomSnapshot(parsed.snapshot);
            setErrorMessage(null);
          }
          break;
        }
        case 'room_left': {
          setRoomSnapshot((prev) =>
            prev && prev.roomCode === parsed.roomCode ? null : prev
          );
          break;
        }
        case 'error': {
          setErrorMessage(parsed.message);
          break;
        }
        case 'pong': {
          serverOffsetMsRef.current = parsed.serverNow - Date.now();
          break;
        }
      }
    };

    const startHttpTransport = async () => {
      if (disposed) return;
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore close errors
        }
        wsRef.current = null;
      }
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }

      transportKindRef.current = 'http';
      setTransportKind('http');
      sseOpenRef.current = false;

      const syncHttpState = async (isInitial: boolean): Promise<boolean> => {
        if (disposed) return false;
        try {
          const qs = new URLSearchParams({
            playerToken: playerTokenRef.current,
            playerName: sanitizePlayerName(playerNameRef.current),
            gameType,
          });
          const res = await fetch(`/api/board-online/state?${qs.toString()}`, {
            credentials: 'same-origin',
            cache: 'no-store',
            headers: {
              Accept: 'application/json',
            },
          });
          const contentType = res.headers.get('content-type') ?? '';
          if (!res.ok || !contentType.includes('application/json')) {
            throw new Error(`HTTP ${res.status}`);
          }
          const data = (await res.json()) as HttpStateResponse;
          if (disposed || typeof data?.serverNow !== 'number') return false;

          serverOffsetMsRef.current = data.serverNow - Date.now();
          persistToken(data.playerToken);
          setLobbyRooms((data.lobbyRooms ?? []).filter((r) => r.gameType === gameType));
          if (data.snapshot && data.snapshot.gameType === gameType) {
            setRoomSnapshot(data.snapshot);
          }
          setConnectionStatus('connected');
          setErrorMessage((prev) => (prev && prev.includes('máy chủ') ? null : prev));

          if (isInitial) {
            const cleanInviteCode = normalizeRoomCode(initialRoomCode ?? '');
            if (
              cleanInviteCode &&
              autoJoinedCodeRef.current !== cleanInviteCode &&
              data.activeRoomCode !== cleanInviteCode
            ) {
              autoJoinedCodeRef.current = cleanInviteCode;
              void postHttpRpc({
                type: 'join_room',
                roomCode: cleanInviteCode,
                playerName: sanitizePlayerName(playerNameRef.current),
                expectedGameType: gameType,
              });
            }
            if (pendingMessagesRef.current.length > 0) {
              const queued = pendingMessagesRef.current.splice(0);
              for (const item of queued) {
                void postHttpRpc(item);
              }
            }
          }
          return true;
        } catch {
          return false;
        }
      };

      const ok = await syncHttpState(true);
      if (disposed) return;

      if (!ok) {
        const attempt = reconnectAttemptRef.current;
        reconnectAttemptRef.current += 1;
        if (attempt >= 3) {
          setConnectionStatus('error');
          setErrorMessage('Không thể kết nối máy chủ phòng cờ. Đang thử lại tự động...');
        } else {
          setConnectionStatus('reconnecting');
        }
        const delay = attempt >= 3 ? 5000 : Math.min(4500, 800 * Math.pow(1.6, attempt));
        reconnectTimerRef.current = window.setTimeout(() => {
          void startHttpTransport();
        }, delay);
        return;
      }

      reconnectAttemptRef.current = 0;

      // Open SSE push stream for instant opponent moves/chat alongside HTTP fallback polling
      if (typeof EventSource !== 'undefined') {
        const qs = new URLSearchParams({
          playerToken: playerTokenRef.current,
          playerName: sanitizePlayerName(playerNameRef.current),
          gameType,
        });
        const es = new EventSource(`/api/board-online/events?${qs.toString()}`, {
          withCredentials: true,
        });
        sseRef.current = es;

        es.onopen = () => {
          if (disposed) {
            es.close();
            return;
          }
          sseOpenRef.current = true;
          setConnectionStatus('connected');
        };

        es.onmessage = (event) => {
          if (disposed) return;
          try {
            const parsed = JSON.parse(String(event.data)) as OnlineServerMessage;
            handleServerMessage(parsed, (reply) => {
              void postHttpRpc(reply);
            });
          } catch {
            // Ignore malformed SSE payload
          }
        };

        es.onerror = () => {
          sseOpenRef.current = false;
        };
      }

      // Lightweight backup sync in case an intermediate proxy buffers SSE or drops frames
      httpPollTimerRef.current = window.setInterval(() => {
        if (disposed) return;
        const activeSnap = roomSnapshotRef.current;
        if (!sseOpenRef.current || activeSnap?.status === 'waiting' || activeSnap?.status === 'playing') {
          void syncHttpState(false);
        }
      }, HTTP_POLL_INTERVAL_MS);
    };

    const connectWebSocket = () => {
      if (disposed) return;
      clearTimers();
      setConnectionStatus((prev) => (prev === 'idle' ? 'connecting' : 'reconnecting'));

      if (typeof WebSocket === 'undefined') {
        void startHttpTransport();
        return;
      }

      let wsOpenedWelcome = false;
      let switchedToHttp = false;

      const fallbackToHttp = () => {
        if (disposed || switchedToHttp) return;
        switchedToHttp = true;
        void startHttpTransport();
      };

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${wsProto}//${window.location.host}${BOARD_WS_PATH}`;
      let ws: WebSocket;
      try {
        ws = new WebSocket(url);
      } catch {
        fallbackToHttp();
        return;
      }
      wsRef.current = ws;
      transportKindRef.current = 'ws';
      setTransportKind('ws');

      // If WS upgrade hangs (e.g., proxy strips upgrade or auth cookie redirect stalls), fall back cleanly to HTTP+SSE
      wsWatchdogTimerRef.current = window.setTimeout(() => {
        if (!wsOpenedWelcome && !disposed) {
          fallbackToHttp();
        }
      }, WS_HANDSHAKE_TIMEOUT_MS);

      ws.onopen = () => {
        if (disposed || switchedToHttp) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;

        const helloMsg: OnlineClientMessage = {
          type: 'hello',
          playerToken: playerTokenRef.current,
          playerName: sanitizePlayerName(playerNameRef.current),
        };
        ws.send(JSON.stringify(helloMsg));

        const subMsg: OnlineClientMessage = {
          type: 'subscribe_lobby',
          gameType,
        };
        ws.send(JSON.stringify(subMsg));
      };

      ws.onmessage = (event) => {
        if (disposed || switchedToHttp) return;
        let parsed: OnlineServerMessage;
        try {
          parsed = JSON.parse(String(event.data)) as OnlineServerMessage;
        } catch {
          return;
        }
        if (parsed.type === 'welcome') {
          wsOpenedWelcome = true;
          if (wsWatchdogTimerRef.current !== null) {
            window.clearTimeout(wsWatchdogTimerRef.current);
            wsWatchdogTimerRef.current = null;
          }
        }
        handleServerMessage(parsed, (reply) => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(reply));
          } else {
            pendingMessagesRef.current.push(reply);
          }
        });
      };

      ws.onerror = () => {
        if (disposed || switchedToHttp) return;
        if (!wsOpenedWelcome) {
          fallbackToHttp();
        } else {
          setConnectionStatus('reconnecting');
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (disposed || switchedToHttp) return;
        if (!wsOpenedWelcome || reconnectAttemptRef.current >= 1) {
          fallbackToHttp();
          return;
        }
        const attempt = reconnectAttemptRef.current;
        reconnectAttemptRef.current += 1;
        const delay = Math.min(3500, 700 * Math.pow(1.6, attempt));
        setConnectionStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(connectWebSocket, delay);
      };
    };

    const startRelayTransport = () => {
      if (disposed) return;
      clearTimers();
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {
          // Ignore close errors
        }
        wsRef.current = null;
      }
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }
      if (relayRef.current) {
        relayRef.current.destroy();
        relayRef.current = null;
      }

      transportKindRef.current = 'relay';
      setTransportKind('relay');

      const relay = new CloudBoardRelay({
        playerToken: playerTokenRef.current,
        playerName: sanitizePlayerName(playerNameRef.current),
        gameType,
        onStatusChange: (status) => {
          if (disposed) return;
          setConnectionStatus(status);
          if (status === 'connected') {
            setErrorMessage((prev) => (prev && prev.includes('máy chủ') ? null : prev));
          }
        },
        onServerMessage: (parsed) => {
          handleServerMessage(parsed, (reply) => {
            relay.send(reply);
          });
        },
      });
      relayRef.current = relay;
      relay.start();
    };

    const probeBackendAndConnect = async () => {
      if (disposed) return;
      setConnectionStatus((prev) => (prev === 'idle' ? 'connecting' : 'reconnecting'));

      // Probe same-origin JSON API first so static hosts (e.g. Vercel SPA rewrites)
      // switch cleanly to CloudBoardRelay without logging bogus WebSocket 200 errors.
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const probeTimeout = window.setTimeout(() => controller?.abort(), 2500);
      try {
        const qs = new URLSearchParams({
          playerToken: playerTokenRef.current,
          playerName: sanitizePlayerName(playerNameRef.current),
          gameType,
        });
        const res = await fetch(`/api/board-online/state?${qs.toString()}`, {
          credentials: 'same-origin',
          cache: 'no-store',
          signal: controller?.signal,
          headers: { Accept: 'application/json' },
        });
        window.clearTimeout(probeTimeout);
        if (disposed) return;

        const contentType = res.headers.get('content-type') ?? '';
        if (res.ok && contentType.includes('application/json')) {
          const data = (await res.json()) as HttpStateResponse;
          if (typeof data?.serverNow === 'number') {
            serverOffsetMsRef.current = data.serverNow - Date.now();
            persistToken(data.playerToken);
            setLobbyRooms((data.lobbyRooms ?? []).filter((r) => r.gameType === gameType));
            if (data.snapshot && data.snapshot.gameType === gameType) {
              setRoomSnapshot(data.snapshot);
            }
            connectWebSocket();
            return;
          }
        }

        // Non-JSON (e.g., text/html SPA fallback on Vercel) or 404/405/501 -> static host detected
        if (!contentType.includes('application/json') || res.status === 404 || res.status === 405 || res.status === 501) {
          startRelayTransport();
          return;
        }
      } catch {
        window.clearTimeout(probeTimeout);
        if (disposed) return;
      }

      // Transient network error on same origin: still try WS -> HTTP fallback loop
      connectWebSocket();
    };

    const handlePageUnload = () => {
      relayRef.current?.destroy();
    };
    window.addEventListener('pagehide', handlePageUnload);

    void probeBackendAndConnect();

    return () => {
      disposed = true;
      window.removeEventListener('pagehide', handlePageUnload);
      clearTimers();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      if (sseRef.current) {
        sseRef.current.close();
        sseRef.current = null;
      }
      if (relayRef.current) {
        relayRef.current.destroy();
        relayRef.current = null;
      }
      transportKindRef.current = null;
    };
  }, [clearTimers, connectEpoch, enabled, gameType, initialRoomCode, persistToken, postHttpRpc]);

  // Smooth client-side clock countdown between authoritative server updates
  useEffect(() => {
    if (!enabled || !roomSnapshot || roomSnapshot.status !== 'playing' || !roomSnapshot.clocksMs) {
      return;
    }
    const id = window.setInterval(() => {
      setClockTickNow(Date.now());
    }, 250);
    return () => window.clearInterval(id);
  }, [enabled, roomSnapshot]);

  const displayClocksMs = useMemo<Record<string, number> | null>(() => {
    if (!roomSnapshot?.clocksMs) return null;
    if (roomSnapshot.status !== 'playing' || roomSnapshot.turnStartedAt === null) {
      return roomSnapshot.clocksMs;
    }
    const serverNowApprox = clockTickNow + serverOffsetMsRef.current;
    const deltaSinceSnapshot = Math.max(0, serverNowApprox - roomSnapshot.serverNow);
    const activeSeat: OnlineBoardSeat =
      roomSnapshot.gameType === 'chess'
        ? roomSnapshot.chess?.position.sideToMove ?? 'white'
        : roomSnapshot.xiangqi?.sideToMove ?? 'red';
    return {
      ...roomSnapshot.clocksMs,
      [activeSeat]: Math.max(0, (roomSnapshot.clocksMs[activeSeat] ?? 0) - deltaSinceSnapshot),
    };
  }, [clockTickNow, roomSnapshot]);

  const createRoom = useCallback(
    (options?: {
      seatPref?: OnlineSeatPreference;
      isPublic?: boolean;
      timeControl?: OnlineTimeControlId;
    }) => {
      setErrorMessage(null);
      sendMessage({
        type: 'create_room',
        gameType,
        playerName: sanitizePlayerName(playerNameRef.current),
        seatPref: options?.seatPref ?? 'first',
        isPublic: options?.isPublic ?? true,
        timeControl: options?.timeControl ?? 'untimed',
      });
    },
    [gameType, sendMessage]
  );

  const joinRoom = useCallback(
    (roomCode: string, options?: { asSpectator?: boolean }) => {
      const clean = normalizeRoomCode(roomCode);
      if (!clean) {
        setErrorMessage('Vui lòng nhập mã phòng hợp lệ.');
        return;
      }
      setErrorMessage(null);
      sendMessage({
        type: 'join_room',
        roomCode: clean,
        playerName: sanitizePlayerName(playerNameRef.current),
        asSpectator: options?.asSpectator,
        expectedGameType: gameType,
      });
    },
    [gameType, sendMessage]
  );

  const quickMatch = useCallback(
    (timeControl: OnlineTimeControlId = 'untimed') => {
      setErrorMessage(null);
      sendMessage({
        type: 'quick_match',
        gameType,
        playerName: sanitizePlayerName(playerNameRef.current),
        timeControl,
      });
    },
    [gameType, sendMessage]
  );

  const leaveRoom = useCallback(() => {
    const code = roomSnapshot?.roomCode;
    sendMessage({
      type: 'leave_room',
      roomCode: code,
    });
    setRoomSnapshot(null);
    setErrorMessage(null);
  }, [roomSnapshot?.roomCode, sendMessage]);

  const submitMove = useCallback(
    (
      from: ChessBoardCoord | XiangqiBoardCoord,
      to: ChessBoardCoord | XiangqiBoardCoord,
      promotion?: ChessPromotionType
    ) => {
      if (!roomSnapshot) return;
      sendMessage({
        type: 'make_move',
        roomCode: roomSnapshot.roomCode,
        from,
        to,
        promotion,
      });
    },
    [roomSnapshot, sendMessage]
  );

  const resign = useCallback(() => {
    if (!roomSnapshot) return;
    sendMessage({ type: 'resign', roomCode: roomSnapshot.roomCode });
  }, [roomSnapshot, sendMessage]);

  const offerDraw = useCallback(() => {
    if (!roomSnapshot) return;
    sendMessage({ type: 'offer_draw', roomCode: roomSnapshot.roomCode });
  }, [roomSnapshot, sendMessage]);

  const respondDraw = useCallback(
    (accept: boolean) => {
      if (!roomSnapshot) return;
      sendMessage({ type: 'respond_draw', roomCode: roomSnapshot.roomCode, accept });
    },
    [roomSnapshot, sendMessage]
  );

  const requestRematch = useCallback(() => {
    if (!roomSnapshot) return;
    sendMessage({ type: 'request_rematch', roomCode: roomSnapshot.roomCode });
  }, [roomSnapshot, sendMessage]);

  const sendChat = useCallback(
    (text: string) => {
      if (!roomSnapshot) return;
      const trimmed = text.trim();
      if (!trimmed) return;
      sendMessage({ type: 'send_chat', roomCode: roomSnapshot.roomCode, text: trimmed });
    },
    [roomSnapshot, sendMessage]
  );

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    playerToken,
    playerName,
    setPlayerName,
    connectionStatus,
    transportKind,
    lobbyRooms,
    roomSnapshot,
    displayClocksMs,
    errorMessage,
    clearError,
    retryConnect,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    submitMove,
    resign,
    offerDraw,
    respondDraw,
    requestRematch,
    sendChat,
  };
}
