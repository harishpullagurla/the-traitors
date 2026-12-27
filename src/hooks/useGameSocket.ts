"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import type {
  AckResult,
  ClientRoomState,
  ClientToServerEvents,
  GamePhase,
  RoomSettings,
  ServerToClientEvents,
  SessionCredentials,
} from "@/shared/types";

const SESSION_KEY = "traitors_session_v1";

export interface ToastItem {
  id: number;
  message: string;
  tone: "gold" | "crimson" | "emerald";
}

export function loadStoredSession(): SessionCredentials | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SessionCredentials;
  } catch {
    return null;
  }
}

export function saveStoredSession(creds: SessionCredentials): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(creds));
  } catch {
    // Ignore storage errors
  }
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage errors
  }
}

type GameSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function useGameSocket(expectedRoomCode?: string) {
  const socketRef = useRef<GameSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<ClientRoomState | null>(null);
  const [sessionMissing, setSessionMissing] = useState(false);
  const [kickedReason, setKickedReason] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastSeq = useRef(0);

  const pushToast = useCallback(
    (message: string, tone: ToastItem["tone"] = "gold") => {
      const id = ++toastSeq.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  useEffect(() => {
    const socket: GameSocket = io({
      transports: ["websocket", "polling"],
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 600,
    });
    socketRef.current = socket;

    const tryRejoin = () => {
      if (!expectedRoomCode) return;
      const stored = loadStoredSession();
      if (!stored || stored.roomCode.toUpperCase() !== expectedRoomCode.toUpperCase()) {
        setSessionMissing(true);
        return;
      }
      socket.emit(
        "room:rejoin",
        {
          roomCode: stored.roomCode,
          playerId: stored.playerId,
          sessionToken: stored.sessionToken,
        },
        (res) => {
          if (!res.ok) {
            clearStoredSession();
            setSessionMissing(true);
          } else {
            setSessionMissing(false);
          }
        }
      );
    };

    socket.on("connect", () => {
      setConnected(true);
      tryRejoin();
    });

    socket.on("disconnect", () => {
      setConnected(false);
    });

    socket.on("room:state", (state) => {
      setRoomState(state);
      setSessionMissing(false);
    });

    socket.on("room:toast", ({ message, tone }) => {
      pushToast(message, tone);
    });

    socket.on("room:kicked", ({ reason }) => {
      clearStoredSession();
      setKickedReason(reason);
      setRoomState(null);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [expectedRoomCode, pushToast]);

  const emitWithAck = useCallback(
    async <T = undefined>(
      fn: (socket: GameSocket, done: (res: AckResult<T>) => void) => void
    ): Promise<AckResult<T>> => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        return { ok: false, error: "Connection lost. Reconnecting to the manor..." };
      }
      return new Promise((resolve) => {
        fn(socket, (res) => resolve(res));
      });
    },
    []
  );

  const createRoom = useCallback(
    async (name: string) => {
      const res = await emitWithAck<SessionCredentials>((socket, done) => {
        socket.emit("room:create", { name }, done);
      });
      if (res.ok && res.data) {
        saveStoredSession(res.data);
      }
      return res;
    },
    [emitWithAck]
  );

  const joinRoom = useCallback(
    async (roomCode: string, name: string) => {
      const res = await emitWithAck<SessionCredentials>((socket, done) => {
        socket.emit("room:join", { roomCode: roomCode.toUpperCase(), name }, done);
      });
      if (res.ok && res.data) {
        saveStoredSession(res.data);
      }
      return res;
    },
    [emitWithAck]
  );

  const updateSettings = useCallback(
    (payload: Partial<RoomSettings>) =>
      emitWithAck((socket, done) => socket.emit("lobby:updateSettings", payload, done)),
    [emitWithAck]
  );

  const kickPlayer = useCallback(
    (targetId: string) =>
      emitWithAck((socket, done) => socket.emit("lobby:kickPlayer", { targetId }, done)),
    [emitWithAck]
  );

  const startGame = useCallback(
    () => emitWithAck((socket, done) => socket.emit("lobby:startGame", done)),
    [emitWithAck]
  );

  const toggleReady = useCallback(
    () => emitWithAck((socket, done) => socket.emit("role:ready", done)),
    [emitWithAck]
  );

  const traitorVote = useCallback(
    (targetId: string) =>
      emitWithAck((socket, done) => socket.emit("night:traitorVote", { targetId }, done)),
    [emitWithAck]
  );

  const shieldProtect = useCallback(
    (targetId: string) =>
      emitWithAck((socket, done) => socket.emit("night:shieldProtect", { targetId }, done)),
    [emitWithAck]
  );

  const daggerStrike = useCallback(
    (targetId: string | null, pass = false) =>
      emitWithAck((socket, done) => socket.emit("night:daggerStrike", { targetId, pass }, done)),
    [emitWithAck]
  );

  const advancePhase = useCallback(
    (payload?: { targetPhase?: GamePhase; tieBreakTargetId?: string }) =>
      emitWithAck((socket, done) => socket.emit("god:advancePhase", payload, done)),
    [emitWithAck]
  );

  const resolveNight = useCallback(
    (tieBreakTargetId?: string) =>
      emitWithAck((socket, done) => socket.emit("god:resolveNight", { tieBreakTargetId }, done)),
    [emitWithAck]
  );

  const openLetter = useCallback(
    () => emitWithAck((socket, done) => socket.emit("morning:openLetter", done)),
    [emitWithAck]
  );

  const declareVerdict = useCallback(
    () => emitWithAck((socket, done) => socket.emit("god:declareVerdict", done)),
    [emitWithAck]
  );

  const confirmBanishment = useCallback(
    () => emitWithAck((socket, done) => socket.emit("god:confirmBanishment", done)),
    [emitWithAck]
  );

  const timerControl = useCallback(
    (action: "start" | "pause" | "resume" | "add30" | "set", seconds?: number) =>
      emitWithAck((socket, done) => socket.emit("god:timerControl", { action, seconds }, done)),
    [emitWithAck]
  );

  const dayVote = useCallback(
    (targetId: string | null, skip = false) =>
      emitWithAck((socket, done) => socket.emit("day:vote", { targetId, skip }, done)),
    [emitWithAck]
  );

  const closeVoting = useCallback(
    (tieBreakTargetId?: string | null) =>
      emitWithAck((socket, done) => socket.emit("god:closeVoting", { tieBreakTargetId }, done)),
    [emitWithAck]
  );

  const playAgain = useCallback(
    () => emitWithAck((socket, done) => socket.emit("game:playAgain", done)),
    [emitWithAck]
  );

  return {
    connected,
    roomState,
    sessionMissing,
    kickedReason,
    toasts,
    pushToast,
    createRoom,
    joinRoom,
    updateSettings,
    kickPlayer,
    startGame,
    toggleReady,
    traitorVote,
    shieldProtect,
    daggerStrike,
    advancePhase,
    resolveNight,
    openLetter,
    declareVerdict,
    confirmBanishment,
    timerControl,
    dayVote,
    closeVoting,
    playAgain,
  };
}
