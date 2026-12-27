"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import type { ClientRoomState } from "@/shared/types";

interface MorningLettersViewProps {
  state: ClientRoomState;
  onOpenLetter: () => Promise<{ ok: boolean; error?: string }>;
  onDeclareVerdict: () => Promise<{ ok: boolean; error?: string }>;
}

function WaxSealButton({
  onClick,
  breaking,
}: {
  onClick: () => void;
  breaking: boolean;
}) {
  const [hasImg, setHasImg] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHasImg(true);
    img.onerror = () => setHasImg(false);
    img.src = "/images/wax-seal.png";
  }, []);

  return (
    <motion.button
      type="button"
      onClick={onClick}
      disabled={breaking}
      whileHover={{ scale: 1.06 }}
      whileTap={{ scale: 0.92 }}
      animate={breaking ? { scale: 1.32, opacity: 0, rotate: -18 } : { scale: 1, opacity: 1 }}
      transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
      className="relative cursor-pointer focus:outline-none group"
      aria-label="Break wax seal to open your letter"
    >
      {hasImg ? (
        <img
          src="/images/wax-seal.png"
          alt="Break wax seal"
          className="w-28 h-28 sm:w-32 sm:h-32 object-contain select-none"
          style={{
            mixBlendMode: "multiply",
            maskImage: "radial-gradient(circle, black 64%, transparent 74%)",
            WebkitMaskImage: "radial-gradient(circle, black 64%, transparent 74%)",
          }}
        />
      ) : (
        <svg viewBox="0 0 120 120" className="w-28 h-28 sm:w-32 sm:h-32">
          <path
            d="M60 6 C72 4 86 11 95 20 C105 30 115 44 114 60 C115 76 104 92 94 102 C82 112 68 117 56 114 C41 116 26 106 17 95 C7 83 5 68 8 54 C6 39 14 25 26 16 C37 8 48 6 60 6 Z"
            fill="#8B1A1A"
          />
          <circle cx="60" cy="60" r="36" fill="none" stroke="#4D0A0A" strokeWidth="2.5" />
          <path d="M44 46 L50 34 L60 44 L70 34 L76 46 Z" fill="#C9A24B" />
          <path d="M60 48 L64 78 L60 88 L56 78 Z" fill="#E8DCC4" />
          <path d="M48 76 H72" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      )}
    </motion.button>
  );
}

export function MorningLettersView({
  state,
  onOpenLetter,
  onDeclareVerdict,
}: MorningLettersViewProps) {
  const [breaking, setBreaking] = useState(false);
  const [declaring, setDeclaring] = useState(false);
  const isGod = state.me.role === "GOD";

  // ── MODERATOR (GOD) DASHBOARD ────────────────────────────────────────────
  if (isGod && state.godMorningLetters) {
    const gm = state.godMorningLetters;
    const openedCount = gm.openedPlayerIds.length;
    const totalEligible = gm.eligiblePlayers.length;
    const allOpened = openedCount >= totalEligible && totalEligible > 0;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-2xl mx-auto px-4 pt-6 pb-16 space-y-5"
      >
        <div className="text-center space-y-1">
          <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]">
            Night {state.round} · Private Letters Sent
          </p>
          <h2 className="font-display text-2xl sm:text-3xl text-[#F5ECD9]">
            Awaiting Verdict
          </h2>
        </div>

        {/* Private Night Outcome (God Only) */}
        <ManorFrame
          accent={
            gm.outcome === "SAVED_BY_SHIELD" || gm.outcome === "NO_KILL"
              ? "gold"
              : gm.outcome === "DAGGER_KILL"
                ? "emerald"
                : "crimson"
          }
          className="p-5 sm:p-6 space-y-4"
        >
          <div className="text-center space-y-1">
            <p className="font-sans text-[10px] uppercase tracking-[0.2em] text-[#C9A24B]/80">
              God Only · Night Outcome
            </p>
            <p className="font-editorial italic text-2xl text-[#F5ECD9]">
              {gm.summary}
            </p>
          </div>

          <FiligreeDivider />

          {/* Live Opened-Letter Tracker */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-sans">
              <span className="uppercase tracking-[0.14em] text-[#C8B99D]">
                Letters Opened
              </span>
              <span className="tabular-nums text-[#C9A24B]">
                {openedCount} / {totalEligible}
              </span>
            </div>

            <div className="h-[3px] w-full bg-[#1C1F26] overflow-hidden">
              <div
                className="h-full bg-[#C9A24B] transition-all duration-300"
                style={{
                  width: `${Math.round(
                    (openedCount / Math.max(1, totalEligible)) * 100
                  )}%`,
                }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
              {gm.eligiblePlayers.map((p) => (
                <div
                  key={p.id}
                  className={`px-3 py-2 border text-xs flex items-center justify-between ${
                    p.opened
                      ? "border-[#C9A24B]/55 bg-[#C9A24B]/12 text-[#F5ECD9]"
                      : "border-[#C9A24B]/18 bg-[#0D0F13] text-[#8E8170]"
                  }`}
                >
                  <span className="truncate">{p.name}</span>
                  <span className="ml-2 text-[10px]">
                    {p.opened ? "Opened" : "Sealed"}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <ManorButton
            fullWidth
            size="lg"
            variant={allOpened ? "gold" : "ghost"}
            disabled={declaring}
            onClick={async () => {
              setDeclaring(true);
              await onDeclareVerdict();
              setDeclaring(false);
            }}
          >
            {declaring ? "Declaring..." : "Declare Morning Verdict"}
          </ManorButton>
        </ManorFrame>
      </motion.div>
    );
  }

  // ── SPECTATOR (ELIMINATED PRIOR NIGHT) ───────────────────────────────────
  const letter = state.privateLetter;
  if (!letter || !letter.eligible) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="w-full max-w-md mx-auto px-4 pt-20 pb-20 text-center space-y-3"
      >
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]/75">
          Morning Silence
        </p>
        <h2 className="font-display text-2xl text-[#EFE7D8]">
          Sealed Letters Delivered
        </h2>
        <p className="font-editorial italic text-lg text-[#C9B89B]">
          Wait for God to announce the result.
        </p>
      </motion.div>
    );
  }

  // ── ELIGIBLE PLAYER: PRIVATE SEALED ENVELOPE → UNFOLDED LETTER ───────────
  const handleBreakSeal = async () => {
    setBreaking(true);
    await new Promise((r) => setTimeout(r, 340));
    await onOpenLetter();
    setBreaking(false);
  };

  return (
    <div className="w-full max-w-xl mx-auto px-4 pt-6 pb-16 flex flex-col items-center gap-6">
      <div className="text-center space-y-1">
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]">
          Morning {state.round}
        </p>
        <h2 className="font-display text-2xl sm:text-3xl text-[#F5ECD9]">
          {letter.opened ? "Your Letter" : "Open Your Letter"}
        </h2>
      </div>

      <AnimatePresence mode="wait">
        {!letter.opened ? (
          <motion.div
            key="sealed"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.45 }}
            className="parchment-sheet relative w-full max-w-md p-6 sm:p-8 border border-[#6C5438]/65 flex flex-col items-center justify-center gap-5 min-h-[280px]"
          >
            {/* Subtle envelope flap fold lines */}
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 w-full h-full opacity-25"
              viewBox="0 0 400 280"
              preserveAspectRatio="none"
            >
              <path d="M0 0 L200 148 L400 0" stroke="#5A432C" strokeWidth="1.5" fill="none" />
              <path d="M0 280 L146 136 M400 280 L254 136" stroke="#5A432C" strokeWidth="0.9" fill="none" />
            </svg>

            <p className="font-editorial italic text-xl text-[#3A2B1D] relative z-10">
              For {letter.recipientName}
            </p>

            <div className="relative z-10">
              <WaxSealButton onClick={handleBreakSeal} breaking={breaking} />
            </div>

            <p className="font-display text-[10px] tracking-[0.22em] text-[#6A5137] relative z-10">
              Tap to Open
            </p>
          </motion.div>
        ) : (
          <motion.article
            key="unfolded"
            initial={{ opacity: 0, y: 20, scaleY: 0.9 }}
            animate={{ opacity: 1, y: 0, scaleY: 1 }}
            transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "top center" }}
            className="parchment-sheet relative w-full max-w-md p-6 sm:p-9 border border-[#6C5438]/65"
          >
            <div className="border-2 border-[#3A2B1D]/70 p-1">
              <div className="border border-[#3A2B1D]/45 px-5 py-7 sm:py-9 text-center space-y-5">
                <p
                  className="font-display text-[10px] tracking-[0.26em] uppercase"
                  style={{
                    color: letter.isEliminated ? "#8B1A1A" : "#0F3D2E",
                  }}
                >
                  Morning Letter
                </p>

                <FiligreeDivider tone={letter.isEliminated ? "crimson" : "ink"} />

                <p className="font-editorial text-2xl sm:text-[26px] leading-snug text-[#1C140D]">
                  {letter.message}
                </p>

                <FiligreeDivider tone={letter.isEliminated ? "crimson" : "ink"} />

                {/* Identical neutral instruction so nobody can tell safe vs eliminated */}
                <p className="font-editorial italic text-sm text-[#5B4732]">
                  Close your phone and wait for God.
                </p>
              </div>
            </div>
          </motion.article>
        )}
      </AnimatePresence>
    </div>
  );
}
