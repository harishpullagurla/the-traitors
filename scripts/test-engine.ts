import assert from "node:assert/strict";
import {
  assignRolesAndStart,
  confirmBanishmentAndContinue,
  createEmptyNightState,
  declareMorningVerdict,
  evaluateWinner,
  resolveDayBanishment,
  resolveNightPhase,
  validateStartGame,
  type InternalPlayer,
  type InternalRoom,
} from "../src/server/gameEngine";
import { projectRoomForPlayer } from "../src/server/projector";

function makeRoom(names: string[], traitorCount: number): InternalRoom {
  const players = new Map<string, InternalPlayer>();
  const playerOrder: string[] = [];
  for (let i = 0; i < names.length; i++) {
    const id = `p${i + 1}`;
    playerOrder.push(id);
    players.set(id, {
      id,
      name: names[i],
      sessionToken: `tok-${id}`,
      socketId: `sock-${id}`,
      isConnected: true,
      isAlive: true,
      isReady: false,
      role: null,
    });
  }
  return {
    code: "AB12CD",
    hostId: "p1",
    phase: "LOBBY",
    round: 1,
    settings: { traitorCount, discussionSeconds: 180, revealDayVotesLive: true },
    players,
    playerOrder,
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
}

function byRole(room: InternalRoom, role: InternalPlayer["role"]): InternalPlayer[] {
  return [...room.players.values()].filter((p) => p.role === role);
}

// 1. Validation
assert.equal(validateStartGame(makeRoom(["A", "B", "C", "D"], 1)), null);
assert.ok(validateStartGame(makeRoom(["A", "B", "C"], 1)));
assert.ok(validateStartGame(makeRoom(["A", "B", "C", "D", "E"], 2)));

// 2. Host randomly receives any role including GOD
const seenHostRoles = new Set<string>();
for (let i = 0; i < 60; i++) {
  const r = makeRoom(["Host", "B", "C", "D", "E", "F"], 2);
  assignRolesAndStart(r);
  assert.equal(byRole(r, "GOD").length, 1);
  assert.equal(byRole(r, "TRAITOR").length, 2);
  assert.equal(byRole(r, "SHIELD").length, 1);
  assert.equal(byRole(r, "DAGGER").length, 1);
  assert.equal(byRole(r, "INNOCENT").length, 1);
  seenHostRoles.add(r.players.get("p1")!.role!);
}
assert.ok(seenHostRoles.has("GOD"));

// 3. Rule 1: Dagger hits Traitor -> enters MORNING_LETTERS, NO role revealed, private letters accurate
{
  const r = makeRoom(["A", "B", "C", "D", "E", "F"], 2);
  assignRolesAndStart(r);
  const [t1, t2] = byRole(r, "TRAITOR");
  const [inn] = byRole(r, "INNOCENT");
  r.night.traitorVotes = { [t1.id]: inn.id, [t2.id]: inn.id };
  r.night.daggerTargetId = t1.id;
  r.night.daggerSubmitted = true;

  resolveNightPhase(r);
  assert.equal(r.phase, "MORNING_LETTERS");
  assert.equal(t1.isAlive, true, "Victim stays alive until God declares verdict");

  const victimLetter = projectRoomForPlayer(r, t1.id).privateLetter!;
  assert.equal(victimLetter.isEliminated, true);
  assert.match(victimLetter.message, /by order of the Traitors you have been murdered/i);

  const safeLetter = projectRoomForPlayer(r, inn.id).privateLetter!;
  assert.equal(safeLetter.isEliminated, false);
  assert.match(safeLetter.message, /you are safe from the Traitors\. Enjoy another day in the palace/i);

  // Other player's fate stays completely hidden on player projection during MORNING_LETTERS
  assert.equal(projectRoomForPlayer(r, inn.id).morningNews, null);

  // God declares morning verdict
  const news = declareMorningVerdict(r);
  assert.equal(r.phase, "MORNING_NEWS");
  assert.equal(news.outcome, "DAGGER_KILL");
  assert.equal(t1.isAlive, false);
  assert.equal(inn.isAlive, true);
  assert.equal("role" in (news.killedPlayer ?? {}), false, "Night kill MUST NOT reveal role");

  // Projector must NOT reveal dead player's role to other living players
  const innView = projectRoomForPlayer(r, inn.id);
  const t1Public = innView.players.find((p) => p.id === t1.id)!;
  assert.equal(t1Public.revealedRole, undefined, "Dead player role stays hidden until GAME_OVER");
}

// 4. Rule 1 -> Rule 2 Fallthrough: Dagger hits Innocent -> NOTHING happens, Traitors' kill applies
{
  const r = makeRoom(["A", "B", "C", "D", "E", "F"], 2);
  assignRolesAndStart(r);
  const [t1, t2] = byRole(r, "TRAITOR");
  const [inn] = byRole(r, "INNOCENT");
  const [shield] = byRole(r, "SHIELD");
  const [dagger] = byRole(r, "DAGGER");
  r.night.traitorVotes = { [t1.id]: shield.id, [t2.id]: shield.id };
  r.night.daggerTargetId = inn.id;
  r.night.daggerSubmitted = true;

  resolveNightPhase(r);
  const news = declareMorningVerdict(r);
  assert.equal(news.outcome, "TRAITOR_KILL");
  assert.equal(inn.isAlive, true);
  assert.equal(dagger.isAlive, true);
  assert.equal(shield.isAlive, false);
}

// 5. Rule 2: Shield self-protection -> "No one was eliminated; the Shield protected tonight's target."
{
  const r = makeRoom(["A", "B", "C", "D", "E", "F"], 2);
  assignRolesAndStart(r);
  const [t1, t2] = byRole(r, "TRAITOR");
  const [shield] = byRole(r, "SHIELD");
  const [inn] = byRole(r, "INNOCENT");
  r.night.traitorVotes = { [t1.id]: shield.id, [t2.id]: shield.id };
  r.night.shieldTargetId = shield.id;
  r.night.daggerTargetId = inn.id;
  r.night.daggerSubmitted = true;

  resolveNightPhase(r);
  const news = declareMorningVerdict(r);
  assert.equal(news.outcome, "SAVED_BY_SHIELD");
  assert.equal(shield.isAlive, true);
  assert.match(news.body, /No one was eliminated; the Shield protected tonight's target\./i);
}

// 6. Banishment -> NO role revealed; Confirm Reveal & Continue marks dead and checks win condition
{
  const r = makeRoom(["A", "B", "C", "D", "E", "F"], 1);
  assignRolesAndStart(r);
  const [t1] = byRole(r, "TRAITOR");
  const innocents = [...r.players.values()].filter((p) => p.role !== "GOD" && p.role !== "TRAITOR");
  for (const p of innocents) r.dayVotes[p.id] = t1.id;

  // During DAY_VOTING: NO live votes or vote counts allowed on any screen
  r.phase = "DAY_VOTING";
  const [inn] = byRole(r, "INNOCENT");
  const [god] = byRole(r, "GOD");
  assert.equal(projectRoomForPlayer(r, inn.id).dayVoting.liveTally, undefined);
  assert.equal(projectRoomForPlayer(r, god.id).dayVoting.liveTally, undefined);

  const rep = resolveDayBanishment(r);
  assert.equal(rep.outcome, "BANISHED");
  assert.equal("role" in (rep.banishedPlayer ?? {}), false, "Banishment MUST NOT reveal role");
  assert.match(rep.prompt, /tell everyone your real role/i);
  assert.equal(rep.voteDetails.length, innocents.length, "After voting closes, who voted whom is shown");
  assert.equal(t1.isAlive, true, "Wait for Confirm Reveal & Continue before flipping alive/winner");

  confirmBanishmentAndContinue(r);
  assert.equal(t1.isAlive, false);
  assert.equal(r.winner, "INNOCENTS");
  assert.equal(r.phase, "GAME_OVER");
  assert.equal(evaluateWinner(r)?.winner, "INNOCENTS");
}

console.log("ALL ENGINE TESTS PASSED ✓");
