export function FiligreeDivider({
  tone = "gold",
  className = "",
}: {
  tone?: "gold" | "ink" | "crimson";
  className?: string;
}) {
  const color =
    tone === "ink" ? "#4A3A28" : tone === "crimson" ? "#8B1A1A" : "#C9A24B";

  return (
    <div
      className={`flex items-center justify-center gap-3 w-full ${className}`}
      aria-hidden="true"
    >
      <div
        className="h-px flex-1"
        style={{
          background: `linear-gradient(90deg, transparent, ${color}80)`,
        }}
      />
      <svg width="20" height="12" viewBox="0 0 20 12" fill="none">
        <path
          d="M10 1L14.5 6L10 11L5.5 6L10 1Z"
          stroke={color}
          strokeWidth="0.9"
        />
        <circle cx="10" cy="6" r="1.4" fill={color} />
      </svg>
      <div
        className="h-px flex-1"
        style={{
          background: `linear-gradient(90deg, ${color}80, transparent)`,
        }}
      />
    </div>
  );
}
