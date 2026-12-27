"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import { PHASE_LABELS, ROLE_META } from "@/shared/constants";
import type { ClientRoomState, GamePhase } from "@/shared/types";

interface NightPhaseViewProps {
  state: ClientRoomState;
  onTraitorVote: (targetId: string) => Promise<{ ok: boolean; error?: string }>;
  onShieldProtect: (targetId: string) => Promise<{ ok: boolean; error?: string }>;
  onDaggerStrike: (
    targetId: string | null,
    pass?: boolean
  ) => Promise<{ ok: boolean; error?: string }>;
  onAdvancePhase: (payload?: {
    targetPhase?: GamePhase;
    tieBreakTargetId?: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onResolveNight: (tieBreakTargetId?: string) => Promise<{ ok: boolean; error?: string }>;
}

const NIGHT_STEPS: Array<{ phase: GamePhase; label: string; short: string }> = [
  { phase: "NIGHT_EYES_CLOSED", label: "Eyes Closed", short: "1" },
  { phase: "NIGHT_TRAITORS", label: "Traitors", short: "2" },
  { phase: "NIGHT_SHIELD", label: "Shield", short: "3" },
  { phase: "NIGHT_DAGGER", label: "Dagger", short: "4" },
];

const GOD_SCRIPTS: Partial<Record<GamePhase, string>> = {
  NIGHT_EYES_CLOSED: "“Everyone, close your eyes.”",
  NIGHT_TRAITORS: "“Traitors, open your eyes. Pick one player to kill.”",
  NIGHT_SHIELD: "“Shield, open your eyes. Pick one player to save.”",
  NIGHT_DAGGER: "“Dagger, open your eyes. Pick one suspect, or skip.”",
};

function EyesClosedChamber({
  title,
  subtitle,
  eliminated,
}: {
  title: string;
  subtitle: string;
  eliminated?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="w-full max-w-md mx-auto px-4 pt-16 pb-20 text-center space-y-6"
    >
      <div className="relative w-36 h-36 mx-auto flex items-center justify-center">
        <div
          className="candle-pulse absolute inset-0 rounded-full"
          style={{
            background:
              "radial-gradient(circle, rgba(15,61,46,0.48) 0%, rgba(201,162,75,0.14) 45%, transparent 72%)",
          }}
        />
        <svg viewBox="0 0 120 120" className="w-24 h-24 relative z-10" fill="none">
          <circle cx="60" cy="60" r="46" stroke="#C9A24B" strokeWidth="0.9" opacity="0.55" />
          <path
            d="M24 62 Q60 92 96 62"
            stroke="#C9A24B"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M36 74 L30 82 M50 79 L47 89 M70 79 L73 89 M84 74 L90 82"
            stroke="#C9A24B"
            strokeWidth="1"
            opacity="0.65"
          />
        </svg>
      </div>
      <div className="space-y-2">
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]/75">
          {eliminated ? "Silent Spectator" : "Night Silence"}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl text-[#EFE7D8]">
          {title}
        </h2>
        <p className="font-editorial italic text-lg text-[#C9B89B]/85 leading-relaxed">
          {subtitle}
        </p>
      </div>
    </motion.div>
  );
}

export function NightPhaseView({
  state,
  onTraitorVote,
  onShieldProtect,
  onDaggerStrike,
  onAdvancePhase,
  onResolveNight,
}: NightPhaseViewProps) {
  const [selectedTieBreak, setSelectedTieBreak] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const me = state.me;
  const isGod = me.role === "GOD";
  const aliveNonGod = state.players.filter((p) => p.isAlive && !p.isGod);

  const nameById = (id: string | null | undefined) =>
    id ? state.players.find((p) => p.id === id)?.name ?? "Unknown" : "None";

  // ── MODERATOR (GOD) DASHBOARD ────────────────────────────────────────────
  if (isGod && state.godNight) {
    const gn = state.godNight;
    const stepIndex = NIGHT_STEPS.findIndex((s) => s.phase === state.phase);
    const traitorTied = gn.traitorTiedTargets.length > 1;

    const handleNext = async () => {
      setErrorMsg(null);
      setBusy(true);
      let res: { ok: boolean; error?: string };
      if (state.phase === "NIGHT_DAGGER") {
        res = await onResolveNight(selectedTieBreak || undefined);
      } else if (state.phase === "NIGHT_TRAITORS") {
        res = await onAdvancePhase({
          targetPhase: "NIGHT_SHIELD",
          ...(selectedTieBreak ? { tieBreakTargetId: selectedTieBreak } : {}),
        });
      } else {
        res = await onAdvancePhase();
      }
      setBusy(false);
      if (!res.ok) setErrorMsg(res.error ?? "Unable to advance.");
      else setSelectedTieBreak("");
    };

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-3xl mx-auto px-4 pt-5 pb-16 space-y-5"
      >
        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2">
          {NIGHT_STEPS.map((step, i) => {
            const active = i === stepIndex;
            const done = i < stepIndex;
            return (
              <div
                key={step.phase}
                className={`px-2 py-2.5 border text-center transition ${
                  active
                    ? "border-[#C9A24B] bg-[#C9A24B]/16 text-[#F5ECD9]"
                    : done
                      ? "border-[#2F8F6D]/55 bg-[#0F3D2E]/25 text-[#A5DCC6]"
                      : "border-[#C9A24B]/18 bg-[#0D0F13] text-[#84786A]"
                }`}
              >
                <div className="font-sans text-[10px] tracking-[0.14em] uppercase">
                  {step.short}. {step.label}
                </div>
              </div>
            );
          })}
        </div>

        <ManorFrame className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-display text-[10px] tracking-[0.26em] text-[#C9A24B]/80">
                God Controls · Night {state.round}
              </p>
              <h2 className="font-display text-xl sm:text-2xl text-[#F5ECD9] mt-0.5">
                {PHASE_LABELS[state.phase]}
              </h2>
            </div>
            <span className="font-sans text-[10px] uppercase tracking-[0.16em] px-2.5 py-1 border border-[#C9A24B]/40 text-[#C9A24B]">
              Read Aloud
            </span>
          </div>

          <p className="font-editorial italic text-lg sm:text-xl text-[#EFE7D8] border-l-2 border-[#C9A24B]/60 pl-4 py-1 bg-[#0C0E12]/65">
            {GOD_SCRIPTS[state.phase]}
          </p>

          <FiligreeDivider />

          {/* Stage-specific intelligence */}
          {state.phase === "NIGHT_EYES_CLOSED" && (
            <p className="font-editorial italic text-base text-[#CFC2AB]">
              Wait for silence. Bluff Shield &amp; Dagger even after they fall.
            </p>
          )}

          {state.phase === "NIGHT_TRAITORS" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs font-sans">
                <span className="text-[#69C7A3] uppercase tracking-[0.14em]">
                  Independent Traitor Votes
                </span>
                <span className="tabular-nums text-[#EFE7D8]">
                  {gn.traitorVotesCount} / {gn.aliveTraitorCount} submitted
                </span>
              </div>

              <div className="space-y-1.5">
                {state.players
                  .filter((p) => gn.allRoles[p.id] === "TRAITOR")
                  .map((t) => {
                    const pick = gn.traitorVotes[t.id];
                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between px-3 py-2 border border-[#2F8F6D]/30 bg-[#0F3D2E]/18 text-sm"
                      >
                        <span className="text-[#EFE7D8]">
                          {t.name}{" "}
                          {!t.isAlive && (
                            <span className="text-[10px] uppercase text-[#C98585] ml-1">
                              (Dead)
                            </span>
                          )}
                        </span>
                        <span className="font-editorial italic text-[#D9CAAE]">
                          {t.isAlive
                            ? pick
                              ? `→ ${nameById(pick)}`
                              : "Deliberating..."
                            : "—"}
                        </span>
                      </div>
                    );
                  })}
              </div>

              {traitorTied && (
                <div className="border border-[#8B1A1A]/70 bg-[#8B1A1A]/15 p-3.5 space-y-2.5">
                  <p className="font-sans text-xs text-[#F0B3B3]">
                    Tie detected! Choose which tied target falls to the Traitors:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {gn.traitorTiedTargets.map((id) => (
                      <button
                        key={id}
                        onClick={() => setSelectedTieBreak(id)}
                        className={`px-3 py-2 text-xs border cursor-pointer ${
                          selectedTieBreak === id
                            ? "border-[#C9A24B] bg-[#8B1A1A] text-white"
                            : "border-[#C9A24B]/30 bg-[#0D0F13] text-[#EFE7D8]"
                        }`}
                      >
                        {nameById(id)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {state.phase === "NIGHT_SHIELD" && (
            <div className="space-y-3">
              {!gn.shieldHolderAlive ? (
                <div className="border border-[#C9A24B]/60 bg-[#C9A24B]/12 p-4 space-y-1">
                  <p className="font-display text-xs text-[#C9A24B]">
                    Bluff Step — Shield Eliminated
                  </p>
                  <p className="font-editorial italic text-base text-[#EFE7D8]">
                    {gn.shieldHolderName} is dead — pause a few seconds to bluff, then advance.
                  </p>
                </div>
              ) : (
                <div className="border border-[#C9A24B]/35 bg-[#0D0F13] p-4 flex items-center justify-between">
                  <div>
                    <p className="font-sans text-[11px] uppercase tracking-[0.14em] text-[#C9A24B]">
                      Shield Holder: {gn.shieldHolderName}
                    </p>
                    <p className="font-editorial italic text-lg text-[#EFE7D8] mt-0.5">
                      {gn.shieldTargetId
                        ? `Guarding ${nameById(gn.shieldTargetId)}${
                            gn.shieldTargetId ===
                            state.players.find((p) => gn.allRoles[p.id] === "SHIELD")?.id
                              ? " (Self-Protected)"
                              : ""
                          }`
                        : "Choosing whom to protect..."}
                    </p>
                  </div>
                  <span className="font-sans text-xs text-[#C9A24B]">
                    {gn.shieldTargetId ? "✓ Locked" : "Waiting"}
                  </span>
                </div>
              )}
            </div>
          )}

          {state.phase === "NIGHT_DAGGER" && (
            <div className="space-y-4">
              {!gn.daggerHolderAlive ? (
                <div className="border border-[#C9A24B]/60 bg-[#C9A24B]/12 p-4 space-y-1">
                  <p className="font-display text-xs text-[#C9A24B]">
                    Bluff Step — Dagger Eliminated
                  </p>
                  <p className="font-editorial italic text-base text-[#EFE7D8]">
                    {gn.daggerHolderName} is dead — pause a few seconds to bluff, then send letters.
                  </p>
                </div>
              ) : (
                <div className="border border-[#8B1A1A]/55 bg-[#0D0F13] p-4 flex items-center justify-between">
                  <div>
                    <p className="font-sans text-[11px] uppercase tracking-[0.14em] text-[#E07676]">
                      Dagger Holder: {gn.daggerHolderName}
                    </p>
                    <p className="font-editorial italic text-lg text-[#EFE7D8] mt-0.5">
                      {gn.daggerSubmitted
                        ? gn.daggerPassed
                          ? "Blade kept sheathed (Passed)"
                          : `Struck ${nameById(gn.daggerTargetId)} (${
                              ROLE_META[gn.allRoles[gn.daggerTargetId ?? ""] ?? "INNOCENT"]
                                .title
                            })`
                        : "Deciding whether to strike..."}
                    </p>
                  </div>
                  <span className="font-sans text-xs text-[#E07676]">
                    {gn.daggerSubmitted ? "✓ Locked" : "Waiting"}
                  </span>
                </div>
              )}
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-[#E57D7D] border border-[#8B1A1A]/60 bg-[#8B1A1A]/15 px-3 py-2">
              {errorMsg}
            </p>
          )}

          <ManorButton
            fullWidth
            size="lg"
            variant={state.phase === "NIGHT_DAGGER" ? "crimson" : "gold"}
            disabled={busy || (state.phase === "NIGHT_TRAITORS" && traitorTied && !selectedTieBreak)}
            onClick={handleNext}
          >
            {busy
              ? "Sealing..."
              : state.phase === "NIGHT_EYES_CLOSED"
                ? "Wake Traitors →"
                : state.phase === "NIGHT_TRAITORS"
                  ? "Close Traitors & Wake Shield →"
                  : state.phase === "NIGHT_SHIELD"
                    ? "Close Shield & Wake Dagger →"
                    : "End Night & Send Letters"}
          </ManorButton>
        </ManorFrame>

        {/* Compact God Reference Roster */}
        <ManorFrame className="p-4">
          <p className="font-display text-[10px] tracking-[0.22em] text-[#C9A24B]/75 mb-2.5">
            All Roles (God Only)
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {state.players
              .filter((p) => !p.isGod)
              .map((p) => {
                const role = gn.allRoles[p.id] ?? "INNOCENT";
                return (
                  <div
                    key={p.id}
                    className={`px-2.5 py-2 border text-xs flex flex-col ${
                      p.isAlive
                        ? "border-[#C9A24B]/20 bg-[#0D0F13]"
                        : "border-[#8B1A1A]/35 bg-[#120B0B] opacity-60 line-through"
                    }`}
                  >
                    <span className="text-[#EFE7D8] font-medium truncate">{p.name}</span>
                    <span
                      className="text-[10px] uppercase tracking-[0.1em]"
                      style={{ color: ROLE_META[role].accentColor }}
                    >
                      {ROLE_META[role].title}
                    </span>
                  </div>
                );
              })}
          </div>
        </ManorFrame>
      </motion.div>
    );
  }

  // ── DEAD / SPECTATOR SCREEN ──────────────────────────────────────────────
  if (!me.isAlive) {
    return (
      <EyesClosedChamber
        eliminated
        title="You Are Out"
        subtitle="Keep your eyes closed until morning."
      />
    );
  }

  // ── ALIVE TRAITOR DURING NIGHT_TRAITORS ──────────────────────────────────
  if (me.role === "TRAITOR" && state.phase === "NIGHT_TRAITORS") {
    const targets = aliveNonGod.filter(
      (p) =>
        p.id !== me.id &&
        !state.fellowTraitors?.some((ft) => ft.id === p.id)
    );
    const status = state.traitorVoteStatus;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl mx-auto px-4 pt-6 pb-16 space-y-5"
      >
        <ManorFrame accent="emerald" className="p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <p className="font-display text-[10px] tracking-[0.26em] text-[#69C7A3]">
              Traitors · Night {state.round}
            </p>
            <h2 className="font-display text-2xl text-[#F5ECD9]">
              Pick One Player
            </h2>
          </div>

          {status?.liveVotes && status.liveVotes.length > 0 && (
            <div className="border border-[#2F8F6D]/40 bg-[#0F3D2E]/28 px-4 py-2.5 space-y-1.5">
              <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-[#69C7A3] text-center">
                Traitors&apos; Votes
              </p>
              {status.liveVotes.map((lv) => (
                <div
                  key={lv.traitorId}
                  className="flex items-center justify-between text-sm"
                >
                  <span className="text-[#F2E9D6]">
                    {lv.traitorName}
                    {lv.traitorId === me.id ? " (You)" : ""}
                  </span>
                  <span className="font-editorial italic text-[#A5DCC6]">
                    {lv.targetName ? `→ ${lv.targetName}` : "Choosing..."}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between text-xs font-sans text-[#B9CBBF]">
            <span>Votes Cast</span>
            <span className="tabular-nums text-[#69C7A3]">
              {status?.submittedCount ?? 0} / {status?.totalAliveTraitors ?? 1}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {targets.map((p) => {
              const selected = status?.myVoteTargetId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={async () => {
                    const res = await onTraitorVote(p.id);
                    if (!res.ok) setErrorMsg(res.error ?? "Failed to vote.");
                    else setErrorMsg(null);
                  }}
                  className={`p-3.5 border text-left transition cursor-pointer min-h-[52px] flex items-center justify-between ${
                    selected
                      ? "border-[#C9A24B] bg-[#8B1A1A]/35 text-[#F5ECD9]"
                      : "border-[#2F8F6D]/35 bg-[#0C0F0E] text-[#E6DDD0] hover:border-[#C9A24B]/60"
                  }`}
                >
                  <span className="font-editorial text-xl">{p.name}</span>
                  {selected && (
                    <span className="font-display text-[9px] tracking-[0.16em] text-[#E6A0A0]">
                      Marked
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {errorMsg && <p className="text-xs text-[#E57D7D]">{errorMsg}</p>}
          {status?.myVoteTargetId && (
            <p className="text-center font-editorial italic text-sm text-[#69C7A3]">
              Your vote is sealed. Close your eyes when The Moderator calls.
            </p>
          )}
        </ManorFrame>
      </motion.div>
    );
  }

  // ── ALIVE SHIELD DURING NIGHT_SHIELD ─────────────────────────────────────
  if (me.role === "SHIELD" && state.phase === "NIGHT_SHIELD") {
    const selectedId = state.shieldStatus?.myTargetId;
    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl mx-auto px-4 pt-6 pb-16"
      >
        <ManorFrame accent="gold" className="p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <p className="font-display text-[10px] tracking-[0.26em] text-[#C9A24B]">
              Shield · Night {state.round}
            </p>
            <h2 className="font-display text-2xl text-[#F5ECD9]">
              Save One Player
            </h2>
            <p className="font-editorial italic text-base text-[#D6C6A8]">
              You can protect yourself too.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {aliveNonGod.map((p) => {
              const selected = selectedId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={async () => {
                    const res = await onShieldProtect(p.id);
                    if (!res.ok) setErrorMsg(res.error ?? "Failed to protect.");
                    else setErrorMsg(null);
                  }}
                  className={`p-3.5 border text-left transition cursor-pointer min-h-[52px] flex items-center justify-between ${
                    selected
                      ? "border-[#C9A24B] bg-[#C9A24B]/22 text-[#F5ECD9]"
                      : "border-[#C9A24B]/25 bg-[#0D0F13] text-[#E6DDD0] hover:border-[#C9A24B]/60"
                  }`}
                >
                  <span className="font-editorial text-xl">
                    {p.name}
                    {p.id === me.id && (
                      <span className="ml-1.5 font-sans text-[10px] uppercase tracking-[0.14em] text-[#C9A24B]">
                        (You)
                      </span>
                    )}
                  </span>
                  {selected && (
                    <span className="font-display text-[9px] tracking-[0.16em] text-[#C9A24B]">
                      Guarded
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {errorMsg && <p className="text-xs text-[#E57D7D]">{errorMsg}</p>}
          {selectedId && (
            <p className="text-center font-editorial italic text-sm text-[#C9A24B]">
              Ward placed upon {nameById(selectedId)}. Close your eyes quietly.
            </p>
          )}
        </ManorFrame>
      </motion.div>
    );
  }

  // ── ALIVE DAGGER DURING NIGHT_DAGGER ─────────────────────────────────────
  if (me.role === "DAGGER" && state.phase === "NIGHT_DAGGER") {
    const targets = aliveNonGod.filter((p) => p.id !== me.id);
    const selectedId = state.daggerStatus?.myTargetId;
    const passed = state.daggerStatus?.passed;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-xl mx-auto px-4 pt-6 pb-16"
      >
        <ManorFrame accent="crimson" className="p-5 sm:p-6 space-y-4">
          <div className="text-center space-y-1">
            <p className="font-display text-[10px] tracking-[0.26em] text-[#E07676]">
              Dagger · Night {state.round}
            </p>
            <h2 className="font-display text-2xl text-[#F5ECD9]">
              Pick a Suspect
            </h2>
            <p className="font-editorial italic text-base text-[#D6C6A8]">
              Kills only if they are a Traitor. Innocents stay safe.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {targets.map((p) => {
              const selected = !passed && selectedId === p.id;
              return (
                <button
                  key={p.id}
                  onClick={async () => {
                    const res = await onDaggerStrike(p.id, false);
                    if (!res.ok) setErrorMsg(res.error ?? "Failed to strike.");
                    else setErrorMsg(null);
                  }}
                  className={`p-3.5 border text-left transition cursor-pointer min-h-[52px] flex items-center justify-between ${
                    selected
                      ? "border-[#C9A24B] bg-[#8B1A1A]/40 text-[#F5ECD9]"
                      : "border-[#8B1A1A]/40 bg-[#0D0F13] text-[#E6DDD0] hover:border-[#C9A24B]/60"
                  }`}
                >
                  <span className="font-editorial text-xl">{p.name}</span>
                  {selected && (
                    <span className="font-display text-[9px] tracking-[0.16em] text-[#E9A0A0]">
                      Struck
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <ManorButton
            fullWidth
            variant={passed ? "gold" : "ghost"}
            onClick={async () => {
              const res = await onDaggerStrike(null, true);
              if (!res.ok) setErrorMsg(res.error ?? "Failed.");
              else setErrorMsg(null);
            }}
          >
            {passed ? "✓ Skipped Tonight" : "Skip Tonight"}
          </ManorButton>

          {errorMsg && <p className="text-xs text-[#E57D7D]">{errorMsg}</p>}
          {state.daggerStatus?.submitted && (
            <p className="text-center font-editorial italic text-sm text-[#D8B460]">
              Decision sealed. Close your eyes and await morning.
            </p>
          )}
        </ManorFrame>
      </motion.div>
    );
  }

  // ── DEFAULT: SLEEPING GUEST ──────────────────────────────────────────────
  return (
    <EyesClosedChamber
      title="Close Your Eyes"
      subtitle="Wait for God to call morning."
    />
  );
}
