import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudCardRelay } from '../utils/cloudCardRelay.ts';
import {
  extractRoomCodeFromInput,
  normalizeRoomCode,
  sanitizePlayerName,
} from '../utils/onlineBoardProtocol.ts';
import {
  CARD_WS_PATH,
  type OnlineCardClientMessage,
  type OnlineCardGameType,
  type OnlineCardRoomSnapshot,
  type OnlineCardRoomSummary,
  type OnlineCardServerMessage,
} from '../utils/onlineCardProtocol.ts';
import type { TienLenVariant } from '../utils/tienLenEngine.ts';
import type { OnlineConnectionStatus, OnlineTransportKind } from './useOnlineBoardMatch.ts';

const CARD_TOKEN_KEY = 'card-online-player-token';
const CARD_NAME_KEY = 'board-online-player-name';

function getOrCreateCardToken(): string {
  if (typeof window === 'undefined') return 'cp-ssr';
  try {
    const existing = window.sessionStorage.getItem(CARD_TOKEN_KEY);
    if (existing && existing.length >= 8) return existing;
    const rand =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
        : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const fresh = `cp-${rand}`;
    window.sessionStorage.setItem(CARD_TOKEN_KEY, fresh);
    return fresh;
  } catch {
    return `cp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  }
}

function readCardPlayerName(): string {
  if (typeof window === 'undefined') return 'Bài Thủ';
  try {
    const raw = window.localStorage.getItem(CARD_NAME_KEY);
    if (raw) return sanitizePlayerName(raw, 'Bài Thủ');
  } catch {
    // Ignore storage error
  }
  return `Bài Thủ ${Math.floor(100 + Math.random() * 900)}`;
}

export interface UseOnlineCardMatchOptions {
  gameType: OnlineCardGameType;
  enabled: boolean;
  initialRoomCode?: string | null;
}

export function useOnlineCardMatch({
  gameType,
  enabled,
  initialRoomCode,
}: UseOnlineCardMatchOptions) {
  const [playerToken] = useState<string>(() => getOrCreateCardToken());
  const [playerName, setPlayerNameState] = useState<string>(() => readCardPlayerName());
  const [connectionStatus, setConnectionStatus] = useState<OnlineConnectionStatus>('idle');
  const [transportKind, setTransportKind] = useState<OnlineTransportKind>(null);
  const [lobbyRooms, setLobbyRooms] = useState<OnlineCardRoomSummary[]>([]);
  const [roomSnapshot, setRoomSnapshot] = useState<OnlineCardRoomSnapshot | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [connectEpoch, setConnectEpoch] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const sseRef = useRef<EventSource | null>(null);
  const relayRef = useRef<CloudCardRelay | null>(null);
  const transportRef = useRef<OnlineTransportKind>(null);
  const playerNameRef = useRef(playerName);
  playerNameRef.current = playerName;
  const roomRef = useRef<OnlineCardRoomSnapshot | null>(null);
  roomRef.current = roomSnapshot;
  const autoJoinedRef = useRef<string | null>(null);

  const handleServerMessage = useCallback(
    (msg: OnlineCardServerMessage) => {
      switch (msg.type) {
        case 'welcome':
          if (initialRoomCode) {
            const clean = extractRoomCodeFromInput(initialRoomCode);
            if (clean && autoJoinedRef.current !== clean) {
              autoJoinedRef.current = clean;
              window.setTimeout(() => {
                sendRaw({
                  type: 'join_room',
                  roomCode: clean,
                  playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
                  expectedGameType: gameType,
                });
              }, 80);
            }
          }
          break;
        case 'lobby_rooms':
          setLobbyRooms(msg.rooms.filter((r) => r.gameType === gameType));
          break;
        case 'room_state':
          if (msg.snapshot.gameType === gameType) {
            setRoomSnapshot(msg.snapshot);
            setErrorMessage(null);
          }
          break;
        case 'room_left':
          setRoomSnapshot((prev) => (prev?.roomCode === msg.roomCode ? null : prev));
          break;
        case 'error':
          setErrorMessage(msg.message);
          break;
        default:
          break;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [gameType, initialRoomCode]
  );

  const postHttpRpc = useCallback(
    async (msg: OnlineCardClientMessage) => {
      try {
        const res = await fetch('/api/card-online/rpc', {
          method: 'POST',
          credentials: 'same-origin',
          headers: {
            'Content-Type': 'application/json',
            'x-card-token': playerToken,
          },
          body: JSON.stringify({
            playerToken,
            playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
            message: msg,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as {
          messages?: OnlineCardServerMessage[];
          lobbyRooms?: OnlineCardRoomSummary[];
          snapshot?: OnlineCardRoomSnapshot | null;
        };
        if (Array.isArray(data.messages)) {
          for (const m of data.messages) handleServerMessage(m);
        }
        if (Array.isArray(data.lobbyRooms)) {
          setLobbyRooms(data.lobbyRooms.filter((r) => r.gameType === gameType));
        }
        if (data.snapshot && data.snapshot.gameType === gameType) {
          setRoomSnapshot(data.snapshot);
        }
      } catch {
        setErrorMessage('Mất kết nối máy chủ phòng bài.');
      }
    },
    [gameType, handleServerMessage, playerToken]
  );

  const sendRaw = useCallback(
    (msg: OnlineCardClientMessage) => {
      if (transportRef.current === 'ws' && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(msg));
        return;
      }
      if (transportRef.current === 'relay' && relayRef.current) {
        relayRef.current.send(msg);
        return;
      }
      if (transportRef.current === 'http') {
        void postHttpRpc(msg);
      }
    },
    [postHttpRpc]
  );

  const setPlayerName = useCallback(
    (next: string) => {
      const cleaned = next.slice(0, 24);
      setPlayerNameState(cleaned);
      playerNameRef.current = cleaned;
      try {
        window.localStorage.setItem(CARD_NAME_KEY, sanitizePlayerName(cleaned, 'Bài Thủ'));
      } catch {
        // Ignore storage error
      }
      relayRef.current?.updatePlayerName(cleaned);
      if (cleaned.trim()) {
        sendRaw({
          type: 'hello',
          playerToken,
          playerName: sanitizePlayerName(cleaned, 'Bài Thủ'),
        });
      }
    },
    [playerToken, sendRaw]
  );

  const retryConnect = useCallback(() => {
    setErrorMessage(null);
    setConnectEpoch((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      wsRef.current?.close();
      wsRef.current = null;
      sseRef.current?.close();
      sseRef.current = null;
      relayRef.current?.destroy();
      relayRef.current = null;
      transportRef.current = null;
      setTransportKind(null);
      setConnectionStatus('idle');
      return;
    }

    let disposed = false;
    setConnectionStatus('connecting');

    const startRelay = () => {
      if (disposed) return;
      wsRef.current?.close();
      wsRef.current = null;
      sseRef.current?.close();
      sseRef.current = null;
      transportRef.current = 'relay';
      setTransportKind('relay');
      const relay = new CloudCardRelay({
        playerToken,
        playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
        gameType,
        onStatusChange: (st) => {
          if (!disposed) setConnectionStatus(st);
        },
        onServerMessage: (m) => {
          if (!disposed) handleServerMessage(m);
        },
      });
      relayRef.current = relay;
      relay.start();
    };

    const startHttpFallback = () => {
      if (disposed) return;
      transportRef.current = 'http';
      setTransportKind('http');
      setConnectionStatus('connected');
      const sse = new EventSource(
        `/api/card-online/events?token=${encodeURIComponent(playerToken)}&gameType=${gameType}`
      );
      sse.onmessage = (ev) => {
        try {
          handleServerMessage(JSON.parse(ev.data) as OnlineCardServerMessage);
        } catch {
          // Ignore malformed
        }
      };
      sseRef.current = sse;
      void fetch(`/api/card-online/state?token=${encodeURIComponent(playerToken)}&gameType=${gameType}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data: { lobbyRooms?: OnlineCardRoomSummary[]; snapshot?: OnlineCardRoomSnapshot | null } | null) => {
          if (disposed || !data) return;
          if (Array.isArray(data.lobbyRooms)) {
            setLobbyRooms(data.lobbyRooms.filter((r) => r.gameType === gameType));
          }
          if (data.snapshot && data.snapshot.gameType === gameType) {
            setRoomSnapshot(data.snapshot);
          }
          handleServerMessage({
            type: 'welcome',
            playerToken,
            serverNow: Date.now(),
            activeRoomCode: data.snapshot?.roomCode ?? null,
          });
        })
        .catch(() => startRelay());
    };

    const connectWs = () => {
      if (disposed) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}${CARD_WS_PATH}`);
      wsRef.current = ws;
      let opened = false;
      const watchdog = window.setTimeout(() => {
        if (!opened && !disposed) {
          ws.close();
          startHttpFallback();
        }
      }, 2200);

      ws.onopen = () => {
        opened = true;
        window.clearTimeout(watchdog);
        if (disposed) {
          ws.close();
          return;
        }
        transportRef.current = 'ws';
        setTransportKind('ws');
        setConnectionStatus('connected');
        ws.send(
          JSON.stringify({
            type: 'hello',
            playerToken,
            playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
          })
        );
        ws.send(JSON.stringify({ type: 'subscribe_lobby', gameType }));
      };
      ws.onmessage = (ev) => {
        try {
          handleServerMessage(JSON.parse(String(ev.data)) as OnlineCardServerMessage);
        } catch {
          // Ignore malformed
        }
      };
      ws.onclose = () => {
        window.clearTimeout(watchdog);
        if (!disposed && opened) {
          setConnectionStatus('reconnecting');
          startHttpFallback();
        }
      };
      ws.onerror = () => {
        if (!opened && !disposed) {
          window.clearTimeout(watchdog);
          startHttpFallback();
        }
      };
    };

    const probe = async () => {
      try {
        const res = await fetch(
          `/api/card-online/rooms?gameType=${gameType}`,
          { cache: 'no-store', headers: { Accept: 'application/json' } }
        );
        if (disposed) return;
        const ct = res.headers.get('content-type') ?? '';
        if (res.ok && ct.includes('application/json')) {
          const data = (await res.json()) as { rooms?: OnlineCardRoomSummary[] };
          if (Array.isArray(data.rooms)) {
            setLobbyRooms(data.rooms.filter((r) => r.gameType === gameType));
          }
          connectWs();
          return;
        }
        startRelay();
      } catch {
        if (!disposed) startRelay();
      }
    };

    void probe();

    return () => {
      disposed = true;
      wsRef.current?.close();
      wsRef.current = null;
      sseRef.current?.close();
      sseRef.current = null;
      relayRef.current?.destroy();
      relayRef.current = null;
      transportRef.current = null;
    };
  }, [connectEpoch, enabled, gameType, handleServerMessage, playerToken]);

  const createRoom = useCallback(
    (opts?: { variant?: TienLenVariant; maxPlayers?: number; isPublic?: boolean }) => {
      setErrorMessage(null);
      sendRaw({
        type: 'create_room',
        gameType,
        playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
        variant: opts?.variant,
        maxPlayers: opts?.maxPlayers ?? 4,
        isPublic: opts?.isPublic ?? true,
      });
    },
    [gameType, sendRaw]
  );

  const joinRoom = useCallback(
    (rawCode: string, asSpectator = false) => {
      const clean = extractRoomCodeFromInput(rawCode);
      if (!clean) {
        setErrorMessage('Mã phòng không hợp lệ.');
        return;
      }
      setErrorMessage(null);
      sendRaw({
        type: 'join_room',
        roomCode: clean,
        playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
        asSpectator,
        expectedGameType: gameType,
      });
    },
    [gameType, sendRaw]
  );

  const quickMatch = useCallback(
    (variant?: TienLenVariant) => {
      setErrorMessage(null);
      sendRaw({
        type: 'quick_match',
        gameType,
        playerName: sanitizePlayerName(playerNameRef.current, 'Bài Thủ'),
        variant,
      });
    },
    [gameType, sendRaw]
  );

  const leaveRoom = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'leave_room', roomCode: code });
    setRoomSnapshot(null);
    setErrorMessage(null);
  }, [sendRaw]);

  const setVariant = useCallback(
    (variant: TienLenVariant) => {
      const code = roomRef.current?.roomCode;
      if (code) sendRaw({ type: 'set_variant', roomCode: code, variant });
    },
    [sendRaw]
  );

  const addBot = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'add_bot', roomCode: code });
  }, [sendRaw]);

  const removeBot = useCallback(
    (seatIndex?: number) => {
      const code = roomRef.current?.roomCode;
      if (code) sendRaw({ type: 'remove_bot', roomCode: code, seatIndex });
    },
    [sendRaw]
  );

  const startMatch = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'start_match', roomCode: code });
  }, [sendRaw]);

  const tienLenPlay = useCallback(
    (cardIds: string[]) => {
      const code = roomRef.current?.roomCode;
      if (code) sendRaw({ type: 'tien_len_play', roomCode: code, cardIds });
    },
    [sendRaw]
  );

  const tienLenPass = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'tien_len_pass', roomCode: code });
  }, [sendRaw]);

  const phomDraw = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'phom_draw', roomCode: code });
  }, [sendRaw]);

  const phomEat = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'phom_eat', roomCode: code });
  }, [sendRaw]);

  const phomSend = useCallback(
    (cardId: string, targetSeat: number, targetMeldIndex: number) => {
      const code = roomRef.current?.roomCode;
      if (code) {
        sendRaw({ type: 'phom_send', roomCode: code, cardId, targetSeat, targetMeldIndex });
      }
    },
    [sendRaw]
  );

  const phomFinishSend = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'phom_finish_send', roomCode: code });
  }, [sendRaw]);

  const phomDiscard = useCallback(
    (cardId: string) => {
      const code = roomRef.current?.roomCode;
      if (code) sendRaw({ type: 'phom_discard', roomCode: code, cardId });
    },
    [sendRaw]
  );

  const requestRematch = useCallback(() => {
    const code = roomRef.current?.roomCode;
    if (code) sendRaw({ type: 'request_rematch', roomCode: code });
  }, [sendRaw]);

  const sendChat = useCallback(
    (text: string) => {
      const code = roomRef.current?.roomCode;
      if (code && text.trim()) sendRaw({ type: 'send_chat', roomCode: code, text: text.trim() });
    },
    [sendRaw]
  );

  const refreshLobby = useCallback(() => {
    sendRaw({ type: 'subscribe_lobby', gameType });
  }, [gameType, sendRaw]);

  const clearError = useCallback(() => setErrorMessage(null), []);

  return {
    playerToken,
    playerName,
    setPlayerName,
    connectionStatus,
    transportKind,
    lobbyRooms,
    roomSnapshot,
    errorMessage,
    clearError,
    retryConnect,
    refreshLobby,
    createRoom,
    joinRoom,
    quickMatch,
    leaveRoom,
    setVariant,
    addBot,
    removeBot,
    startMatch,
    tienLenPlay,
    tienLenPass,
    phomDraw,
    phomEat,
    phomSend,
    phomFinishSend,
    phomDiscard,
    requestRematch,
    sendChat,
  };
}
