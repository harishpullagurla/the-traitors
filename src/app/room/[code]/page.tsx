"use client";

import { useParams, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BackdropStage, type BackdropScene } from "@/components/atmosphere/BackdropStage";
import { EmberField } from "@/components/atmosphere/EmberField";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { LobbyView } from "@/components/phases/LobbyView";
import { RoleRevealView } from "@/components/phases/RoleRevealView";
import { NightPhaseView } from "@/components/phases/NightPhaseView";
import { MorningLettersView } from "@/components/phases/MorningLettersView";
import { MorningNewsView } from "@/components/phases/MorningNewsView";
import { DayPhaseView } from "@/components/phases/DayPhaseView";
import { GameOverView } from "@/components/phases/GameOverView";
import { useGameSocket } from "@/hooks/useGameSocket";
import { PHASE_LABELS, ROLE_META } from "@/shared/constants";
import type { GamePhase } from "@/shared/types";

function sceneForPhase(phase: GamePhase): BackdropScene {
  switch (phase) {
    case "NIGHT_EYES_CLOSED":
    case "NIGHT_TRAITORS":
    case "NIGHT_SHIELD":
    case "NIGHT_DAGGER":
      return "night";
    case "DAY_DISCUSSION":
    case "DAY_VOTING":
    case "BANISHMENT_REVEAL":
      return "roundtable";
    default:
      return "castle";
  }
}

export default function RoomPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const roomCode = (params?.code ?? "").toUpperCase();

  const {
    connected,
    roomState,
    sessionMissing,
    kickedReason,
    toasts,
    pushToast,
    updateSettings,
    kickPlayer,
    startGame,
    toggleReady,
    traitorVote,
    shieldProtect,
    daggerStrike,
    advancePhase,
    resolveNight,
    openLetter,
    declareVerdict,
    confirmBanishment,
    timerControl,
    dayVote,
    closeVoting,
    playAgain,
  } = useGameSocket(roomCode);

  const activeScene = roomState ? sceneForPhase(roomState.phase) : "castle";
  const emberTint =
    activeScene === "night"
      ? "emerald"
      : roomState?.phase === "DAY_VOTING"
        ? "crimson"
        : "gold";

  return (
    <main className="relative min-h-screen flex flex-col">
      <BackdropStage scene={activeScene} />
      <EmberField tint={emberTint} density={activeScene === "night" ? 22 : 26} />

      {/* Top Manor Status Bar */}
      {roomState && (
        <header className="relative z-30 border-b border-[#C9A24B]/22 bg-[#090A0D]/75 backdrop-blur-[2px]">
          <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-display text-xs sm:text-sm font-bold text-[#F5ECD9] tracking-[0.18em]">
                The Traitors
              </span>
              <span className="hidden sm:inline text-[#C9A24B]/40">|</span>
              <span className="font-display text-[10px] tracking-[0.2em] text-[#C9A24B] truncate">
                {PHASE_LABELS[roomState.phase]}
              </span>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              {roomState.me.role === "GOD" && roomState.phase !== "ROLE_REVEAL" && (
                <span
                  className="hidden sm:inline-block font-sans text-[10px] uppercase tracking-[0.14em] px-2 py-0.5 border"
                  style={{
                    color: ROLE_META.GOD.accentColor,
                    borderColor: `${ROLE_META.GOD.accentColor}55`,
                  }}
                >
                  Moderator
                </span>
              )}
              <span className="font-display text-xs tracking-[0.22em] text-[#EFE7D8] border border-[#C9A24B]/35 px-2.5 py-1 bg-[#14161B]">
                {roomState.code}
              </span>
            </div>
          </div>
        </header>
      )}

      {/* Disconnected notice */}
      {!connected && roomState && (
        <div className="relative z-30 bg-[#8B1A1A]/85 text-[#F5ECD9] text-center py-1.5 text-xs font-sans tracking-[0.12em] uppercase">
          Connection interrupted — restoring your seat...
        </div>
      )}

      {/* Main Stage */}
      <div className="relative z-20 flex-1 flex flex-col justify-center">
        {kickedReason ? (
          <div className="px-4 py-12">
            <ManorFrame className="max-w-md mx-auto p-7 text-center space-y-4">
              <h2 className="font-display text-2xl text-[#EFE7D8]">
                Removed
              </h2>
              <p className="font-editorial italic text-lg text-[#D6C6A8]">
                {kickedReason}
              </p>
              <ManorButton onClick={() => router.push("/")}>
                Back to Home
              </ManorButton>
            </ManorFrame>
          </div>
        ) : sessionMissing ? (
          <div className="px-4 py-12">
            <ManorFrame className="max-w-md mx-auto p-7 text-center space-y-4">
              <h2 className="font-display text-2xl text-[#EFE7D8]">
                Join Room {roomCode}
              </h2>
              <p className="font-editorial italic text-lg text-[#D6C6A8]">
                Enter your name to join this room.
              </p>
              <ManorButton onClick={() => router.push(`/?join=${roomCode}`)}>
                Join Room {roomCode}
              </ManorButton>
            </ManorFrame>
          </div>
        ) : !roomState ? (
          <div className="text-center px-4 py-20 space-y-3">
            <div className="w-8 h-8 mx-auto border border-[#C9A24B] rotate-45 animate-pulse" />
            <p className="font-display text-xs tracking-[0.26em] text-[#C9A24B]">
              Joining Room {roomCode}...
            </p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={
                roomState.phase.startsWith("NIGHT_")
                  ? "NIGHT_GROUP"
                  : roomState.phase.startsWith("DAY_") ||
                      roomState.phase === "BANISHMENT_REVEAL"
                    ? "DAY_GROUP"
                    : roomState.phase
              }
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="w-full"
            >
              {roomState.phase === "LOBBY" && (
                <LobbyView
                  state={roomState}
                  onUpdateSettings={updateSettings}
                  onKickPlayer={kickPlayer}
                  onStartGame={startGame}
                  onToast={pushToast}
                />
              )}
              {roomState.phase === "ROLE_REVEAL" && (
                <RoleRevealView
                  state={roomState}
                  onToggleReady={toggleReady}
                  onBeginNight={() => advancePhase({ targetPhase: "NIGHT_EYES_CLOSED" })}
                />
              )}
              {(roomState.phase === "NIGHT_EYES_CLOSED" ||
                roomState.phase === "NIGHT_TRAITORS" ||
                roomState.phase === "NIGHT_SHIELD" ||
                roomState.phase === "NIGHT_DAGGER") && (
                <NightPhaseView
                  state={roomState}
                  onTraitorVote={traitorVote}
                  onShieldProtect={shieldProtect}
                  onDaggerStrike={daggerStrike}
                  onAdvancePhase={advancePhase}
                  onResolveNight={resolveNight}
                />
              )}
              {roomState.phase === "MORNING_LETTERS" && (
                <MorningLettersView
                  state={roomState}
                  onOpenLetter={openLetter}
                  onDeclareVerdict={declareVerdict}
                />
              )}
              {roomState.phase === "MORNING_NEWS" && (
                <MorningNewsView
                  state={roomState}
                  onContinue={() => advancePhase()}
                />
              )}
              {(roomState.phase === "DAY_DISCUSSION" ||
                roomState.phase === "DAY_VOTING" ||
                roomState.phase === "BANISHMENT_REVEAL") && (
                <DayPhaseView
                  state={roomState}
                  onTimerControl={timerControl}
                  onAdvancePhase={advancePhase}
                  onDayVote={dayVote}
                  onCloseVoting={closeVoting}
                  onConfirmBanishment={confirmBanishment}
                />
              )}
              {roomState.phase === "GAME_OVER" && (
                <GameOverView state={roomState} onPlayAgain={playAgain} />
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Transient Gothic Toasts */}
      <div className="fixed bottom-4 inset-x-0 z-50 flex flex-col items-center gap-2 pointer-events-none px-4">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              className={`px-4 py-2.5 border text-xs font-editorial italic tracking-[0.04em] text-base bg-[#0E1015]/95 shadow-[0_12px_32px_rgba(0,0,0,0.75)] ${
                t.tone === "crimson"
                  ? "border-[#8B1A1A] text-[#F0B4B4]"
                  : t.tone === "emerald"
                    ? "border-[#2F8F6D] text-[#A9E0C8]"
                    : "border-[#C9A24B]/65 text-[#EFE7D8]"
              }`}
            >
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </main>
  );
}
