"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import { DISCUSSION_PRESETS, PHASE_LABELS } from "@/shared/constants";
import type { ClientRoomState, GamePhase, PlayerPublic } from "@/shared/types";

interface DayPhaseViewProps {
  state: ClientRoomState;
  onTimerControl: (
    action: "start" | "pause" | "resume" | "add30" | "set",
    seconds?: number
  ) => void;
  onAdvancePhase: (payload?: { targetPhase?: GamePhase }) => Promise<{ ok: boolean; error?: string }>;
  onDayVote: (targetId: string | null, skip?: boolean) => Promise<{ ok: boolean; error?: string }>;
  onCloseVoting: (tieBreakTargetId?: string | null) => Promise<{ ok: boolean; error?: string }>;
  onConfirmBanishment: () => Promise<{ ok: boolean; error?: string }>;
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function DayPhaseView({
  state,
  onTimerControl,
  onAdvancePhase,
  onDayVote,
  onCloseVoting,
  onConfirmBanishment,
}: DayPhaseViewProps) {
  const [remainingMs, setRemainingMs] = useState(0);
  const [tieBreak, setTieBreak] = useState<string | "NO_BANISH">("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isGod = state.me.role === "GOD";
  const participants = state.players.filter((p) => !p.isGod);
  const aliveParticipants = participants.filter((p) => p.isAlive);
  const isVoting = state.phase === "DAY_VOTING";
  const isReveal = state.phase === "BANISHMENT_REVEAL";

  useEffect(() => {
    const compute = () => {
      if (state.dayTimer.isRunning && state.dayTimer.endsAt) {
        return Math.max(0, state.dayTimer.endsAt - Date.now());
      }
      return state.dayTimer.pausedRemainingMs ?? 0;
    };
    setRemainingMs(compute());
    if (!state.dayTimer.isRunning) return;
    const id = window.setInterval(() => setRemainingMs(compute()), 250);
    return () => window.clearInterval(id);
  }, [state.dayTimer]);

  const isTied = state.dayVoting.tiedTargetIds.length > 1;

  const handleCloseVoting = async () => {
    setErrorMsg(null);
    setBusy(true);
    let payload: string | null | undefined = undefined;
    if (isTied) {
      if (!tieBreak) {
        setBusy(false);
        setErrorMsg("It's a tie — pick who is voted out or pick No One.");
        return;
      }
      payload = tieBreak === "NO_BANISH" ? null : tieBreak;
    }
    const res = await onCloseVoting(payload);
    setBusy(false);
    if (!res.ok) setErrorMsg(res.error ?? "Could not close voting.");
    else setTieBreak("");
  };

  // STRICTLY NO vote counts or live votes shown on seats during voting!
  // Only the player's own "Your Vote" highlight is visible to them.
  const renderSeatCard = (p: PlayerPublic) => {
    const isMyVote = state.dayVoting.myVoteTargetId === p.id;
    const isMe = p.id === state.me.id;
    const canVoteTarget = isVoting && state.me.isAlive && !isGod && p.isAlive && !isMe;

    return (
      <button
        type="button"
        disabled={!canVoteTarget}
        onClick={async () => {
          if (!canVoteTarget) return;
          const res = await onDayVote(p.id, false);
          if (!res.ok) setErrorMsg(res.error ?? "Vote failed.");
          else setErrorMsg(null);
        }}
        className={`relative w-full px-3 py-2.5 border text-center transition ${
          !p.isAlive
            ? "bg-[#100B0B]/85 border-[#8B1A1A]/40 opacity-55 cursor-default"
            : isMyVote
              ? "bg-[#8B1A1A]/40 border-[#C9A24B] shadow-[0_0_20px_rgba(139,26,26,0.45)] cursor-pointer"
              : canVoteTarget
                ? "bg-[#14161B]/92 border-[#C9A24B]/35 hover:border-[#C9A24B] hover:bg-[#1B1F27] cursor-pointer"
                : "bg-[#14161B]/88 border-[#C9A24B]/28 cursor-default"
        }`}
      >
        <div className="flex flex-col items-center gap-0.5">
          <span
            className={`font-editorial text-base sm:text-lg leading-tight truncate max-w-full ${
              p.isAlive ? "text-[#F3E9D2]" : "text-[#A7988A] line-through"
            }`}
          >
            {p.name}
          </span>
          {isMe && p.isAlive && (
            <span className="font-sans text-[9px] uppercase tracking-[0.14em] text-[#C9A24B]">
              You
            </span>
          )}
          {!p.isAlive && (
            <span className="font-display text-[8px] tracking-[0.16em] text-[#D86A6A]">
              Out
            </span>
          )}
          {isVoting && isMyVote && (
            <span className="font-display text-[8px] tracking-[0.16em] text-[#C9A24B] mt-0.5">
              Your Vote
            </span>
          )}
        </div>
      </button>
    );
  };

  // ── VOTE RESULT: SHOW WHO VOTED WHOM + NO ROLE REVEAL ────────────────────
  if (isReveal && state.banishmentReport) {
    const rep = state.banishmentReport;
    const banished = rep.banishedPlayer;

    return (
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl mx-auto px-4 pt-6 pb-16"
      >
        <ManorFrame accent="crimson" className="p-6 sm:p-8 text-center space-y-5">
          <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]">
            Round {rep.round} · Vote Result
          </p>

          {banished ? (
            <>
              <h2 className="font-display text-2xl sm:text-4xl text-[#F5ECD9] leading-snug">
                {banished.name} is voted out.
              </h2>
              <p className="font-editorial italic text-xl sm:text-2xl text-[#E8DCC4] max-w-lg mx-auto">
                {rep.prompt}
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display text-2xl sm:text-3xl text-[#F5ECD9]">
                No One Voted Out
              </h2>
              <p className="font-editorial italic text-xl text-[#D6C6A8]">
                {rep.prompt}
              </p>
            </>
          )}

          <FiligreeDivider tone="crimson" />

          {/* Who Voted Whom — revealed AFTER voting ends */}
          {rep.voteDetails && rep.voteDetails.length > 0 && (
            <div className="space-y-2 max-w-md mx-auto text-left">
              <p className="font-display text-[10px] tracking-[0.22em] text-[#C9A24B] text-center">
                Who Voted Whom
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {rep.voteDetails.map((d, i) => (
                  <div
                    key={`${d.voterName}-${i}`}
                    className="flex items-center justify-between gap-2 px-3 py-2 border border-[#C9A24B]/22 bg-[#0D0F13] text-xs"
                  >
                    <span className="text-[#EFE7D8] font-medium truncate">{d.voterName}</span>
                    <span className="text-[#C9A24B] shrink-0">→</span>
                    <span
                      className={`truncate ${
                        d.targetName ? "text-[#E8C5C5]" : "text-[#8E8170] italic"
                      }`}
                    >
                      {d.targetName ?? "Skipped"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Totals */}
          <div className="space-y-1.5 text-left max-w-md mx-auto pt-1">
            <p className="font-display text-[10px] tracking-[0.22em] text-[#C9A24B]/80 text-center">
              Totals
            </p>
            {rep.voteTally.map((t) => (
              <div
                key={t.targetId}
                className="flex items-center justify-between gap-2 px-3.5 py-2 border border-[#C9A24B]/20 bg-[#0D0F13] text-xs"
              >
                <span className="text-[#EFE7D8]">{t.targetName}</span>
                <span className="font-display text-sm text-[#C9A24B] tabular-nums">
                  {t.count}
                </span>
              </div>
            ))}
            {rep.skipCount > 0 && (
              <div className="flex items-center justify-between px-3.5 py-2 border border-[#C9A24B]/12 bg-[#0D0F13]/60 text-xs text-[#9E907C]">
                <span>Skipped</span>
                <span className="tabular-nums">{rep.skipCount}</span>
              </div>
            )}
          </div>

          <div className="pt-2">
            {isGod ? (
              <ManorButton
                fullWidth
                size="lg"
                variant="gold"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onConfirmBanishment();
                  setBusy(false);
                }}
              >
                {busy ? "Loading..." : "Confirm Reveal & Continue"}
              </ManorButton>
            ) : (
              <p className="font-editorial italic text-sm text-[#C9A24B]/80">
                Waiting for God to continue.
              </p>
            )}
          </div>
        </ManorFrame>
      </motion.div>
    );
  }

  // ── ROUND TABLE (Discussion & Secret Voting) ─────────────────────────────
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="w-full max-w-5xl mx-auto px-4 pt-4 pb-16 space-y-5"
    >
      <div className="text-center space-y-1">
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]">
          Round {state.round} · {aliveParticipants.length} Left
        </p>
        <h2 className="font-display text-2xl sm:text-3xl text-[#F5ECD9]">
          {PHASE_LABELS[state.phase]}
        </h2>
        {isVoting && (
          <p className="font-editorial italic text-base text-[#D6C6A8]/85">
            Votes stay secret until everyone finishes.
          </p>
        )}
      </div>

      {/* DESKTOP / TABLET: Circular Ring */}
      <div className="hidden md:flex relative w-full max-w-[740px] h-[470px] mx-auto items-center justify-center">
        <div
          className="absolute w-[500px] h-[350px] rounded-full border border-[#C9A24B]/28 pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute w-[330px] h-[220px] rounded-full border border-[#C9A24B]/18 bg-[radial-gradient(ellipse_at_center,rgba(201,162,75,0.12),rgba(14,16,20,0.86)_70%)] pointer-events-none"
          aria-hidden="true"
        />

        <div className="relative z-10 text-center px-6 py-4">
          {isVoting ? (
            <>
              <p className="font-display text-[10px] tracking-[0.22em] text-[#E07676]">
                Voted
              </p>
              <p className="font-display text-4xl font-bold text-[#F5ECD9] tabular-nums mt-1">
                {state.dayVoting.submittedCount}
                <span className="text-[#C9A24B]/65 text-2xl">
                  {" "}/ {state.dayVoting.totalEligible}
                </span>
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-[10px] tracking-[0.22em] text-[#C9A24B]/85">
                {state.dayTimer.isRunning ? "Time Left" : "Paused"}
              </p>
              <p
                className={`font-sans text-5xl font-semibold tracking-[0.06em] tabular-nums mt-1 ${
                  remainingMs <= 15000 && state.dayTimer.isRunning
                    ? "text-[#E06868]"
                    : "text-[#F5ECD9]"
                }`}
              >
                {formatClock(remainingMs)}
              </p>
            </>
          )}
        </div>

        {participants.map((p, idx) => {
          const angle = (idx / Math.max(1, participants.length)) * Math.PI * 2 - Math.PI / 2;
          const x = Math.cos(angle) * 276;
          const y = Math.sin(angle) * 188;
          return (
            <div
              key={p.id}
              className="absolute w-[140px]"
              style={{
                left: `calc(50% + ${x}px - 70px)`,
                top: `calc(50% + ${y}px - 32px)`,
              }}
            >
              {renderSeatCard(p)}
            </div>
          );
        })}
      </div>

      {/* MOBILE */}
      <div className="md:hidden space-y-4">
        <ManorFrame className="p-4 text-center">
          {isVoting ? (
            <>
              <p className="font-display text-[10px] tracking-[0.22em] text-[#E07676]">
                Voted
              </p>
              <p className="font-display text-3xl font-bold text-[#F5ECD9] tabular-nums">
                {state.dayVoting.submittedCount} / {state.dayVoting.totalEligible}
              </p>
            </>
          ) : (
            <>
              <p className="font-display text-[10px] tracking-[0.22em] text-[#C9A24B]">
                {state.dayTimer.isRunning ? "Time Left" : "Paused"}
              </p>
              <p
                className={`font-sans text-4xl font-semibold tabular-nums ${
                  remainingMs <= 15000 && state.dayTimer.isRunning
                    ? "text-[#E06868]"
                    : "text-[#F5ECD9]"
                }`}
              >
                {formatClock(remainingMs)}
              </p>
            </>
          )}
        </ManorFrame>

        <div className="grid grid-cols-2 gap-2.5">
          {participants.map((p) => (
            <div key={p.id}>{renderSeatCard(p)}</div>
          ))}
        </div>
      </div>

      <div className="max-w-2xl mx-auto space-y-4">
        {errorMsg && (
          <p className="text-xs text-[#E57D7D] border border-[#8B1A1A]/60 bg-[#8B1A1A]/15 px-3 py-2 text-center">
            {errorMsg}
          </p>
        )}

        {isGod && (
          <ManorFrame className="p-4 sm:p-5 space-y-3.5">
            {!isVoting ? (
              <>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <ManorButton
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onTimerControl(state.dayTimer.isRunning ? "pause" : "resume")
                    }
                  >
                    {state.dayTimer.isRunning ? "Pause" : "Resume"}
                  </ManorButton>
                  <ManorButton
                    size="sm"
                    variant="ghost"
                    onClick={() => onTimerControl("add30")}
                  >
                    +30s
                  </ManorButton>
                  {DISCUSSION_PRESETS.map((preset) => (
                    <ManorButton
                      key={preset.seconds}
                      size="sm"
                      variant="ghost"
                      onClick={() => onTimerControl("set", preset.seconds)}
                    >
                      {preset.label}
                    </ManorButton>
                  ))}
                </div>
                <ManorButton
                  fullWidth
                  size="lg"
                  variant="crimson"
                  onClick={() => onAdvancePhase()}
                >
                  Start Voting →
                </ManorButton>
              </>
            ) : (
              <>
                {isTied && (
                  <div className="border border-[#8B1A1A]/70 bg-[#8B1A1A]/15 p-3.5 space-y-2.5">
                    <p className="font-sans text-xs text-[#F0B3B3]">
                      Tie — pick who is voted out:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {state.dayVoting.tiedTargetIds.map((id) => {
                        const name = state.players.find((p) => p.id === id)?.name ?? "?";
                        return (
                          <button
                            key={id}
                            onClick={() => setTieBreak(id)}
                            className={`px-3 py-2 text-xs border cursor-pointer ${
                              tieBreak === id
                                ? "border-[#C9A24B] bg-[#8B1A1A] text-white"
                                : "border-[#C9A24B]/30 bg-[#0D0F13] text-[#EFE7D8]"
                            }`}
                          >
                            {name}
                          </button>
                        );
                      })}
                      <button
                        onClick={() => setTieBreak("NO_BANISH")}
                        className={`px-3 py-2 text-xs border cursor-pointer ${
                          tieBreak === "NO_BANISH"
                            ? "border-[#C9A24B] bg-[#C9A24B]/22 text-[#F5ECD9]"
                            : "border-[#C9A24B]/30 bg-[#0D0F13] text-[#D6C6A8]"
                        }`}
                      >
                        No One
                      </button>
                    </div>
                  </div>
                )}

                <ManorButton
                  fullWidth
                  size="lg"
                  variant="crimson"
                  disabled={busy}
                  onClick={handleCloseVoting}
                >
                  {busy ? "Counting..." : "End Voting & Show Votes"}
                </ManorButton>
              </>
            )}
          </ManorFrame>
        )}
      </div>
    </motion.div>
  );
}
