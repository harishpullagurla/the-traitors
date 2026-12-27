"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ManorButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "gold" | "crimson" | "emerald" | "ghost";
  size?: "sm" | "md" | "lg";
  children: ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES = {
  gold: "bg-[#C9A24B] text-[#090A0D] hover:bg-[#D8B460] border border-[#E4C77B]/70 shadow-[0_6px_24px_rgba(201,162,75,0.22)]",
  crimson:
    "bg-[#8B1A1A] text-[#F5EFE2] hover:bg-[#A32222] border border-[#C9A24B]/35 shadow-[0_6px_24px_rgba(139,26,26,0.34)]",
  emerald:
    "bg-[#0F3D2E] text-[#EFE7D8] hover:bg-[#16523E] border border-[#2F8F6D]/60 shadow-[0_6px_24px_rgba(15,61,46,0.45)]",
  ghost:
    "bg-[#14161B]/80 text-[#E5D6B7] hover:bg-[#1D2028] hover:text-[#F5EFE2] border border-[#C9A24B]/40",
};

const SIZE_CLASSES = {
  sm: "px-3.5 py-2 text-[11px] min-h-[38px]",
  md: "px-5 py-3 text-xs min-h-[44px]",
  lg: "px-7 py-3.5 text-xs sm:text-sm min-h-[50px]",
};

export function ManorButton({
  variant = "gold",
  size = "md",
  fullWidth = false,
  className = "",
  children,
  disabled,
  ...props
}: ManorButtonProps) {
  return (
    <button
      disabled={disabled}
      className={`chamfer-sm font-display font-semibold tracking-[0.16em] inline-flex items-center justify-center gap-2 transition-all duration-200 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed active:scale-[0.99] ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
