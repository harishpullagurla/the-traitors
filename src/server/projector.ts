import type {
  ClientRoomState,
  GodMorningLettersSnapshot,
  GodNightSnapshot,
  PlayerPublic,
  PrivateMorningLetter,
  Role,
} from "../shared/types";
import {
  getAliveNonGodPlayers,
  getAlivePlayersByRole,
  getRoleHolder,
  tallyVotes,
  type InternalRoom,
} from "./gameEngine";

export function projectRoomForPlayer(room: InternalRoom, viewerId: string): ClientRoomState {
  const viewer = room.players.get(viewerId);
  if (!viewer) {
    throw new Error("Viewer not found in room.");
  }

  const isGod = viewer.role === "GOD";
  const isGameOver = room.phase === "GAME_OVER";
  const rolesAssigned = room.phase !== "LOBBY";

  const players: PlayerPublic[] = room.playerOrder
    .map((id) => room.players.get(id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => {
      // NEVER reveal eliminated players' secret roles before GAME_OVER.
      // Only God sees all roles privately, and everyone knows who God is after start.
      const shouldRevealRole =
        isGameOver || isGod || (rolesAssigned && p.role === "GOD");

      return {
        id: p.id,
        name: p.name,
        isHost: p.id === room.hostId,
        isGod: rolesAssigned && p.role === "GOD",
        isAlive: p.isAlive,
        isConnected: p.isConnected,
        isReady: p.isReady,
        ...(shouldRevealRole && p.role ? { revealedRole: p.role } : {}),
        ...(p.eliminatedRound !== undefined ? { eliminatedRound: p.eliminatedRound } : {}),
        ...(p.eliminatedReason ? { eliminatedReason: p.eliminatedReason } : {}),
      };
    });

  const aliveNonGod = getAliveNonGodPlayers(room);
  const readyCount = [...room.players.values()].filter((p) => p.isReady).length;
  const eliminatedCount = [...room.players.values()].filter(
    (p) => p.role !== "GOD" && !p.isAlive
  ).length;

  // Traitor-only view: sees fellow Traitors' NAMES and their live night votes!
  let fellowTraitors: ClientRoomState["fellowTraitors"];
  let traitorVoteStatus: ClientRoomState["traitorVoteStatus"];
  if (viewer.role === "TRAITOR") {
    fellowTraitors = room.playerOrder
      .map((id) => room.players.get(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p && p.role === "TRAITOR" && p.id !== viewer.id))
      .map((p) => ({
        id: p.id,
        name: p.name,
        isAlive: p.isAlive,
      }));

    if (room.phase === "NIGHT_TRAITORS") {
      const aliveTraitors = getAlivePlayersByRole(room, "TRAITOR");
      const submittedCount = aliveTraitors.filter((t) => Boolean(room.night.traitorVotes[t.id])).length;
      const tally = tallyVotes(room, room.night.traitorVotes);
      const liveVotes = aliveTraitors.map((t) => {
        const targetId = room.night.traitorVotes[t.id] ?? null;
        return {
          traitorId: t.id,
          traitorName: t.name,
          targetId,
          targetName: targetId ? room.players.get(targetId)?.name ?? null : null,
        };
      });
      traitorVoteStatus = {
        submittedCount,
        totalAliveTraitors: aliveTraitors.length,
        myVoteTargetId: room.night.traitorVotes[viewer.id] ?? null,
        isTied: submittedCount === aliveTraitors.length && tally.topTargetIds.length > 1,
        liveVotes,
      };
    }
  }

  // Shield-only view (only when alive and during NIGHT_SHIELD)
  let shieldStatus: ClientRoomState["shieldStatus"];
  if (viewer.role === "SHIELD" && viewer.isAlive && room.phase === "NIGHT_SHIELD") {
    shieldStatus = {
      myTargetId: room.night.shieldTargetId,
      submitted: Boolean(room.night.shieldTargetId),
    };
  }

  // Dagger-only view (only when alive and during NIGHT_DAGGER)
  let daggerStatus: ClientRoomState["daggerStatus"];
  if (viewer.role === "DAGGER" && viewer.isAlive && room.phase === "NIGHT_DAGGER") {
    daggerStatus = {
      myTargetId: room.night.daggerTargetId,
      passed: room.night.daggerPassed,
      submitted: room.night.daggerSubmitted,
    };
  }

  // God-only night dashboard snapshot
  let godNight: GodNightSnapshot | undefined;
  if (isGod) {
    const aliveTraitors = getAlivePlayersByRole(room, "TRAITOR");
    const traitorTally = tallyVotes(room, room.night.traitorVotes, true);
    const shieldHolder = getRoleHolder(room, "SHIELD");
    const daggerHolder = getRoleHolder(room, "DAGGER");
    const allRoles: Record<string, Role> = {};
    for (const p of room.players.values()) {
      if (p.role) allRoles[p.id] = p.role;
    }

    godNight = {
      traitorVotes: { ...room.night.traitorVotes },
      traitorVoteSummary: traitorTally.entries,
      traitorTiedTargets: traitorTally.topTargetIds.length > 1 ? traitorTally.topTargetIds : [],
      traitorChosenTargetId: room.night.traitorChosenTargetId,
      aliveTraitorCount: aliveTraitors.length,
      traitorVotesCount: aliveTraitors.filter((t) => Boolean(room.night.traitorVotes[t.id])).length,
      shieldHolderAlive: Boolean(shieldHolder && shieldHolder.isAlive),
      shieldHolderName: shieldHolder?.name ?? null,
      shieldTargetId: room.night.shieldTargetId,
      daggerHolderAlive: Boolean(daggerHolder && daggerHolder.isAlive),
      daggerHolderName: daggerHolder?.name ?? null,
      daggerTargetId: room.night.daggerTargetId,
      daggerPassed: room.night.daggerPassed,
      daggerSubmitted: room.night.daggerSubmitted,
      allRoles,
    };
  }

  // Step A Morning Letters: private envelope per eligible player + God tracker
  let privateLetter: PrivateMorningLetter | undefined;
  let godMorningLetters: GodMorningLettersSnapshot | undefined;
  if (room.phase === "MORNING_LETTERS" && room.pendingNight) {
    const pn = room.pendingNight;
    if (!isGod) {
      const eligible = pn.eligiblePlayerIds.includes(viewer.id);
      const isEliminated = pn.killedPlayerId === viewer.id;
      const opened = pn.openedLetterIds.includes(viewer.id);
      privateLetter = {
        eligible,
        isEliminated,
        opened,
        recipientName: viewer.name,
        message: isEliminated
          ? `Dear ${viewer.name}, by order of the Traitors you have been murdered.`
          : `Dear ${viewer.name}, you are safe from the Traitors. Enjoy another day in the palace.`,
      };
    } else {
      const victim = pn.killedPlayerId ? room.players.get(pn.killedPlayerId) : undefined;
      const summary =
        pn.report.outcome === "DAGGER_KILL" && victim
          ? `${victim.name} was eliminated by The Dagger.`
          : pn.report.outcome === "TRAITOR_KILL" && victim
            ? `${victim.name} was eliminated by The Traitors.`
            : pn.report.outcome === "SAVED_BY_SHIELD"
              ? "No one was eliminated; the Shield protected tonight's target."
              : "No one was eliminated tonight.";

      godMorningLetters = {
        outcome: pn.report.outcome,
        summary,
        ...(victim ? { killedPlayerName: victim.name } : {}),
        ...(pn.killedBy ? { killedBy: pn.killedBy } : {}),
        openedPlayerIds: [...pn.openedLetterIds],
        eligiblePlayers: pn.eligiblePlayerIds.map((id) => {
          const pl = room.players.get(id);
          return {
            id,
            name: pl?.name ?? "Unknown",
            opened: pn.openedLetterIds.includes(id),
          };
        }),
      };
    }
  }

  // Day voting view: STRICTLY NO live votes or vote counts during DAY_VOTING!
  // Everyone only sees who voted whom AFTER God closes voting (BANISHMENT_REVEAL).
  const dayTally = tallyVotes(room, room.dayVotes, true);
  const myDayVote = room.dayVotes[viewer.id];
  const submittedDayVotes = aliveNonGod.filter((p) => Boolean(room.dayVotes[p.id])).length;
  const showTallyAfterClose = room.phase === "BANISHMENT_REVEAL";

  return {
    code: room.code,
    phase: room.phase,
    round: room.round,
    settings: { ...room.settings },
    hostId: room.hostId,
    me: {
      id: viewer.id,
      name: viewer.name,
      isHost: viewer.id === room.hostId,
      isAlive: viewer.isAlive,
      isReady: viewer.isReady,
      role: viewer.role,
    },
    players,
    counts: {
      total: room.players.size,
      aliveNonGod: aliveNonGod.length,
      readyCount,
      totalNeedsReady: room.players.size,
      eliminatedCount,
    },
    ...(fellowTraitors ? { fellowTraitors } : {}),
    ...(traitorVoteStatus ? { traitorVoteStatus } : {}),
    ...(shieldStatus ? { shieldStatus } : {}),
    ...(daggerStatus ? { daggerStatus } : {}),
    ...(godNight ? { godNight } : {}),
    ...(privateLetter ? { privateLetter } : {}),
    ...(godMorningLetters ? { godMorningLetters } : {}),
    morningNews: room.morningNews,
    dayTimer: { ...room.dayTimer },
    dayVoting: {
      myVoteTargetId: myDayVote && myDayVote !== "SKIP" ? myDayVote : null,
      myVoteSkipped: myDayVote === "SKIP",
      submittedCount: submittedDayVotes,
      totalEligible: aliveNonGod.length,
      ...(showTallyAfterClose ? { liveTally: dayTally.entries, skipCount: dayTally.skipCount } : {}),
      tiedTargetIds: isGod && dayTally.topTargetIds.length > 1 ? dayTally.topTargetIds : [],
    },
    banishmentReport: room.banishmentReport,
    winner: room.winner,
    winReason: room.winReason,
    newsArchive: [...room.newsArchive].reverse(),
  };
}
