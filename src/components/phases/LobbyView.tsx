"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import {
  DISCUSSION_PRESETS,
  computeMaxTraitorsForPlayers,
  computeMinPlayersForTraitors,
} from "@/shared/constants";
import type { ClientRoomState, RoomSettings } from "@/shared/types";

interface LobbyViewProps {
  state: ClientRoomState;
  onUpdateSettings: (payload: Partial<RoomSettings>) => void;
  onKickPlayer: (targetId: string) => void;
  onStartGame: () => Promise<{ ok: boolean; error?: string }>;
  onToast: (message: string, tone?: "gold" | "crimson" | "emerald") => void;
}

export function LobbyView({
  state,
  onUpdateSettings,
  onKickPlayer,
  onStartGame,
  onToast,
}: LobbyViewProps) {
  const [copied, setCopied] = useState(false);
  const [starting, setStarting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isHost = state.me.isHost;
  const total = state.players.length;
  const m = state.settings.traitorCount;
  const minPlayers = computeMinPlayersForTraitors(m);
  const maxTraitors = Math.max(1, computeMaxTraitorsForPlayers(Math.max(4, total)));
  const canStart = total >= minPlayers;
  const plainInnocents = Math.max(0, total - 1 - m - 2);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(state.code);
      setCopied(true);
      onToast("Room code copied to clipboard.", "gold");
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast(`Room code: ${state.code}`, "gold");
    }
  };

  const copyInviteLink = async () => {
    try {
      const url = `${window.location.origin}/?join=${state.code}`;
      await navigator.clipboard.writeText(url);
      onToast("Invite link copied — share with phones on your Wi-Fi.", "gold");
    } catch {
      onToast(`Visit ${window.location.origin} and enter ${state.code}`, "gold");
    }
  };

  const handleStart = async () => {
    setErrorMsg(null);
    setStarting(true);
    const res = await onStartGame();
    setStarting(false);
    if (!res.ok) setErrorMsg(res.error ?? "Unable to start.");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55 }}
      className="w-full max-w-4xl mx-auto px-4 pb-16 pt-6 space-y-6"
    >
      {/* Room Code Banner */}
      <ManorFrame className="p-5 sm:p-7 text-center">
        <p className="font-display text-[10px] sm:text-[11px] tracking-[0.26em] text-[#C9A24B]/80">
          Lobby · Room Code
        </p>
        <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
          <span className="font-display text-4xl sm:text-5xl font-bold tracking-[0.26em] text-[#F5ECD9] pl-[0.26em] select-all">
            {state.code}
          </span>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <ManorButton variant="ghost" size="sm" onClick={copyCode}>
            {copied ? "Copied" : "Copy Code"}
          </ManorButton>
          <ManorButton variant="ghost" size="sm" onClick={copyInviteLink}>
            Copy Invite Link
          </ManorButton>
        </div>
      </ManorFrame>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Player Roster */}
        <ManorFrame className="lg:col-span-7 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm sm:text-base text-[#EFE7D8]">
              Players
            </h2>
            <span className="font-sans text-xs tracking-[0.12em] uppercase text-[#C9A24B] tabular-nums">
              {total} / 16 Joined
            </span>
          </div>
          <FiligreeDivider className="mb-4" />

          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {state.players.map((p, idx) => (
              <motion.li
                key={p.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.03 }}
                className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border ${
                  p.id === state.me.id
                    ? "bg-[#1A1D24] border-[#C9A24B]/55"
                    : "bg-[#101216]/90 border-[#C9A24B]/20"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-2 h-2 shrink-0 ${
                      p.isConnected ? "bg-[#C9A24B]" : "bg-[#6B6257]"
                    }`}
                    style={{ transform: "rotate(45deg)" }}
                    title={p.isConnected ? "Connected" : "Reconnecting"}
                  />
                  <span className="font-editorial text-lg text-[#F0E6D2] truncate">
                    {p.name}
                    {p.id === state.me.id && (
                      <span className="ml-1.5 font-sans text-[10px] uppercase tracking-[0.14em] text-[#C9A24B]">
                        (You)
                      </span>
                    )}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {p.isHost && (
                    <span className="font-display text-[9px] tracking-[0.16em] text-[#C9A24B] border border-[#C9A24B]/45 px-1.5 py-0.5">
                      Host
                    </span>
                  )}
                  {isHost && !p.isHost && (
                    <button
                      onClick={() => onKickPlayer(p.id)}
                      className="text-[11px] text-[#B8A890]/65 hover:text-[#D14848] px-1 cursor-pointer"
                      aria-label={`Remove ${p.name}`}
                      title={`Remove ${p.name}`}
                    >
                      ✕
                    </button>
                  )}
                </div>
              </motion.li>
            ))}
          </ul>

          {total < 4 && (
            <p className="mt-4 font-editorial italic text-sm text-[#D6C6A8]/80 text-center">
              Need at least 4 players to start.
            </p>
          )}
        </ManorFrame>

        {/* Host Controls / Role Breakdown */}
        <ManorFrame className="lg:col-span-5 p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-sm sm:text-base text-[#EFE7D8]">
                Roles
              </h2>
              <FiligreeDivider className="mt-3 mb-4" />

              {/* Traitor count stepper */}
              <div className="flex items-center justify-between border border-[#C9A24B]/25 bg-[#0D0F13] px-4 py-3">
                <div>
                  <p className="font-display text-[11px] text-[#C9A24B]">Traitors (m)</p>
                  <p className="font-editorial italic text-xs text-[#C8B99D]/75">
                    Kill players at night
                  </p>
                </div>
                {isHost ? (
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() =>
                        onUpdateSettings({ traitorCount: Math.max(1, m - 1) })
                      }
                      disabled={m <= 1}
                      className="w-8 h-8 border border-[#C9A24B]/45 text-[#EFE7D8] hover:bg-[#1D2028] disabled:opacity-35 cursor-pointer"
                      aria-label="Decrease traitors"
                    >
                      −
                    </button>
                    <span className="font-display text-xl w-5 text-center tabular-nums text-[#F5ECD9]">
                      {m}
                    </span>
                    <button
                      onClick={() =>
                        onUpdateSettings({
                          traitorCount: Math.min(maxTraitors, m + 1),
                        })
                      }
                      disabled={m >= maxTraitors}
                      className="w-8 h-8 border border-[#C9A24B]/45 text-[#EFE7D8] hover:bg-[#1D2028] disabled:opacity-35 cursor-pointer"
                      aria-label="Increase traitors"
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <span className="font-display text-xl tabular-nums text-[#F5ECD9]">
                    {m}
                  </span>
                )}
              </div>

              {/* Exact Role Summary */}
              <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                <div className="px-3 py-2 border border-[#C9A24B]/20 bg-[#0D0F13]/80 flex justify-between">
                  <span className="text-[#C9A24B]">God</span>
                  <span className="tabular-nums text-[#EFE7D8]">1</span>
                </div>
                <div className="px-3 py-2 border border-[#2F8F6D]/35 bg-[#0F3D2E]/25 flex justify-between">
                  <span className="text-[#69C7A3]">Traitors</span>
                  <span className="tabular-nums text-[#EFE7D8]">{m}</span>
                </div>
                <div className="px-3 py-2 border border-[#C9A24B]/25 bg-[#0D0F13]/80 flex justify-between">
                  <span className="text-[#D8B460]">Shield</span>
                  <span className="tabular-nums text-[#EFE7D8]">1</span>
                </div>
                <div className="px-3 py-2 border border-[#8B1A1A]/45 bg-[#8B1A1A]/18 flex justify-between">
                  <span className="text-[#E06D6D]">Dagger</span>
                  <span className="tabular-nums text-[#EFE7D8]">1</span>
                </div>
                <div className="col-span-2 px-3 py-2 border border-[#C9A24B]/18 bg-[#0D0F13]/60 flex justify-between">
                  <span className="text-[#C8B99D]">Innocents</span>
                  <span className="tabular-nums text-[#EFE7D8]">
                    {plainInnocents}
                  </span>
                </div>
              </div>
            </div>

            {/* Discussion Timer & Vote Visibility */}
            <div className="space-y-3">
              <div>
                <p className="font-sans text-[10px] uppercase tracking-[0.18em] text-[#C9A24B]/80 mb-2">
                  Discussion Timer
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {DISCUSSION_PRESETS.map((preset) => {
                    const active = state.settings.discussionSeconds === preset.seconds;
                    return (
                      <button
                        key={preset.seconds}
                        disabled={!isHost}
                        onClick={() =>
                          onUpdateSettings({ discussionSeconds: preset.seconds })
                        }
                        className={`py-2 text-[11px] font-sans border transition cursor-pointer disabled:cursor-default ${
                          active
                            ? "border-[#C9A24B] bg-[#C9A24B]/18 text-[#F5ECD9]"
                            : "border-[#C9A24B]/20 bg-[#0D0F13] text-[#B8A890] hover:border-[#C9A24B]/45"
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            {errorMsg && (
              <p className="text-xs text-[#E57D7D] border border-[#8B1A1A]/60 bg-[#8B1A1A]/15 px-3 py-2">
                {errorMsg}
              </p>
            )}

            {isHost ? (
              <>
                <ManorButton
                  fullWidth
                  size="lg"
                  disabled={!canStart || starting}
                  onClick={handleStart}
                >
                  {starting ? "Starting..." : "Start Game"}
                </ManorButton>
                {!canStart && (
                  <p className="text-center font-editorial italic text-xs text-[#C9A24B]/80">
                    Need at least {minPlayers} players for {m} Traitor
                    {m > 1 ? "s" : ""} (including God, Shield &amp; Dagger).
                  </p>
                )}
              </>
            ) : (
              <div className="text-center border border-[#C9A24B]/25 bg-[#0D0F13]/85 py-3.5 px-4">
                <p className="font-editorial italic text-sm text-[#D8CBB4]">
                  Waiting for the Host to start...
                </p>
              </div>
            )}
          </div>
        </ManorFrame>
      </div>
    </motion.div>
  );
}
