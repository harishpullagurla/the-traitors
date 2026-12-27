"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { TarotRoleCard } from "@/components/cards/TarotRoleCard";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import { ROLE_META } from "@/shared/constants";
import type { ClientRoomState } from "@/shared/types";

interface RoleRevealViewProps {
  state: ClientRoomState;
  onToggleReady: () => void;
  onBeginNight: () => Promise<{ ok: boolean; error?: string }>;
}

export function RoleRevealView({
  state,
  onToggleReady,
  onBeginNight,
}: RoleRevealViewProps) {
  // Server-persisted lock: once a player closes their card (me.isReady === true),
  // they CANNOT flip it open again — even if they refresh the page.
  const [hasFlippedOpen, setHasFlippedOpen] = useState(false);
  const [advancing, setAdvancing] = useState(false);

  const locked = state.me.isReady;
  const isOpen = hasFlippedOpen && !locked;

  const myRole = state.me.role ?? "INNOCENT";
  const meta = ROLE_META[myRole];
  const isGod = myRole === "GOD";
  const allReady = state.counts.readyCount >= state.counts.totalNeedsReady;

  const handleFlipOnce = () => {
    if (locked || hasFlippedOpen) return;
    setHasFlippedOpen(true);
  };

  const handleCloseAndLock = () => {
    setHasFlippedOpen(false);
    if (!locked) onToggleReady();
  };

  const handleBeginNight = async () => {
    setAdvancing(true);
    await onBeginNight();
    setAdvancing(false);
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.6 }}
      className="w-full max-w-2xl mx-auto px-4 pt-6 pb-16 flex flex-col items-center gap-6"
    >
      <div className="text-center space-y-1.5">
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]/80">
          Your Role
        </p>
        <h2 className="font-display text-2xl sm:text-3xl text-[#F5ECD9]">
          {locked ? "Role Locked" : isOpen ? meta.title : "Look Once"}
        </h2>
        <p className="font-editorial italic text-base text-[#D6C6A8]/85">
          {locked
            ? "Waiting for everyone else."
            : isOpen
              ? "Remember your role. You can only view it once."
              : "Tap the card to see your role."}
        </p>
      </div>

      <TarotRoleCard
        role={myRole}
        flipped={isOpen}
        locked={locked}
        onToggleFlip={handleFlipOnce}
      />

      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full"
        >
          <ManorFrame
            accent={
              myRole === "TRAITOR"
                ? "emerald"
                : myRole === "DAGGER"
                  ? "crimson"
                  : "gold"
            }
            className="p-5 sm:p-6 text-center space-y-3"
          >
            <p className="font-editorial text-lg leading-relaxed text-[#EFE7D8]">
              {meta.summary}
            </p>

            {myRole === "TRAITOR" && state.fellowTraitors && (
              <>
                <FiligreeDivider tone="gold" />
                <div className="pt-1">
                  <p className="font-display text-[10px] tracking-[0.22em] text-[#69C7A3]">
                    Other Traitors
                  </p>
                  {state.fellowTraitors.length > 0 ? (
                    <p className="mt-1 font-editorial italic text-xl text-[#F2E9D6]">
                      {state.fellowTraitors.map((t) => t.name).join("  ·  ")}
                    </p>
                  ) : (
                    <p className="mt-1 font-editorial italic text-base text-[#B8A890]">
                      You are the only Traitor.
                    </p>
                  )}
                </div>
              </>
            )}

            {isGod && (
              <>
                <FiligreeDivider />
                <p className="font-sans text-xs text-[#C9A24B] tracking-[0.06em]">
                  You are <strong>God (Moderator)</strong>.
                </p>
              </>
            )}

            <div className="pt-2">
              <ManorButton
                variant="gold"
                fullWidth
                size="lg"
                onClick={handleCloseAndLock}
              >
                Got It — Close Card
              </ManorButton>
            </div>
          </ManorFrame>
        </motion.div>
      )}

      {/* Ready Progress + God Start Night */}
      <div className="w-full max-w-md space-y-3 text-center">
        <div className="flex items-center justify-between text-xs font-sans text-[#C8B99D]">
          <span>Ready</span>
          <span className="tabular-nums text-[#C9A24B]">
            {state.counts.readyCount} / {state.counts.totalNeedsReady}
          </span>
        </div>
        <div className="h-[3px] w-full bg-[#1C1F26] overflow-hidden">
          <div
            className="h-full bg-[#C9A24B] transition-all duration-300"
            style={{
              width: `${Math.round(
                (state.counts.readyCount / Math.max(1, state.counts.totalNeedsReady)) * 100
              )}%`,
            }}
          />
        </div>

        <div className="flex flex-wrap justify-center gap-1.5 pt-1">
          {state.players.map((p) => (
            <span
              key={p.id}
              className={`px-2 py-0.5 text-[10px] font-sans border ${
                p.isReady
                  ? "border-[#C9A24B]/60 text-[#EFE7D8] bg-[#C9A24B]/12"
                  : "border-[#C9A24B]/15 text-[#8E8170] bg-[#101216]"
              }`}
            >
              {p.name} {p.isReady ? "✓" : ""}
            </span>
          ))}
        </div>

        {isGod && (
          <div className="pt-3">
            <ManorButton
              fullWidth
              size="lg"
              variant={allReady ? "gold" : "ghost"}
              disabled={advancing}
              onClick={handleBeginNight}
            >
              {advancing ? "Starting..." : "Start Night 1"}
            </ManorButton>
          </div>
        )}
      </div>
    </motion.div>
  );
}
