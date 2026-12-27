import crypto from "crypto";
import type {
  BanishmentReport,
  DayTimerState,
  EliminationReason,
  GamePhase,
  MorningNewsReport,
  Role,
  RoomSettings,
  VoteTallyEntry,
  WinnerTeam,
} from "../shared/types";
import { computeMinPlayersForTraitors } from "../shared/constants";

export interface InternalPlayer {
  id: string;
  name: string;
  sessionToken: string;
  socketId: string | null;
  isConnected: boolean;
  isAlive: boolean;
  isReady: boolean;
  role: Role | null;
  eliminatedRound?: number;
  eliminatedReason?: EliminationReason;
}

export interface InternalNightState {
  traitorVotes: Record<string, string>; // traitorId -> targetId
  traitorChosenTargetId: string | null;
  shieldTargetId: string | null;
  daggerTargetId: string | null;
  daggerPassed: boolean;
  daggerSubmitted: boolean;
}

export interface InternalPendingNight {
  eligiblePlayerIds: string[];
  killedPlayerId: string | null;
  killedBy: "DAGGER" | "TRAITORS" | null;
  openedLetterIds: string[];
  report: MorningNewsReport;
}

export interface InternalRoom {
  code: string;
  hostId: string;
  phase: GamePhase;
  round: number;
  settings: RoomSettings;
  players: Map<string, InternalPlayer>;
  playerOrder: string[];
  night: InternalNightState;
  pendingNight: InternalPendingNight | null;
  pendingBanishmentTargetId: string | null;
  dayTimer: DayTimerState;
  dayVotes: Record<string, string | "SKIP">; // voterId -> targetId | "SKIP"
  morningNews: MorningNewsReport | null;
  banishmentReport: BanishmentReport | null;
  newsArchive: MorningNewsReport[];
  winner: WinnerTeam | null;
  winReason: string | null;
  createdAt: number;
  updatedAt: number;
}

export function createEmptyNightState(): InternalNightState {
  return {
    traitorVotes: {},
    traitorChosenTargetId: null,
    shieldTargetId: null,
    daggerTargetId: null,
    daggerPassed: false,
    daggerSubmitted: false,
  };
}

export function secureShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getGodPlayer(room: InternalRoom): InternalPlayer | undefined {
  for (const p of room.players.values()) {
    if (p.role === "GOD") return p;
  }
  return undefined;
}

export function getAliveNonGodPlayers(room: InternalRoom): InternalPlayer[] {
  return room.playerOrder
    .map((id) => room.players.get(id))
    .filter((p): p is InternalPlayer => Boolean(p && p.isAlive && p.role !== "GOD"));
}

export function getAlivePlayersByRole(room: InternalRoom, role: Role): InternalPlayer[] {
  return room.playerOrder
    .map((id) => room.players.get(id))
    .filter((p): p is InternalPlayer => Boolean(p && p.isAlive && p.role === role));
}

export function getRoleHolder(room: InternalRoom, role: Role): InternalPlayer | undefined {
  for (const p of room.players.values()) {
    if (p.role === role) return p;
  }
  return undefined;
}

export function validateStartGame(room: InternalRoom): string | null {
  const total = room.players.size;
  const m = room.settings.traitorCount;
  if (!Number.isInteger(m) || m < 1) {
    return "Choose at least 1 Traitor.";
  }
  const minRequired = computeMinPlayersForTraitors(m);
  if (total < minRequired) {
    return `Need at least ${minRequired} players for ${m} Traitor${m > 1 ? "s" : ""} (includes 1 God, 1 Shield, and 1 Dagger).`;
  }
  return null;
}

export function assignRolesAndStart(room: InternalRoom): void {
  const error = validateStartGame(room);
  if (error) throw new Error(error);

  // ALL players in the room (including the Host) are shuffled and assigned roles including GOD.
  const shuffledIds = secureShuffle([...room.playerOrder]);
  const m = room.settings.traitorCount;

  const assignments = new Map<string, Role>();
  assignments.set(shuffledIds[0], "GOD");
  for (let i = 1; i <= m; i++) {
    assignments.set(shuffledIds[i], "TRAITOR");
  }
  assignments.set(shuffledIds[m + 1], "SHIELD");
  assignments.set(shuffledIds[m + 2], "DAGGER");
  for (let i = m + 3; i < shuffledIds.length; i++) {
    assignments.set(shuffledIds[i], "INNOCENT");
  }

  for (const p of room.players.values()) {
    p.role = assignments.get(p.id) ?? "INNOCENT";
    p.isAlive = true;
    p.isReady = false;
    p.eliminatedRound = undefined;
    p.eliminatedReason = undefined;
  }

  room.phase = "ROLE_REVEAL";
  room.round = 1;
  room.night = createEmptyNightState();
  room.pendingNight = null;
  room.pendingBanishmentTargetId = null;
  room.dayVotes = {};
  room.dayTimer = { endsAt: null, pausedRemainingMs: null, isRunning: false };
  room.morningNews = null;
  room.banishmentReport = null;
  room.newsArchive = [];
  room.winner = null;
  room.winReason = null;
  room.updatedAt = Date.now();
}

export function tallyVotes(
  room: InternalRoom,
  votes: Record<string, string | "SKIP">,
  includeVoterNames = false
): { entries: VoteTallyEntry[]; skipCount: number; topTargetIds: string[]; topCount: number } {
  const counts = new Map<string, { count: number; voters: string[] }>();
  let skipCount = 0;

  for (const [voterId, targetId] of Object.entries(votes)) {
    if (targetId === "SKIP") {
      skipCount += 1;
      continue;
    }
    const target = room.players.get(targetId);
    if (!target || !target.isAlive || target.role === "GOD") continue;
    const voter = room.players.get(voterId);
    const entry = counts.get(targetId) ?? { count: 0, voters: [] };
    entry.count += 1;
    if (voter) entry.voters.push(voter.name);
    counts.set(targetId, entry);
  }

  const entries: VoteTallyEntry[] = [];
  let topCount = 0;
  for (const [targetId, info] of counts.entries()) {
    const target = room.players.get(targetId);
    if (!target) continue;
    if (info.count > topCount) topCount = info.count;
    entries.push({
      targetId,
      targetName: target.name,
      count: info.count,
      ...(includeVoterNames ? { voters: info.voters } : {}),
    });
  }

  entries.sort((a, b) => b.count - a.count || a.targetName.localeCompare(b.targetName));
  const topTargetIds =
    topCount > 0 ? entries.filter((e) => e.count === topCount).map((e) => e.targetId) : [];

  return { entries, skipCount, topTargetIds, topCount };
}

export function evaluateWinner(
  room: InternalRoom
): { winner: WinnerTeam; reason: string } | null {
  const aliveNonGod = getAliveNonGodPlayers(room);
  const aliveTraitors = aliveNonGod.filter((p) => p.role === "TRAITOR").length;
  const aliveInnocents = aliveNonGod.length - aliveTraitors;

  if (aliveTraitors === 0) {
    return {
      winner: "INNOCENTS",
      reason: "All Traitors are out. The palace is safe.",
    };
  }
  if (aliveTraitors >= aliveInnocents) {
    return {
      winner: "TRAITORS",
      reason: `Traitors now equal or outnumber Innocents (${aliveTraitors} vs ${aliveInnocents}).`,
    };
  }
  return null;
}

function toRoman(num: number): string {
  const map: Array<[number, string]> = [
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = num;
  let out = "";
  for (const [val, sym] of map) {
    while (n >= val) {
      out += sym;
      n -= val;
    }
  }
  return out || String(num);
}

/**
 * Resolves the Night Phase using the EXACT Dagger/Shield/Traitor rules
 * and enters Step A: MORNING_LETTERS (private sealed wax-seal letters).
 * Roles are NEVER revealed on night deaths. Players are only marked dead
 * publicly when God clicks "Declare Morning Verdict" (declareMorningVerdict).
 */
export function resolveNightPhase(
  room: InternalRoom,
  tieBreakTargetId?: string
): MorningNewsReport {
  let traitorTargetId = room.night.traitorChosenTargetId;
  if (!traitorTargetId) {
    const tally = tallyVotes(room, room.night.traitorVotes);
    if (tieBreakTargetId) {
      const tb = room.players.get(tieBreakTargetId);
      if (tb && tb.isAlive && tb.role !== "GOD" && tb.role !== "TRAITOR") {
        traitorTargetId = tieBreakTargetId;
      }
    } else if (tally.topTargetIds.length === 1) {
      traitorTargetId = tally.topTargetIds[0];
    }
  }

  const editionNumber = `NIGHT ${room.round} · MORNING NEWS`;
  const eligiblePlayerIds = getAliveNonGodPlayers(room).map((p) => p.id);
  const daggerHolder = getRoleHolder(room, "DAGGER");
  const shieldHolder = getRoleHolder(room, "SHIELD");

  const daggerAlive = Boolean(daggerHolder && daggerHolder.isAlive);
  const shieldAlive = Boolean(shieldHolder && shieldHolder.isAlive);

  let killedPlayerId: string | null = null;
  let killedBy: "DAGGER" | "TRAITORS" | null = null;
  let report: MorningNewsReport;

  // RULE 1: Dagger Check (only kills if target is an actual alive Traitor)
  if (daggerAlive && !room.night.daggerPassed && room.night.daggerTargetId) {
    const daggerTarget = room.players.get(room.night.daggerTargetId);
    if (daggerTarget && daggerTarget.isAlive && daggerTarget.role === "TRAITOR") {
      killedPlayerId = daggerTarget.id;
      killedBy = "DAGGER";
      report = {
        round: room.round,
        outcome: "DAGGER_KILL",
        editionNumber,
        headline: `${daggerTarget.name.toUpperCase()} IS OUT`,
        subheadline: "Eliminated during the night.",
        body: `${daggerTarget.name} did not survive the night.`,
        killedPlayer: {
          id: daggerTarget.id,
          name: daggerTarget.name,
        },
        issuedAt: Date.now(),
      };
    }
  }

  // RULE 2: Traitor Kill Check (only if Dagger did NOT kill a Traitor)
  if (!killedPlayerId) {
    const traitorTarget = traitorTargetId ? room.players.get(traitorTargetId) : undefined;
    if (traitorTarget && traitorTarget.isAlive && traitorTarget.role !== "GOD") {
      if (shieldAlive && room.night.shieldTargetId === traitorTarget.id) {
        report = {
          round: room.round,
          outcome: "SAVED_BY_SHIELD",
          editionNumber,
          headline: "NO ONE WAS ELIMINATED",
          subheadline: "Saved by the Shield.",
          body: "No one was eliminated; the Shield protected tonight's target.",
          issuedAt: Date.now(),
        };
      } else {
        killedPlayerId = traitorTarget.id;
        killedBy = "TRAITORS";
        report = {
          round: room.round,
          outcome: "TRAITOR_KILL",
          editionNumber,
          headline: `${traitorTarget.name.toUpperCase()} IS OUT`,
          subheadline: "Eliminated during the night.",
          body: `${traitorTarget.name} did not survive the night.`,
          killedPlayer: {
            id: traitorTarget.id,
            name: traitorTarget.name,
          },
          issuedAt: Date.now(),
        };
      }
    } else {
      report = {
        round: room.round,
        outcome: "NO_KILL",
        editionNumber,
        headline: "NO ONE WAS ELIMINATED",
        subheadline: "A quiet night in the palace.",
        body: "Everyone woke up safe this morning.",
        issuedAt: Date.now(),
      };
    }
  }

  room.pendingNight = {
    eligiblePlayerIds,
    killedPlayerId,
    killedBy,
    openedLetterIds: [],
    report: report!,
  };
  room.morningNews = null;
  room.phase = "MORNING_LETTERS";
  room.updatedAt = Date.now();
  return report!;
}

/**
 * Step B: God declares the official morning verdict.
 * Marks the night victim dead (no role revealed), archives the bulletin,
 * checks win conditions, and moves everyone to MORNING_NEWS.
 */
export function declareMorningVerdict(room: InternalRoom): MorningNewsReport {
  const pending = room.pendingNight;
  if (!pending) {
    throw new Error("No pending night verdict to declare.");
  }

  if (pending.killedPlayerId && pending.killedBy) {
    const victim = room.players.get(pending.killedPlayerId);
    if (victim && victim.isAlive) {
      victim.isAlive = false;
      victim.eliminatedRound = room.round;
      victim.eliminatedReason = pending.killedBy;
    }
  }

  room.morningNews = pending.report;
  room.newsArchive.push(pending.report);
  room.pendingNight = null;
  room.phase = "MORNING_NEWS";

  const win = evaluateWinner(room);
  if (win) {
    room.winner = win.winner;
    room.winReason = win.reason;
  }

  room.updatedAt = Date.now();
  return pending.report;
}

export function resolveDayBanishment(
  room: InternalRoom,
  tieBreakTargetId?: string | null
): BanishmentReport {
  const tally = tallyVotes(room, room.dayVotes, true);
  let targetId: string | null = null;

  if (tieBreakTargetId !== undefined) {
    if (tieBreakTargetId === null) {
      targetId = null;
    } else {
      const tb = room.players.get(tieBreakTargetId);
      if (tb && tb.isAlive && tb.role !== "GOD") {
        targetId = tieBreakTargetId;
      }
    }
  } else if (tally.topTargetIds.length === 1) {
    targetId = tally.topTargetIds[0];
  } else {
    targetId = null;
  }

  const voteDetails = room.playerOrder
    .map((id) => room.players.get(id))
    .filter((p): p is InternalPlayer => Boolean(p && room.dayVotes[p.id]))
    .map((voter) => {
      const targetId = room.dayVotes[voter.id];
      const targetName =
        targetId === "SKIP" ? null : room.players.get(targetId)?.name ?? null;
      return { voterName: voter.name, targetName };
    });

  if (!targetId) {
    const report: BanishmentReport = {
      round: room.round,
      outcome: "NO_BANISHMENT",
      voteTally: tally.entries,
      voteDetails,
      skipCount: tally.skipCount,
      prompt: "No one was voted out. Tap continue to start the next night.",
      confirmed: false,
    };
    room.pendingBanishmentTargetId = null;
    room.banishmentReport = report;
    room.phase = "BANISHMENT_REVEAL";
    room.updatedAt = Date.now();
    return report;
  }

  const banished = room.players.get(targetId)!;
  room.pendingBanishmentTargetId = banished.id;

  const report: BanishmentReport = {
    round: room.round,
    outcome: "BANISHED",
    banishedPlayer: {
      id: banished.id,
      name: banished.name,
    },
    voteTally: tally.entries,
    voteDetails,
    skipCount: tally.skipCount,
    prompt: `${banished.name}, step forward and tell everyone your real role.`,
    confirmed: false,
  };

  room.banishmentReport = report;
  room.phase = "BANISHMENT_REVEAL";
  room.updatedAt = Date.now();
  return report;
}

/**
 * Triggered when God clicks "Confirm Reveal & Continue".
 * Marks the banished player eliminated, evaluates win conditions,
 * and either transitions to GAME_OVER or starts the next Night Phase.
 */
export function confirmBanishmentAndContinue(room: InternalRoom): void {
  if (room.pendingBanishmentTargetId) {
    const banished = room.players.get(room.pendingBanishmentTargetId);
    if (banished && banished.isAlive) {
      banished.isAlive = false;
      banished.eliminatedRound = room.round;
      banished.eliminatedReason = "BANISHED";
    }
    room.pendingBanishmentTargetId = null;
  }

  if (room.banishmentReport) {
    room.banishmentReport.confirmed = true;
  }

  const win = evaluateWinner(room);
  if (win) {
    room.winner = win.winner;
    room.winReason = win.reason;
    room.phase = "GAME_OVER";
  } else {
    room.round += 1;
    room.night = createEmptyNightState();
    room.pendingNight = null;
    room.dayVotes = {};
    room.morningNews = null;
    room.banishmentReport = null;
    room.phase = "NIGHT_EYES_CLOSED";
  }

  room.updatedAt = Date.now();
}

export function resetRoomToLobby(room: InternalRoom): void {
  room.phase = "LOBBY";
  room.round = 1;
  room.night = createEmptyNightState();
  room.pendingNight = null;
  room.pendingBanishmentTargetId = null;
  room.dayVotes = {};
  room.dayTimer = { endsAt: null, pausedRemainingMs: null, isRunning: false };
  room.morningNews = null;
  room.banishmentReport = null;
  room.newsArchive = [];
  room.winner = null;
  room.winReason = null;

  for (const p of room.players.values()) {
    p.role = null;
    p.isAlive = true;
    p.isReady = false;
    p.eliminatedRound = undefined;
    p.eliminatedReason = undefined;
  }
  room.updatedAt = Date.now();
}
