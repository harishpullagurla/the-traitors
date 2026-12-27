import http from "http";
import os from "os";
import next from "next";
import { Server } from "socket.io";
import {
  assignRolesAndStart,
  confirmBanishmentAndContinue,
  createEmptyNightState,
  declareMorningVerdict,
  getAliveNonGodPlayers,
  getAlivePlayersByRole,
  getGodPlayer,
  resetRoomToLobby,
  resolveDayBanishment,
  resolveNightPhase,
  tallyVotes,
  type InternalRoom,
} from "./gameEngine";
import { projectRoomForPlayer } from "./projector";
import { RoomManager } from "./roomManager";
import { computeMaxTraitorsForPlayers } from "../shared/constants";
import type {
  ClientToServerEvents,
  GamePhase,
  ServerToClientEvents,
} from "../shared/types";

const dev = process.env.NODE_ENV !== "production";
const hostname = "0.0.0.0";
const port = Number(process.env.PORT || 3000);

const app = next({ dev, hostname: "localhost", port });
const handle = app.getRequestHandler();

interface SocketData {
  roomCode?: string;
  playerId?: string;
}

function getLocalNetworkUrl(p: number): string | null {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] ?? []) {
      if (iface.family === "IPv4" && !iface.internal) {
        return `http://${iface.address}:${p}`;
      }
    }
  }
  return null;
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    handle(req, res);
  });

  const io = new Server<
    ClientToServerEvents,
    ServerToClientEvents,
    Record<string, never>,
    SocketData
  >(server, {
    cors: { origin: "*" },
    pingInterval: 10000,
    pingTimeout: 20000,
  });

  const roomManager = new RoomManager();

  // Periodic stale room cleanup every 15 minutes
  setInterval(() => roomManager.cleanupStaleRooms(), 15 * 60 * 1000).unref();

  function emitRoomState(room: InternalRoom): void {
    for (const player of room.players.values()) {
      if (!player.socketId) continue;
      try {
        const snapshot = projectRoomForPlayer(room, player.id);
        io.to(player.socketId).emit("room:state", snapshot);
      } catch {
        // Ignore stale socket projections
      }
    }
  }

  function requireContext(socket: { data: SocketData }) {
    const { roomCode, playerId } = socket.data;
    if (!roomCode || !playerId) return null;
    const room = roomManager.getRoom(roomCode);
    if (!room) return null;
    const player = room.players.get(playerId);
    if (!player) return null;
    return { room, player };
  }

  io.on("connection", (socket) => {
    socket.on("room:create", ({ name }, cb) => {
      try {
        const { room, player } = roomManager.createRoom(name, socket.id);
        socket.data.roomCode = room.code;
        socket.data.playerId = player.id;
        socket.join(room.code);
        cb({
          ok: true,
          data: {
            roomCode: room.code,
            playerId: player.id,
            sessionToken: player.sessionToken,
            playerName: player.name,
          },
        });
        emitRoomState(room);
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : "Could not create room." });
      }
    });

    socket.on("room:join", ({ roomCode, name }, cb) => {
      try {
        const { room, player } = roomManager.joinRoom(roomCode, name, socket.id);
        socket.data.roomCode = room.code;
        socket.data.playerId = player.id;
        socket.join(room.code);
        cb({
          ok: true,
          data: {
            roomCode: room.code,
            playerId: player.id,
            sessionToken: player.sessionToken,
            playerName: player.name,
          },
        });
        emitRoomState(room);
        socket.to(room.code).emit("room:toast", {
          message: `${player.name} joined the room.`,
          tone: "gold",
        });
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : "Could not join room." });
      }
    });

    socket.on("room:rejoin", ({ roomCode, playerId, sessionToken }, cb) => {
      try {
        const { room, player } = roomManager.rejoinRoom(
          roomCode,
          playerId,
          sessionToken,
          socket.id
        );
        socket.data.roomCode = room.code;
        socket.data.playerId = player.id;
        socket.join(room.code);
        cb({ ok: true, data: { code: room.code } });
        emitRoomState(room);
      } catch (err) {
        cb({ ok: false, error: err instanceof Error ? err.message : "Could not rejoin room." });
      }
    });

    socket.on("lobby:updateSettings", (payload, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "LOBBY") return cb?.({ ok: false, error: "Game already started." });
      if (player.id !== room.hostId) return cb?.({ ok: false, error: "Only the Host can adjust settings." });

      if (typeof payload.traitorCount === "number" && Number.isInteger(payload.traitorCount)) {
        const maxAllowed = Math.max(1, computeMaxTraitorsForPlayers(Math.max(4, room.players.size)));
        room.settings.traitorCount = Math.max(1, Math.min(maxAllowed, payload.traitorCount));
      }
      if (
        typeof payload.discussionSeconds === "number" &&
        payload.discussionSeconds >= 30 &&
        payload.discussionSeconds <= 900
      ) {
        room.settings.discussionSeconds = Math.round(payload.discussionSeconds);
      }
      if (typeof payload.revealDayVotesLive === "boolean") {
        room.settings.revealDayVotesLive = payload.revealDayVotesLive;
      }

      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("lobby:kickPlayer", ({ targetId }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "LOBBY") return cb?.({ ok: false, error: "Cannot remove during active game." });
      if (player.id !== room.hostId) return cb?.({ ok: false, error: "Only the Host can remove players." });
      if (targetId === player.id) return cb?.({ ok: false, error: "Cannot remove yourself." });

      const removed = roomManager.removePlayerInLobby(room, targetId);
      if (!removed) return cb?.({ ok: false, error: "Player not found." });

      if (removed.socketId) {
        io.to(removed.socketId).emit("room:kicked", {
          reason: "You were removed from the room by the Host.",
        });
      }

      // Clamp traitorCount if needed
      const maxAllowed = Math.max(1, computeMaxTraitorsForPlayers(Math.max(4, room.players.size)));
      if (room.settings.traitorCount > maxAllowed) {
        room.settings.traitorCount = maxAllowed;
      }

      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("lobby:startGame", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "LOBBY") return cb?.({ ok: false, error: "Game already started." });
      if (player.id !== room.hostId) return cb?.({ ok: false, error: "Only the Host can start the game." });

      try {
        assignRolesAndStart(room);
        const god = getGodPlayer(room);
        cb?.({ ok: true });
        emitRoomState(room);
        if (god) {
          io.to(room.code).emit("room:toast", {
            message: `${god.name} is God (Moderator).`,
            tone: "gold",
          });
        }
      } catch (err) {
        cb?.({ ok: false, error: err instanceof Error ? err.message : "Could not start game." });
      }
    });

    socket.on("role:ready", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "ROLE_REVEAL") return cb?.({ ok: false, error: "Not in role reveal phase." });

      // One-time lock: once a player closes their card, it stays locked forever this match.
      if (!player.isReady) {
        player.isReady = true;
        room.updatedAt = Date.now();
      }
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("night:traitorVote", ({ targetId }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "NIGHT_TRAITORS") return cb?.({ ok: false, error: "Traitors are not awake." });
      if (player.role !== "TRAITOR" || !player.isAlive) {
        return cb?.({ ok: false, error: "Only living Traitors may vote now." });
      }
      const target = room.players.get(targetId);
      if (!target || !target.isAlive || target.role === "GOD" || target.role === "TRAITOR") {
        return cb?.({ ok: false, error: "Choose a living Innocent player." });
      }

      room.night.traitorVotes[player.id] = targetId;
      room.night.traitorChosenTargetId = null; // Clear lock until God confirms
      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("night:shieldProtect", ({ targetId }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "NIGHT_SHIELD") return cb?.({ ok: false, error: "The Shield is not awake." });
      if (player.role !== "SHIELD" || !player.isAlive) {
        return cb?.({ ok: false, error: "Only the living Shield holder may act now." });
      }
      const target = room.players.get(targetId);
      // Shield CAN protect themselves!
      if (!target || !target.isAlive || target.role === "GOD") {
        return cb?.({ ok: false, error: "Choose a living guest (or yourself) to protect." });
      }

      room.night.shieldTargetId = targetId;
      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("night:daggerStrike", ({ targetId, pass }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "NIGHT_DAGGER") return cb?.({ ok: false, error: "The Dagger is not awake." });
      if (player.role !== "DAGGER" || !player.isAlive) {
        return cb?.({ ok: false, error: "Only the living Dagger holder may act now." });
      }

      if (pass) {
        room.night.daggerPassed = true;
        room.night.daggerTargetId = null;
        room.night.daggerSubmitted = true;
        room.updatedAt = Date.now();
        cb?.({ ok: true });
        emitRoomState(room);
        return;
      }

      if (!targetId) {
        return cb?.({ ok: false, error: "Select a suspect to strike or choose to sheathe the blade." });
      }
      const target = room.players.get(targetId);
      if (!target || !target.isAlive || target.role === "GOD" || target.id === player.id) {
        return cb?.({ ok: false, error: "Choose another living guest to strike." });
      }

      room.night.daggerPassed = false;
      room.night.daggerTargetId = targetId;
      room.night.daggerSubmitted = true;
      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:advancePhase", (payload, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") return cb?.({ ok: false, error: "Only The Moderator may advance the game." });

      const next: GamePhase | undefined = payload?.targetPhase;
      switch (room.phase) {
        case "ROLE_REVEAL": {
          room.night = createEmptyNightState();
          room.morningNews = null;
          room.banishmentReport = null;
          room.phase = "NIGHT_EYES_CLOSED";
          break;
        }
        case "NIGHT_EYES_CLOSED": {
          room.phase = "NIGHT_TRAITORS";
          break;
        }
        case "NIGHT_TRAITORS": {
          const tally = tallyVotes(room, room.night.traitorVotes);
          const aliveTraitors = getAlivePlayersByRole(room, "TRAITOR");
          if (payload?.tieBreakTargetId) {
            const tb = room.players.get(payload.tieBreakTargetId);
            if (!tb || !tb.isAlive || tb.role === "GOD" || tb.role === "TRAITOR") {
              return cb?.({ ok: false, error: "Invalid tie-break target." });
            }
            room.night.traitorChosenTargetId = payload.tieBreakTargetId;
          } else if (tally.topTargetIds.length === 1) {
            room.night.traitorChosenTargetId = tally.topTargetIds[0];
          } else if (tally.topTargetIds.length > 1) {
            return cb?.({
              ok: false,
              error: "Traitor votes are tied. Choose which tied guest falls before advancing.",
            });
          } else if (aliveTraitors.length > 0 && next !== "NIGHT_SHIELD") {
            return cb?.({ ok: false, error: "No Traitor vote recorded yet." });
          }
          // Always proceed to Shield wake-up (even if Shield is dead — mandatory bluff!)
          room.phase = "NIGHT_SHIELD";
          break;
        }
        case "NIGHT_SHIELD": {
          // Always proceed to Dagger wake-up (even if Dagger is dead — mandatory bluff!)
          room.phase = "NIGHT_DAGGER";
          break;
        }
        case "MORNING_NEWS": {
          if (room.winner) {
            room.phase = "GAME_OVER";
          } else {
            room.dayVotes = {};
            room.dayTimer = {
              endsAt: Date.now() + room.settings.discussionSeconds * 1000,
              pausedRemainingMs: null,
              isRunning: true,
            };
            room.phase = "DAY_DISCUSSION";
          }
          break;
        }
        case "DAY_DISCUSSION": {
          room.dayVotes = {};
          room.dayTimer = { endsAt: null, pausedRemainingMs: null, isRunning: false };
          room.phase = "DAY_VOTING";
          break;
        }
        case "BANISHMENT_REVEAL": {
          if (room.winner) {
            room.phase = "GAME_OVER";
          } else {
            room.round += 1;
            room.night = createEmptyNightState();
            room.dayVotes = {};
            room.morningNews = null;
            room.banishmentReport = null;
            room.phase = "NIGHT_EYES_CLOSED";
          }
          break;
        }
        default:
          return cb?.({ ok: false, error: "Use the dedicated action for this stage." });
      }

      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:resolveNight", (payload, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") return cb?.({ ok: false, error: "Only The Moderator may resolve the night." });
      if (room.phase !== "NIGHT_DAGGER") {
        return cb?.({ ok: false, error: "Complete the night stages before publishing the chronicle." });
      }

      resolveNightPhase(room, payload?.tieBreakTargetId);
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("morning:openLetter", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "MORNING_LETTERS" || !room.pendingNight) {
        return cb?.({ ok: false, error: "No sealed letters waiting." });
      }
      if (!room.pendingNight.eligiblePlayerIds.includes(player.id)) {
        return cb?.({ ok: false, error: "You did not receive a letter this morning." });
      }
      if (!room.pendingNight.openedLetterIds.includes(player.id)) {
        room.pendingNight.openedLetterIds.push(player.id);
        room.updatedAt = Date.now();
      }
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:declareVerdict", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") {
        return cb?.({ ok: false, error: "Only God may declare the morning verdict." });
      }
      if (room.phase !== "MORNING_LETTERS" || !room.pendingNight) {
        return cb?.({ ok: false, error: "No night verdict ready." });
      }
      declareMorningVerdict(room);
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:confirmBanishment", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") {
        return cb?.({ ok: false, error: "Only God may confirm the reveal." });
      }
      if (room.phase !== "BANISHMENT_REVEAL") {
        return cb?.({ ok: false, error: "Not awaiting banishment confirmation." });
      }
      confirmBanishmentAndContinue(room);
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:timerControl", ({ action, seconds }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") return cb?.({ ok: false, error: "Only The Moderator may control the timer." });
      if (room.phase !== "DAY_DISCUSSION") return cb?.({ ok: false, error: "Timer only runs during discussion." });

      const now = Date.now();
      switch (action) {
        case "start": {
          const secs = Math.max(15, Math.min(900, seconds ?? room.settings.discussionSeconds));
          room.dayTimer = { endsAt: now + secs * 1000, pausedRemainingMs: null, isRunning: true };
          break;
        }
        case "pause": {
          if (room.dayTimer.isRunning && room.dayTimer.endsAt) {
            const rem = Math.max(0, room.dayTimer.endsAt - now);
            room.dayTimer = { endsAt: null, pausedRemainingMs: rem, isRunning: false };
          }
          break;
        }
        case "resume": {
          if (!room.dayTimer.isRunning && room.dayTimer.pausedRemainingMs !== null) {
            room.dayTimer = {
              endsAt: now + room.dayTimer.pausedRemainingMs,
              pausedRemainingMs: null,
              isRunning: true,
            };
          }
          break;
        }
        case "add30": {
          if (room.dayTimer.isRunning && room.dayTimer.endsAt) {
            room.dayTimer.endsAt = Math.max(now, room.dayTimer.endsAt) + 30000;
          } else {
            room.dayTimer.pausedRemainingMs = (room.dayTimer.pausedRemainingMs ?? 0) + 30000;
          }
          break;
        }
        case "set": {
          const secs = Math.max(15, Math.min(900, seconds ?? room.settings.discussionSeconds));
          room.settings.discussionSeconds = secs;
          room.dayTimer = { endsAt: now + secs * 1000, pausedRemainingMs: null, isRunning: true };
          break;
        }
      }

      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("day:vote", ({ targetId, skip }, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (room.phase !== "DAY_VOTING") return cb?.({ ok: false, error: "Banishment voting is not open." });
      if (player.role === "GOD" || !player.isAlive) {
        return cb?.({ ok: false, error: "Only living guests at the Round Table may vote." });
      }

      if (skip) {
        return cb?.({ ok: false, error: "You must vote for a player." });
      }

      if (!targetId) return cb?.({ ok: false, error: "Choose a player to vote out." });
      const target = room.players.get(targetId);
      if (!target || !target.isAlive || target.role === "GOD" || target.id === player.id) {
        return cb?.({ ok: false, error: "Choose another living guest at the Round Table." });
      }

      room.dayVotes[player.id] = targetId;
      room.updatedAt = Date.now();
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("god:closeVoting", (payload, cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.role !== "GOD") return cb?.({ ok: false, error: "Only The Moderator may close the vote." });
      if (room.phase !== "DAY_VOTING") return cb?.({ ok: false, error: "Voting is not open." });

      const tally = tallyVotes(room, room.dayVotes);
      if (
        payload?.tieBreakTargetId === undefined &&
        tally.topTargetIds.length > 1
      ) {
        const alive = getAliveNonGodPlayers(room);
        if (alive.length > 0) {
          return cb?.({
            ok: false,
            error: "Banishment vote is tied. Choose a tied guest to banish or declare no banishment.",
          });
        }
      }

      resolveDayBanishment(room, payload?.tieBreakTargetId);
      cb?.({ ok: true });
      emitRoomState(room);
    });

    socket.on("game:playAgain", (cb) => {
      const ctx = requireContext(socket);
      if (!ctx) return cb?.({ ok: false, error: "Not in a room." });
      const { room, player } = ctx;
      if (player.id !== room.hostId && player.role !== "GOD") {
        return cb?.({ ok: false, error: "Only The Moderator or Host can return to the Great Hall." });
      }

      resetRoomToLobby(room);
      cb?.({ ok: true });
      emitRoomState(room);
      io.to(room.code).emit("room:toast", {
        message: "New game ready. All roles will be shuffled on Start.",
        tone: "gold",
      });
    });

    socket.on("disconnect", () => {
      const result = roomManager.handleDisconnect(socket.id);
      if (result) {
        emitRoomState(result.room);
      }
    });
  });

  server.listen(port, hostname, () => {
    const lanUrl = getLocalNetworkUrl(port);
    console.log(`\n  ✦ The Traitors Manor Server Ready`);
    console.log(`  › Local:   http://localhost:${port}`);
    if (lanUrl) {
      console.log(`  › Network: ${lanUrl}  (share with phones on Wi-Fi)`);
    }
    console.log("");
  });
});
