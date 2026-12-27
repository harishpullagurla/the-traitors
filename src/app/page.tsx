"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { BackdropStage } from "@/components/atmosphere/BackdropStage";
import { EmberField } from "@/components/atmosphere/EmberField";
import { ManorFrame } from "@/components/atmosphere/ManorFrame";
import { ManorButton } from "@/components/ui/ManorButton";
import { FiligreeDivider } from "@/components/ui/FiligreeDivider";
import { useGameSocket } from "@/hooks/useGameSocket";

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { connected, createRoom, joinRoom } = useGameSocket();

  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const prefill = searchParams.get("join");
    if (prefill) {
      setMode("join");
      setRoomCode(prefill.toUpperCase().slice(0, 6));
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const trimmedName = name.trim();
    if (!trimmedName) {
      setErrorMsg("Enter your name before stepping inside.");
      return;
    }

    setSubmitting(true);
    if (mode === "create") {
      const res = await createRoom(trimmedName);
      setSubmitting(false);
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? "Could not create room.");
        return;
      }
      router.push(`/room/${res.data.roomCode}`);
    } else {
      const cleanCode = roomCode.trim().toUpperCase();
      if (cleanCode.length !== 6) {
        setSubmitting(false);
        setErrorMsg("Enter a valid 6-letter room code.");
        return;
      }
      const res = await joinRoom(cleanCode, trimmedName);
      setSubmitting(false);
      if (!res.ok || !res.data) {
        setErrorMsg(res.error ?? "Could not join room.");
        return;
      }
      router.push(`/room/${res.data.roomCode}`);
    }
  };

  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center px-4 py-12">
      <BackdropStage scene="castle" />
      <EmberField tint="gold" density={30} />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
        className="relative z-20 w-full max-w-md space-y-7"
      >
        {/* Title Crest */}
        <header className="text-center space-y-2.5">
          <div className="inline-flex items-center gap-2 font-sans text-[10px] tracking-[0.28em] uppercase text-[#C9A24B]/80">
            <span
              className="w-1.5 h-1.5 bg-[#C9A24B]"
              style={{ transform: "rotate(45deg)" }}
            />
            A Social Deduction Palace
            <span
              className="w-1.5 h-1.5 bg-[#C9A24B]"
              style={{ transform: "rotate(45deg)" }}
            />
          </div>

          <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#F5ECD9] tracking-[0.18em] drop-shadow-[0_6px_26px_rgba(0,0,0,0.85)]">
            The Traitors
          </h1>

          <p className="font-editorial italic text-lg sm:text-xl text-[#D8C9AD]/90">
            Trust no one.
          </p>
        </header>

        {/* Entry Card */}
        <ManorFrame className="p-6 sm:p-7 space-y-5">
          {/* Architectural Mode Switch */}
          <div className="grid grid-cols-2 border border-[#C9A24B]/30 bg-[#0B0C10]">
            <button
              type="button"
              onClick={() => {
                setMode("create");
                setErrorMsg(null);
              }}
              className={`py-2.5 font-display text-[11px] tracking-[0.16em] transition cursor-pointer ${
                mode === "create"
                  ? "bg-[#C9A24B] text-[#090A0D] font-semibold"
                  : "text-[#C8B99D] hover:text-[#F5ECD9]"
              }`}
            >
              Create Room
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("join");
                setErrorMsg(null);
              }}
              className={`py-2.5 font-display text-[11px] tracking-[0.16em] transition cursor-pointer ${
                mode === "join"
                  ? "bg-[#C9A24B] text-[#090A0D] font-semibold"
                  : "text-[#C8B99D] hover:text-[#F5ECD9]"
              }`}
            >
              Join Room
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="guest-name"
                className="block font-sans text-[10px] uppercase tracking-[0.2em] text-[#C9A24B]"
              >
                Your Name
              </label>
              <input
                id="guest-name"
                type="text"
                maxLength={20}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Alex"
                autoComplete="off"
                className="w-full px-3.5 py-3 bg-[#090A0D] border border-[#C9A24B]/35 text-[#F5ECD9] font-editorial text-xl placeholder:text-[#6E6355] focus:outline-none focus:border-[#C9A24B] transition"
              />
            </div>

            {mode === "join" && (
              <div className="space-y-1.5">
                <label
                  htmlFor="room-code"
                  className="block font-sans text-[10px] uppercase tracking-[0.2em] text-[#C9A24B]"
                >
                  6-Letter Room Code
                </label>
                <input
                  id="room-code"
                  type="text"
                  maxLength={6}
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
                  }
                  placeholder="AB12CD"
                  autoComplete="off"
                  className="w-full px-3.5 py-3 bg-[#090A0D] border border-[#C9A24B]/35 text-[#F5ECD9] font-display text-xl tracking-[0.28em] text-center placeholder:text-[#6E6355] focus:outline-none focus:border-[#C9A24B] transition"
                />
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-[#E98A8A] border border-[#8B1A1A]/70 bg-[#8B1A1A]/18 px-3 py-2">
                {errorMsg}
              </p>
            )}

            <ManorButton
              type="submit"
              fullWidth
              size="lg"
              disabled={!connected || submitting}
            >
              {!connected
                ? "Connecting..."
                : submitting
                  ? "Entering..."
                  : mode === "create"
                    ? "Create Room"
                    : "Join Room"}
            </ManorButton>
          </form>

          {mode === "join" && (
            <>
              <FiligreeDivider />

              <p className="text-center font-editorial italic text-sm text-[#BFB199]">
                Enter your Host&apos;s 6-letter room code.
              </p>
            </>
          )}
        </ManorFrame>

        <p className="text-center font-sans text-[10px] uppercase tracking-[0.2em] text-[#8E8170]">
          {connected ? "Online · Ready to Play" : "Connecting..."}
        </p>
      </motion.div>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090A0D]" />}>
      <HomeContent />
    </Suspense>
  );
}
