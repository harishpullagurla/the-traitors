import type { GamePhase, Role } from "./types";

export interface RoleMetadata {
  role: Role;
  title: string;
  subtitle: string;
  alignment: "INNOCENT" | "TRAITOR" | "MODERATOR";
  image: string;
  accentColor: string;
  badgeColor: string;
  summary: string;
  nightInstruction: string;
}

export const ROLE_META: Record<Role, RoleMetadata> = {
  GOD: {
    role: "GOD",
    title: "God (Moderator)",
    subtitle: "Runs the Game",
    alignment: "MODERATOR",
    image: "/images/role-god.png",
    accentColor: "#C9A24B",
    badgeColor: "rgba(201, 162, 75, 0.16)",
    summary: "Guide each step of the night and day. Call out the results.",
    nightInstruction: "Call Shield and Dagger every night, even if they are out.",
  },
  TRAITOR: {
    role: "TRAITOR",
    title: "Traitor",
    subtitle: "Kill at Night",
    alignment: "TRAITOR",
    image: "/images/role-traitor.png",
    accentColor: "#2F8F6D",
    badgeColor: "rgba(15, 61, 46, 0.5)",
    summary: "Act innocent by day. Vote at night to eliminate one player.",
    nightInstruction: "Pick one player to kill tonight.",
  },
  SHIELD: {
    role: "SHIELD",
    title: "Shield",
    subtitle: "Save One Player",
    alignment: "INNOCENT",
    image: "/images/role-shield.png",
    accentColor: "#C9A24B",
    badgeColor: "rgba(201, 162, 75, 0.18)",
    summary: "Each night, protect one player from being killed. You can save yourself.",
    nightInstruction: "Pick one player to protect tonight.",
  },
  DAGGER: {
    role: "DAGGER",
    title: "Dagger",
    subtitle: "Strike a Traitor",
    alignment: "INNOCENT",
    image: "/images/role-dagger.png",
    accentColor: "#A83232",
    badgeColor: "rgba(139, 26, 26, 0.35)",
    summary: "If you pick a Traitor, they die. If you pick an Innocent, nothing happens.",
    nightInstruction: "Pick a suspected Traitor, or skip.",
  },
  INNOCENT: {
    role: "INNOCENT",
    title: "Innocent",
    subtitle: "Find the Traitors",
    alignment: "INNOCENT",
    image: "/images/role-innocent.png",
    accentColor: "#C9A24B",
    badgeColor: "rgba(201, 162, 75, 0.1)",
    summary: "Survive the night and vote out the Traitors at the Round Table.",
    nightInstruction: "Keep your eyes closed until morning.",
  },
};

export const PHASE_LABELS: Record<GamePhase, string> = {
  LOBBY: "Lobby",
  ROLE_REVEAL: "Your Role",
  NIGHT_EYES_CLOSED: "Night",
  NIGHT_TRAITORS: "Traitors",
  NIGHT_SHIELD: "Shield",
  NIGHT_DAGGER: "Dagger",
  MORNING_LETTERS: "Morning Letters",
  MORNING_NEWS: "Morning News",
  DAY_DISCUSSION: "Round Table",
  DAY_VOTING: "Voting",
  BANISHMENT_REVEAL: "Vote Result",
  GAME_OVER: "Game Over",
};

export const DISCUSSION_PRESETS = [
  { label: "1 Min", seconds: 60 },
  { label: "2 Min", seconds: 120 },
  { label: "3 Min", seconds: 180 },
  { label: "5 Min", seconds: 300 },
];

export const ROOM_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function computeMinPlayersForTraitors(traitorCount: number): number {
  // Needs: 1 God + m Traitors + 1 Shield + 1 Dagger = m + 3
  // Also Innocents must strictly outnumber Traitors on Turn 1:
  // (total - 1 - m) > m  =>  total >= 2m + 2
  return Math.max(traitorCount + 3, 2 * traitorCount + 2);
}

export function computeMaxTraitorsForPlayers(totalPlayers: number): number {
  if (totalPlayers < 4) return 1;
  // m <= total - 3 AND 2m + 2 <= total => m <= floor((total - 2) / 2)
  const byShieldDagger = totalPlayers - 3;
  const byMajority = Math.floor((totalPlayers - 2) / 2);
  return Math.max(1, Math.min(byShieldDagger, byMajority));
}
