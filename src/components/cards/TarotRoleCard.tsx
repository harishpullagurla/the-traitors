"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ROLE_META } from "@/shared/constants";
import type { Role } from "@/shared/types";

interface TarotRoleCardProps {
  role: Role;
  flipped: boolean;
  locked?: boolean;
  onToggleFlip: () => void;
  compact?: boolean;
}

function RoleEmblemSvg({ role, color }: { role: Role; color: string }) {
  switch (role) {
    case "TRAITOR":
      return (
        <svg viewBox="0 0 120 140" className="w-24 h-28" fill="none">
          <path d="M60 14 C34 26 24 62 20 126 L100 126 C96 62 86 26 60 14Z" stroke={color} strokeWidth="2" fill="rgba(15,61,46,0.35)" />
          <path d="M60 28 C44 40 38 66 42 84 C52 72 68 72 78 84 C82 66 76 40 60 28Z" fill="#090A0D" stroke={color} strokeWidth="1.2" />
          <circle cx="60" cy="100" r="8" stroke="#C9A24B" strokeWidth="1.4" />
          <path d="M60 92 V108 M52 100 H68" stroke="#C9A24B" strokeWidth="1" />
        </svg>
      );
    case "SHIELD":
      return (
        <svg viewBox="0 0 120 140" className="w-24 h-28" fill="none">
          <path d="M60 16 L98 30 V68 C98 96 80 116 60 128 C40 116 22 96 22 68 V30 L60 16Z" stroke={color} strokeWidth="2.2" fill="rgba(201,162,75,0.12)" />
          <path d="M60 28 L86 38 V66 C86 88 73 104 60 114 C47 104 34 88 34 66 V38 L60 28Z" stroke={color} strokeWidth="1" opacity="0.7" />
          <path d="M60 40 V96 M40 62 H80" stroke={color} strokeWidth="1.5" />
        </svg>
      );
    case "DAGGER":
      return (
        <svg viewBox="0 0 120 140" className="w-24 h-28" fill="none">
          <g transform="rotate(180 60 70)">
            <path d="M60 12 L68 78 L60 88 L52 78 Z" fill="rgba(232,220,196,0.22)" stroke="#E8DCC4" strokeWidth="1.6" />
            <path d="M60 18 V82" stroke="#C9A24B" strokeWidth="1.1" />
            <path d="M36 82 H84" stroke="#C9A24B" strokeWidth="3.5" strokeLinecap="round" />
            <rect x="55" y="84" width="10" height="28" stroke="#C9A24B" strokeWidth="1.4" fill="rgba(139,26,26,0.45)" />
            <circle cx="60" cy="120" r="6" fill="#8B1A1A" stroke="#C9A24B" strokeWidth="1.4" />
          </g>
        </svg>
      );
    case "GOD":
      return (
        <svg viewBox="0 0 120 140" className="w-24 h-28" fill="none">
          <path d="M32 22 H88 L60 70 L88 118 H32 L60 70 Z" stroke="#C9A24B" strokeWidth="1.8" fill="rgba(201,162,75,0.12)" />
          <path d="M26 22 H94 M26 118 H94" stroke="#C9A24B" strokeWidth="2.4" />
          <polygon points="48,108 72,108 60,84" fill="#C9A24B" opacity="0.55" />
          <circle cx="60" cy="70" r="3" fill="#C9A24B" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 120 140" className="w-24 h-28" fill="none">
          <path d="M44 26 H76 L82 42 H38 Z" stroke="#C9A24B" strokeWidth="1.5" />
          <rect x="40" y="42" width="40" height="58" rx="2" stroke="#C9A24B" strokeWidth="1.6" fill="rgba(201,162,75,0.08)" />
          <path d="M60 54 C67 66 67 78 60 84 C53 78 53 66 60 54Z" fill="#C9A24B" opacity="0.82" />
          <path d="M34 100 H86 M46 112 H74" stroke="#C9A24B" strokeWidth="1.6" />
        </svg>
      );
  }
}

export function TarotRoleCard({
  role,
  flipped,
  locked = false,
  onToggleFlip,
  compact = false,
}: TarotRoleCardProps) {
  const meta = ROLE_META[role];
  const [hasArt, setHasArt] = useState(false);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setHasArt(true);
    img.onerror = () => setHasArt(false);
    img.src = meta.image;
  }, [meta.image]);

  const dims = compact ? "w-[210px] h-[315px]" : "w-[260px] h-[390px] sm:w-[288px] sm:h-[432px]";

  const handleInteract = () => {
    if (locked || flipped) return;
    onToggleFlip();
  };

  return (
    <div
      className={`${dims} mx-auto select-none ${locked || flipped ? "cursor-default" : "cursor-pointer"}`}
      style={{ perspective: 1400 }}
      onClick={handleInteract}
      role="button"
      tabIndex={locked || flipped ? -1 : 0}
      aria-label={locked ? "Role card closed" : flipped ? meta.title : "Tap to see your role"}
      onKeyDown={(e) => {
        if (locked || flipped) return;
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggleFlip();
        }
      }}
    >
      <motion.div
        className="relative w-full h-full"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
        style={{ transformStyle: "preserve-3d" }}
      >
        {/* CARD BACK */}
        <div
          className="absolute inset-0 bg-[#101216] border border-[#C9A24B]/65 p-3 shadow-[0_24px_60px_rgba(0,0,0,0.8)]"
          style={{ backfaceVisibility: "hidden" }}
        >
          <div className="w-full h-full border border-[#C9A24B]/35 relative flex flex-col items-center justify-between py-6 px-4 bg-[radial-gradient(circle_at_50%_45%,rgba(201,162,75,0.14),rgba(9,10,13,0.96)_72%)] overflow-hidden">
            {!locked && <div className="gold-shimmer absolute inset-0 pointer-events-none" />}
            <span className="font-display text-[10px] tracking-[0.26em] text-[#C9A24B]/80">
              {locked ? "Closed" : "Secret Role"}
            </span>

            <svg viewBox="0 0 120 120" className={`w-28 h-28 ${locked ? "opacity-45" : "opacity-90"}`} fill="none">
              <circle cx="60" cy="60" r="50" stroke="#C9A24B" strokeWidth="1" />
              <circle cx="60" cy="60" r="42" stroke="#C9A24B" strokeWidth="0.6" strokeDasharray="3 4" />
              <polygon points="60,16 74,60 60,104 46,60" stroke="#C9A24B" strokeWidth="1.1" />
              <path d="M60 28 V92 M34 52 H86" stroke="#8B1A1A" strokeWidth="1.4" />
              <circle cx="60" cy="60" r="6" fill="#8B1A1A" stroke="#C9A24B" strokeWidth="1" />
            </svg>

            <div className="text-center">
              <p className="font-editorial italic text-sm text-[#E5D6B7]/90">
                {locked ? "Already viewed" : "Tap once to reveal"}
              </p>
              <p className="font-display text-[9px] tracking-[0.22em] text-[#C9A24B]/65 mt-1">
                {locked ? "Locked" : "One Time Only"}
              </p>
            </div>
          </div>
        </div>

        {/* CARD FRONT — Secret Role Artwork & Title */}
        <div
          className="absolute inset-0 bg-[#101216] border border-[#C9A24B] p-2.5 shadow-[0_26px_70px_rgba(0,0,0,0.88)]"
          style={{
            backfaceVisibility: "hidden",
            transform: "rotateY(180deg)",
          }}
        >
          <div className="relative w-full h-full border border-[#C9A24B]/45 overflow-hidden bg-[#0B0C10]">
            {hasArt ? (
              <img
                src={meta.image}
                alt={meta.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className="w-full h-full flex flex-col items-center justify-center pb-14"
                style={{
                  background: `radial-gradient(ellipse at 50% 38%, ${meta.badgeColor}, #090A0D 75%)`,
                }}
              >
                <RoleEmblemSvg role={role} color={meta.accentColor} />
              </div>
            )}

            <div className="gold-shimmer absolute inset-0 pointer-events-none opacity-65" />

            {/* Subtle dark fade plate at bottom for razor-sharp serif typography */}
            <div className="absolute inset-x-0 bottom-0 pt-16 pb-4 px-3 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/92 to-transparent text-center">
              <span
                className="inline-block font-sans text-[9px] tracking-[0.22em] uppercase px-2 py-0.5 border mb-1.5"
                style={{
                  color: meta.accentColor,
                  borderColor: `${meta.accentColor}66`,
                  backgroundColor: "rgba(9,10,13,0.75)",
                }}
              >
                {meta.alignment}
              </span>
              <h3 className="font-display text-lg sm:text-xl font-bold text-[#F3E9D2] leading-tight">
                {meta.title}
              </h3>
              <p className="font-editorial italic text-xs sm:text-sm text-[#C9A24B] mt-0.5">
                {meta.subtitle}
              </p>
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
