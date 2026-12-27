import assert from "node:assert/strict";
import { io, type Socket } from "socket.io-client";
import type {
  AckResult,
  ClientRoomState,
  ClientToServerEvents,
  ServerToClientEvents,
  SessionCredentials,
} from "../src/shared/types";

type Client = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectClient(): Promise<Client> {
  return new Promise((resolve, reject) => {
    const s: Client = io("http://localhost:3000", { transports: ["websocket"] });
    s.on("connect", () => resolve(s));
    s.on("connect_error", reject);
  });
}

function attachState(s: Client) {
  let latest: ClientRoomState | null = null;
  s.on("room:state", (st) => {
    latest = st;
  });
  return () => latest;
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function run() {
  const names = ["HostAlice", "Bob", "Clara", "Dorian", "Evelyn", "Finn", "Grace"];
  const clients: Array<{
    name: string;
    socket: Client;
    getState: () => ClientRoomState | null;
    creds?: SessionCredentials;
  }> = [];

  for (const name of names) {
    const socket = await connectClient();
    clients.push({ name, socket, getState: attachState(socket) });
  }

  try {
    const createRes = await new Promise<AckResult<SessionCredentials>>((resolve) =>
      clients[0].socket.emit("room:create", { name: names[0] }, resolve)
    );
    const code = createRes.data!.roomCode;
    clients[0].creds = createRes.data;

    for (let i = 1; i < clients.length; i++) {
      const joinRes = await new Promise<AckResult<SessionCredentials>>((resolve) =>
        clients[i].socket.emit("room:join", { roomCode: code, name: names[i] }, resolve)
      );
      clients[i].creds = joinRes.data;
    }

    await wait(120);
    await new Promise<AckResult>((resolve) =>
      clients[0].socket.emit("lobby:updateSettings", { traitorCount: 2 }, resolve)
    );
    await new Promise<AckResult>((resolve) =>
      clients[0].socket.emit("lobby:startGame", resolve)
    );
    await wait(180);

    const god = clients.find((c) => c.getState()?.me.role === "GOD")!;
    const traitors = clients.filter((c) => c.getState()?.me.role === "TRAITOR");
    const shield = clients.find((c) => c.getState()?.me.role === "SHIELD")!;
    const dagger = clients.find((c) => c.getState()?.me.role === "DAGGER")!;
    const innocent = clients.find((c) => c.getState()?.me.role === "INNOCENT")!;

    // Confirm one-time role card lock (calling role:ready twice stays true)
    await new Promise<AckResult>((r) => shield.socket.emit("role:ready", r));
    await wait(60);
    assert.equal(shield.getState()?.me.isReady, true);
    await new Promise<AckResult>((r) => shield.socket.emit("role:ready", r));
    await wait(60);
    assert.equal(shield.getState()?.me.isReady, true, "Card lock must not unlock");

    // Night 1: Traitors kill innocent, Shield shields self, Dagger misses -> innocent eliminated
    await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    await wait(100);
    await new Promise<AckResult>((r) =>
      traitors[0].socket.emit("night:traitorVote", { targetId: innocent.creds!.playerId }, r)
    );
    await wait(80);
    // Traitors CAN see each other's live votes!
    const t1Live = traitors[1].getState()?.traitorVoteStatus?.liveVotes?.find(
      (v) => v.traitorId === traitors[0].creds!.playerId
    );
    assert.equal(t1Live?.targetId, innocent.creds!.playerId, "Fellow Traitor vote must be visible");
    await new Promise<AckResult>((r) =>
      traitors[1].socket.emit("night:traitorVote", { targetId: innocent.creds!.playerId }, r)
    );
    await wait(80);
    await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    await wait(80);
    await new Promise<AckResult>((r) =>
      shield.socket.emit("night:shieldProtect", { targetId: shield.creds!.playerId }, r)
    );
    await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    await wait(80);
    await new Promise<AckResult>((r) =>
      dagger.socket.emit("night:daggerStrike", { targetId: shield.creds!.playerId, pass: false }, r)
    );
    await wait(80);

    // End Night -> Step A: MORNING_LETTERS
    await new Promise<AckResult>((r) => god.socket.emit("god:resolveNight", undefined, r));
    await wait(140);
    assert.equal(innocent.getState()?.phase, "MORNING_LETTERS");
    assert.equal(innocent.getState()?.privateLetter?.isEliminated, true);
    assert.equal(shield.getState()?.privateLetter?.isEliminated, false);
    assert.equal(shield.getState()?.morningNews, null);

    // Players open their sealed wax-seal letters
    await new Promise<AckResult>((r) => innocent.socket.emit("morning:openLetter", r));
    await new Promise<AckResult>((r) => shield.socket.emit("morning:openLetter", r));
    await wait(120);
    assert.equal(god.getState()?.godMorningLetters?.openedPlayerIds.length, 2);
    assert.ok(god.getState()?.godMorningLetters?.summary.includes(innocent.name));

    // Step B: God clicks "Declare Morning Verdict"
    await new Promise<AckResult>((r) => god.socket.emit("god:declareVerdict", r));
    await wait(140);
    assert.equal(shield.getState()?.phase, "MORNING_NEWS");
    assert.equal(shield.getState()?.morningNews?.killedPlayer?.name, innocent.name);
    assert.equal("role" in (shield.getState()?.morningNews?.killedPlayer ?? {}), false);

    // Dead player role MUST be hidden from other players
    const deadCard = shield.getState()?.players.find((p) => p.id === innocent.creds!.playerId);
    assert.equal(deadCard?.isAlive, false);
    assert.equal(deadCard?.revealedRole, undefined);

    // Day Phase: Banish a Traitor -> NO role revealed until Confirm Reveal & Continue
    const a1 = await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    const a2 = await new Promise<AckResult>((r) => god.socket.emit("god:advancePhase", undefined, r));
    assert.equal(a1.ok, true, `advance 1: ${a1.error}`);
    assert.equal(a2.ok, true, `advance 2: ${a2.error}`);
    await wait(100);
    // Confirm skip vote is rejected
    const skipAttempt = await new Promise<AckResult>((r) =>
      shield.socket.emit("day:vote", { targetId: null, skip: true }, r)
    );
    assert.equal(skipAttempt.ok, false, "Skip vote must be disallowed");

    for (const v of [shield, dagger, traitors[1]]) {
      const vr = await new Promise<AckResult>((r) =>
        v.socket.emit("day:vote", { targetId: traitors[0].creds!.playerId }, r)
      );
      assert.equal(vr.ok, true, `${v.name} vote failed: ${vr.error}`);
    }
    await wait(80);
    // NO live votes or vote counts during voting!
    assert.equal(shield.getState()?.dayVoting.liveTally, undefined);
    assert.equal(god.getState()?.dayVoting.liveTally, undefined);
    assert.equal(shield.getState()?.dayVoting.submittedCount, 3);

    const closeRes = await new Promise<AckResult>((r) => god.socket.emit("god:closeVoting", undefined, r));
    assert.equal(closeRes.ok, true, `closeVoting failed: ${closeRes.error}`);
    await wait(140);
    const ban = shield.getState()?.banishmentReport;
    assert.equal(ban?.outcome, "BANISHED");
    assert.equal("role" in (ban?.banishedPlayer ?? {}), false);
    assert.equal(ban?.voteDetails.length, 3, "Who voted whom must be visible after close");
    assert.match(ban?.prompt ?? "", /tell everyone your real role/i);

    // God clicks "Confirm Reveal & Continue" -> advances to Night 2 (1 Traitor vs 2 Innocents)
    await new Promise<AckResult>((r) => god.socket.emit("god:confirmBanishment", r));
    await wait(140);
    assert.equal(god.getState()?.phase, "NIGHT_EYES_CLOSED");
    assert.equal(god.getState()?.round, 2);

    console.log(`LIVE E2E TEST PASSED ✓ (Room ${code})`);
  } finally {
    for (const c of clients) c.socket.disconnect();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
