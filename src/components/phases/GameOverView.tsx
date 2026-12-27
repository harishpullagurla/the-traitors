"use client";

import { motion } from "framer-motion";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import { ROLE_META } from "@/shared/constants";
import type { ClientRoomState } from "@/shared/types";

interface GameOverViewProps {
  state: ClientRoomState;
  onPlayAgain: () => Promise<{ ok: boolean; error?: string }>;
}

export function GameOverView({ state, onPlayAgain }: GameOverViewProps) {
  const innocentsWon = state.winner === "INNOCENTS";
  const canReset = state.me.isHost || state.me.role === "GOD";

  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.7 }}
      className="w-full max-w-3xl mx-auto px-4 pt-6 pb-16 space-y-6"
    >
      <ManorFrame
        accent={innocentsWon ? "gold" : "emerald"}
        className="p-6 sm:p-9 text-center space-y-4"
      >
        <p className="font-display text-[11px] tracking-[0.28em] text-[#C9A24B]">
          Game Over · After {state.round}{" "}
          {state.round === 1 ? "Night" : "Nights"}
        </p>

        <h2
          className="font-display text-3xl sm:text-5xl font-bold leading-tight"
          style={{ color: innocentsWon ? "#E5C470" : "#69C7A3" }}
        >
          {innocentsWon ? "Innocents Win" : "Traitors Win"}
        </h2>

        <p className="font-editorial italic text-xl text-[#EDE2CE] max-w-xl mx-auto">
          {state.winReason}
        </p>

        <FiligreeDivider className="my-4" />

        <div className="space-y-2 text-left">
          <p className="font-display text-[10px] tracking-[0.24em] text-[#C9A24B]/80 text-center mb-3">
            All Roles Revealed
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {state.players.map((p, idx) => {
              const role = p.revealedRole ?? "INNOCENT";
              const meta = ROLE_META[role];
              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.06 }}
                  className="flex items-center justify-between gap-3 px-4 py-3 border bg-[#0E1014]"
                  style={{ borderColor: `${meta.accentColor}45` }}
                >
                  <div className="min-w-0">
                    <p className="font-editorial text-xl text-[#F5ECD9] truncate">
                      {p.name}
                    </p>
                    <p
                      className="font-display text-[10px] tracking-[0.16em]"
                      style={{ color: meta.accentColor }}
                    >
                      {meta.title}
                    </p>
                  </div>
                  <span
                    className={`font-sans text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 border shrink-0 ${
                      p.isAlive
                        ? "border-[#C9A24B]/40 text-[#E5D6B7]"
                        : "border-[#8B1A1A]/50 text-[#D97C7C]"
                    }`}
                  >
                    {p.isGod
                      ? "Moderator"
                      : p.isAlive
                        ? "Survived"
                        : p.eliminatedReason === "BANISHED"
                          ? `Banished R${p.eliminatedRound}`
                          : p.eliminatedReason === "DAGGER"
                            ? `Dagger R${p.eliminatedRound}`
                            : `Slain R${p.eliminatedRound}`}
                  </span>
                </motion.div>
              );
            })}
          </div>
        </div>

        <div className="pt-5">
          {canReset ? (
            <ManorButton fullWidth size="lg" onClick={() => onPlayAgain()}>
              Play Again
            </ManorButton>
          ) : (
            <p className="font-editorial italic text-sm text-[#C9A24B]/80">
              Waiting for the Host to start a new game...
            </p>
          )}
        </div>
      </ManorFrame>
    </motion.div>
  );
}
