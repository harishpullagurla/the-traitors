import crypto from "crypto";
import { ROOM_CODE_ALPHABET } from "../shared/constants";
import { createEmptyNightState, type InternalPlayer, type InternalRoom } from "./gameEngine";

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();

  private generateRoomCode(): string {
    for (let attempt = 0; attempt < 50; attempt++) {
      let code = "";
      for (let i = 0; i < 6; i++) {
        code += ROOM_CODE_ALPHABET[crypto.randomInt(0, ROOM_CODE_ALPHABET.length)];
      }
      if (!this.rooms.has(code)) return code;
    }
    throw new Error("Could not generate a unique room code.");
  }

  private generateId(bytes = 8): string {
    return crypto.randomBytes(bytes).toString("hex");
  }

  getRoom(code: string): InternalRoom | undefined {
    return this.rooms.get(code.trim().toUpperCase());
  }

  createRoom(hostName: string, socketId: string): { room: InternalRoom; player: InternalPlayer } {
    const cleanName = hostName.trim().slice(0, 20);
    if (!cleanName) throw new Error("Please enter your name.");

    const code = this.generateRoomCode();
    const playerId = this.generateId(6);
    const sessionToken = this.generateId(16);

    const player: InternalPlayer = {
      id: playerId,
      name: cleanName,
      sessionToken,
      socketId,
      isConnected: true,
      isAlive: true,
      isReady: false,
      role: null,
    };

    const room: InternalRoom = {
      code,
      hostId: playerId,
      phase: "LOBBY",
      round: 1,
      settings: {
        traitorCount: 1,
        discussionSeconds: 180,
        revealDayVotesLive: true,
      },
      players: new Map([[playerId, player]]),
      playerOrder: [playerId],
      night: createEmptyNightState(),
      pendingNight: null,
      pendingBanishmentTargetId: null,
      dayTimer: { endsAt: null, pausedRemainingMs: null, isRunning: false },
      dayVotes: {},
      morningNews: null,
      banishmentReport: null,
      newsArchive: [],
      winner: null,
      winReason: null,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.rooms.set(code, room);
    return { room, player };
  }

  joinRoom(
    rawCode: string,
    rawName: string,
    socketId: string
  ): { room: InternalRoom; player: InternalPlayer } {
    const room = this.getRoom(rawCode);
    if (!room) throw new Error("No room found with that 6-letter code.");
    if (room.phase !== "LOBBY") {
      throw new Error("This game already started.");
    }
    if (room.players.size >= 16) {
      throw new Error("This room is full (max 16 players).");
    }

    const cleanName = rawName.trim().slice(0, 20);
    if (!cleanName) throw new Error("Please enter your name.");

    const duplicate = [...room.players.values()].some(
      (p) => p.name.toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicate) {
      throw new Error(`Someone named "${cleanName}" is already in the room.`);
    }

    const playerId = this.generateId(6);
    const sessionToken = this.generateId(16);

    const player: InternalPlayer = {
      id: playerId,
      name: cleanName,
      sessionToken,
      socketId,
      isConnected: true,
      isAlive: true,
      isReady: false,
      role: null,
    };

    room.players.set(playerId, player);
    room.playerOrder.push(playerId);
    room.updatedAt = Date.now();
    return { room, player };
  }

  rejoinRoom(
    rawCode: string,
    playerId: string,
    sessionToken: string,
    socketId: string
  ): { room: InternalRoom; player: InternalPlayer } {
    const room = this.getRoom(rawCode);
    if (!room) throw new Error("Room no longer exists.");
    const player = room.players.get(playerId);
    if (!player || player.sessionToken !== sessionToken) {
      throw new Error("Session expired or invalid.");
    }
    player.socketId = socketId;
    player.isConnected = true;
    room.updatedAt = Date.now();
    return { room, player };
  }

  handleDisconnect(socketId: string): { room: InternalRoom; player: InternalPlayer } | null {
    for (const room of this.rooms.values()) {
      for (const player of room.players.values()) {
        if (player.socketId === socketId) {
          player.socketId = null;
          player.isConnected = false;
          room.updatedAt = Date.now();
          return { room, player };
        }
      }
    }
    return null;
  }

  removePlayerInLobby(room: InternalRoom, targetId: string): InternalPlayer | null {
    if (room.phase !== "LOBBY") return null;
    const target = room.players.get(targetId);
    if (!target) return null;
    room.players.delete(targetId);
    room.playerOrder = room.playerOrder.filter((id) => id !== targetId);
    if (room.hostId === targetId && room.playerOrder.length > 0) {
      room.hostId = room.playerOrder[0];
    }
    room.updatedAt = Date.now();
    return target;
  }

  cleanupStaleRooms(maxIdleMs = 6 * 60 * 60 * 1000): void {
    const now = Date.now();
    for (const [code, room] of this.rooms.entries()) {
      const anyConnected = [...room.players.values()].some((p) => p.isConnected);
      if (!anyConnected && now - room.updatedAt > maxIdleMs) {
        this.rooms.delete(code);
      }
    }
  }
}
