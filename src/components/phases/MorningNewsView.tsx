"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import type { ClientRoomState, MorningNewsReport } from "@/shared/types";

interface MorningNewsViewProps {
  state: ClientRoomState;
  onContinue: () => Promise<{ ok: boolean; error?: string }>;
}

function WaxSealBadge({ size = 76 }: { size?: number }) {
  const [hasImg, setHasImg] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHasImg(true);
    img.onerror = () => setHasImg(false);
    img.src = "/images/wax-seal.png";
  }, []);

  if (hasImg) {
    return (
      <img
        src="/images/wax-seal.png"
        alt="Crimson Wax Seal"
        style={{
          width: size,
          height: size,
          mixBlendMode: "multiply",
          maskImage: "radial-gradient(circle, black 64%, transparent 74%)",
          WebkitMaskImage: "radial-gradient(circle, black 64%, transparent 74%)",
        }}
        className="object-contain select-none"
      />
    );
  }

  return (
    <svg viewBox="0 0 120 120" style={{ width: size, height: size }} aria-hidden="true">
      <path
        d="M60 6 C72 4 86 11 95 20 C105 30 115 44 114 60 C115 76 104 92 94 102 C82 112 68 117 56 114 C41 116 26 106 17 95 C7 83 5 68 8 54 C6 39 14 25 26 16 C37 8 48 6 60 6 Z"
        fill="#8B1A1A"
      />
      <circle cx="60" cy="60" r="36" fill="none" stroke="#4D0A0A" strokeWidth="2.5" />
      <path d="M44 46 L50 34 L60 44 L70 34 L76 46 Z" fill="#C9A24B" />
      <path d="M60 48 L64 78 L60 88 L56 78 Z" fill="#E8DCC4" />
      <path d="M48 76 H72" stroke="#C9A24B" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function BroadsheetPaper({ report }: { report: MorningNewsReport }) {
  const isSaved = report.outcome === "SAVED_BY_SHIELD" || report.outcome === "NO_KILL";

  return (
    <motion.article
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
      className="parchment-sheet relative w-full max-w-2xl mx-auto p-5 sm:p-8 border border-[#6C5438]/60"
    >
      <div className="border-2 border-[#3A2B1D]/85 p-[4px]">
        <div className="border border-[#3A2B1D]/55 px-4 sm:px-7 py-5 sm:py-7 relative">
          <header className="text-center border-b-2 border-[#2C2015] pb-3">
            <div className="flex items-center justify-between text-[9px] sm:text-[10px] font-sans uppercase tracking-[0.18em] text-[#554230] border-b border-[#3A2B1D]/35 pb-1.5 mb-2">
              <span>{report.editionNumber}</span>
              <span>Night {report.round}</span>
            </div>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[0.12em] text-[#1C140D]">
              The Palace News
            </h2>
          </header>

          <div className="py-6 text-center space-y-3 border-b border-[#3A2B1D]/35">
            <h3 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-[#1A120B]">
              {report.headline}
            </h3>

            <p className="font-editorial italic text-xl text-[#4D3B2A]">
              {report.subheadline}
            </p>

            {report.killedPlayer ? (
              <div className="pt-2">
                <div className="inline-block border-2 border-[#8B1A1A] px-7 py-3 bg-[#8B1A1A]/[0.06] rotate-[-1deg]">
                  <p className="font-display text-xl font-bold text-[#8B1A1A]">
                    {report.killedPlayer.name}
                  </p>
                </div>
              </div>
            ) : (
              <div className="pt-2">
                <div className="inline-block border-2 border-[#0F3D2E] px-7 py-2.5 bg-[#0F3D2E]/[0.07]">
                  <p className="font-display text-sm font-bold tracking-[0.18em] text-[#0F3D2E]">
                    {isSaved ? "Saved by the Shield" : "Quiet Night"}
                  </p>
                </div>
              </div>
            )}
          </div>

          <footer className="pt-4 flex items-center justify-between gap-4">
            <p className="font-editorial text-lg text-[#241B12]">{report.body}</p>
            <motion.div
              initial={{ scale: 1.4, opacity: 0, rotate: -14 }}
              animate={{ scale: 1, opacity: 1, rotate: -4 }}
              transition={{ delay: 0.3, duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
              className="shrink-0 -mb-2"
            >
              <WaxSealBadge size={76} />
            </motion.div>
          </footer>
        </div>
      </div>
    </motion.article>
  );
}

export function MorningNewsView({ state, onContinue }: MorningNewsViewProps) {
  const [showArchive, setShowArchive] = useState(false);
  const [busy, setBusy] = useState(false);
  const report = state.morningNews;
  const isGod = state.me.role === "GOD";

  if (!report) return null;

  const handleContinue = async () => {
    setBusy(true);
    await onContinue();
    setBusy(false);
  };

  return (
    <div className="w-full max-w-3xl mx-auto px-4 pt-6 pb-16 space-y-6">
      <div className="text-center">
        <p className="font-display text-[10px] tracking-[0.28em] text-[#C9A24B]">
          Morning News
        </p>
      </div>

      <BroadsheetPaper report={report} />

      <div className="max-w-2xl mx-auto space-y-4">
        {isGod ? (
          <ManorButton
            fullWidth
            size="lg"
            variant={state.winner ? "crimson" : "gold"}
            disabled={busy}
            onClick={handleContinue}
          >
            {busy
              ? "Opening..."
              : state.winner
                ? "See Final Result →"
                : "Go to Ring of Doubt →"}
          </ManorButton>
        ) : (
          <p className="text-center font-editorial italic text-sm text-[#C9A24B]/80">
            {state.winner
              ? "Waiting for God..."
              : "Waiting for Ring of Doubt..."}
          </p>
        )}

        {state.newsArchive.length > 1 && (
          <div className="text-center">
            <button
              onClick={() => setShowArchive((s) => !s)}
              className="font-display text-[10px] tracking-[0.2em] text-[#C9A24B]/80 hover:text-[#E2C274] underline underline-offset-4 cursor-pointer"
            >
              {showArchive
                ? "Hide Past Editions"
                : `Past Editions (${state.newsArchive.length - 1})`}
            </button>
          </div>
        )}

        <AnimatePresence>
          {showArchive && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3 overflow-hidden"
            >
              <FiligreeDivider />
              {state.newsArchive.slice(1).map((old) => (
                <div
                  key={old.round}
                  className="border border-[#C9A24B]/25 bg-[#14161B]/85 px-4 py-3 text-left"
                >
                  <p className="font-sans text-[10px] uppercase tracking-[0.16em] text-[#C9A24B]">
                    {old.editionNumber}
                  </p>
                  <p className="font-display text-sm text-[#EFE7D8] mt-0.5">
                    {old.headline}
                  </p>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
