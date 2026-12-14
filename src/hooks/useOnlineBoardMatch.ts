import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BoardCoord as ChessBoardCoord, ChessPromotionType } from '../utils/chessEngine.ts';
import type { BoardCoord as XiangqiBoardCoord } from '../utils/xiangqiEngine.ts';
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

export interface UseOnlineBoardMatchOptions {
  gameType: OnlineBoardGameType;
  enabled: boolean;
  initialRoomCode?: string | null;
}

export function useOnlineBoardMatch({
  gameType,
  enabled,
  initialRoomCode,
}: UseOnlineBoardMatchOptions) {
  const [playerToken, setPlayerToken] = useState<string>(() => getOrCreateSessionPlayerToken());
  const [playerName, setPlayerNameState] = useState<string>(() => readStoredPlayerName());
  const [connectionStatus, setConnectionStatus] = useState<OnlineConnectionStatus>('idle');
  const [lobbyRooms, setLobbyRooms] = useState<OnlineRoomSummary[]>([]);
  const [roomSnapshot, setRoomSnapshot] = useState<OnlineRoomSnapshot | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clockTickNow, setClockTickNow] = useState<number>(() => Date.now());

  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const pendingMessagesRef = useRef<OnlineClientMessage[]>([]);
  const autoJoinedCodeRef = useRef<string | null>(null);
  const playerTokenRef = useRef(playerToken);
  playerTokenRef.current = playerToken;
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const serverOffsetMsRef = useRef<number>(0);

  const setPlayerName = useCallback((nextRaw: string) => {
    setPlayerNameState(nextRaw);
    try {
      window.localStorage.setItem(PLAYER_NAME_STORAGE_KEY, sanitizePlayerName(nextRaw));
    } catch {
      // Ignore storage errors
    }
  }, []);

  const clearReconnectTimer = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
  }, []);

  const sendMessage = useCallback((msg: OnlineClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    } else {
      pendingMessagesRef.current.push(msg);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
      pendingMessagesRef.current = [];
      setConnectionStatus('idle');
      return;
    }

    let disposed = false;

    const connect = () => {
      if (disposed) return;
      clearReconnectTimer();
      setConnectionStatus((prev) => (prev === 'idle' ? 'connecting' : 'reconnecting'));

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${wsProto}//${window.location.host}${BOARD_WS_PATH}`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        reconnectAttemptRef.current = 0;
        setConnectionStatus('connected');
        setErrorMessage(null);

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

        if (pendingMessagesRef.current.length > 0) {
          const queued = pendingMessagesRef.current.splice(0);
          for (const item of queued) {
            ws.send(JSON.stringify(item));
          }
        }
      };

      ws.onmessage = (event) => {
        if (disposed) return;
        let parsed: OnlineServerMessage;
        try {
          parsed = JSON.parse(String(event.data)) as OnlineServerMessage;
        } catch {
          return;
        }
        if (!parsed || typeof parsed.type !== 'string') return;

        switch (parsed.type) {
          case 'welcome': {
            serverOffsetMsRef.current = parsed.serverNow - Date.now();
            if (parsed.playerToken && parsed.playerToken !== playerTokenRef.current) {
              setPlayerToken(parsed.playerToken);
              try {
                window.sessionStorage.setItem(PLAYER_TOKEN_STORAGE_KEY, parsed.playerToken);
              } catch {
                // Ignore
              }
            }
            const cleanInviteCode = normalizeRoomCode(initialRoomCode ?? '');
            if (
              cleanInviteCode &&
              autoJoinedCodeRef.current !== cleanInviteCode &&
              parsed.activeRoomCode !== cleanInviteCode
            ) {
              autoJoinedCodeRef.current = cleanInviteCode;
              ws.send(
                JSON.stringify({
                  type: 'join_room',
                  roomCode: cleanInviteCode,
                  playerName: sanitizePlayerName(playerNameRef.current),
                  expectedGameType: gameType,
                } satisfies OnlineClientMessage)
              );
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

      ws.onerror = () => {
        if (!disposed) {
          setConnectionStatus('reconnecting');
        }
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          wsRef.current = null;
        }
        if (disposed) return;
        const attempt = reconnectAttemptRef.current;
        reconnectAttemptRef.current += 1;
        const delay = Math.min(6000, 700 * Math.pow(1.6, attempt));
        setConnectionStatus('reconnecting');
        reconnectTimerRef.current = window.setTimeout(connect, delay);
      };
    };

    connect();

    return () => {
      disposed = true;
      clearReconnectTimer();
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [clearReconnectTimer, enabled, gameType, initialRoomCode]);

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
    lobbyRooms,
    roomSnapshot,
    displayClocksMs,
    errorMessage,
    clearError,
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
