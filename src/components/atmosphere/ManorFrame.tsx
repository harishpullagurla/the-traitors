"use client";

import type { ReactNode } from "react";

interface ManorFrameProps {
  children: ReactNode;
  className?: string;
  accent?: "gold" | "emerald" | "crimson";
}

const ACCENT_BORDER = {
  gold: "border-[#C9A24B]/35",
  emerald: "border-[#2F8F6D]/45",
  crimson: "border-[#8B1A1A]/65",
};

const ACCENT_CORNER = {
  gold: "#C9A24B",
  emerald: "#2F8F6D",
  crimson: "#A83232",
};

const INNER_CLASS_RE =
  /^(?:(?:sm|md|lg|xl):)?(?:p|px|py|pt|pb|pl|pr|space-x|space-y|gap|gap-x|gap-y|flex|flex-col|flex-row|items|justify|text|grid|grid-cols)-|^(?:(?:sm|md|lg|xl):)?(?:flex|grid)$/;

function splitClasses(raw: string): { outer: string; inner: string } {
  const outer: string[] = [];
  const inner: string[] = [];
  for (const token of raw.split(/\s+/).filter(Boolean)) {
    if (INNER_CLASS_RE.test(token)) {
      inner.push(token);
    } else {
      outer.push(token);
    }
  }
  return { outer: outer.join(" "), inner: inner.join(" ") };
}

export function ManorFrame({
  children,
  className = "",
  accent = "gold",
}: ManorFrameProps) {
  const stroke = ACCENT_CORNER[accent];
  const { outer, inner } = splitClasses(className);

  return (
    <div
      className={`relative bg-[#14161B]/92 border ${ACCENT_BORDER[accent]} shadow-[0_18px_50px_rgba(0,0,0,0.72)] ${outer}`}
    >
      {/* Inner hairline border */}
      <div
        className="pointer-events-none absolute inset-[5px] border border-[#C9A24B]/12"
        aria-hidden="true"
      />
      {/* Corner filigree flourishes */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-px -left-px w-4 h-4"
        viewBox="0 0 16 16"
        fill="none"
      >
        <path d="M1 15V1H15" stroke={stroke} strokeWidth="1.2" />
        <path d="M4 9V4H9" stroke={stroke} strokeWidth="0.6" opacity="0.65" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -top-px -right-px w-4 h-4"
        viewBox="0 0 16 16"
        fill="none"
      >
        <path d="M15 15V1H1" stroke={stroke} strokeWidth="1.2" />
        <path d="M12 9V4H7" stroke={stroke} strokeWidth="0.6" opacity="0.65" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-px -left-px w-4 h-4"
        viewBox="0 0 16 16"
        fill="none"
      >
        <path d="M1 1V15H15" stroke={stroke} strokeWidth="1.2" />
        <path d="M4 7V12H9" stroke={stroke} strokeWidth="0.6" opacity="0.65" />
      </svg>
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-px -right-px w-4 h-4"
        viewBox="0 0 16 16"
        fill="none"
      >
        <path d="M15 1V15H1" stroke={stroke} strokeWidth="1.2" />
        <path d="M12 7V12H7" stroke={stroke} strokeWidth="0.6" opacity="0.65" />
      </svg>
      <div className={`relative z-10 h-full ${inner}`}>{children}</div>
    </div>
  );
}
