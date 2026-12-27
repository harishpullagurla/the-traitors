export type Role = "GOD" | "TRAITOR" | "SHIELD" | "DAGGER" | "INNOCENT";

export type GamePhase =
  | "LOBBY"
  | "ROLE_REVEAL"
  | "NIGHT_EYES_CLOSED"
  | "NIGHT_TRAITORS"
  | "NIGHT_SHIELD"
  | "NIGHT_DAGGER"
  | "MORNING_LETTERS"
  | "MORNING_NEWS"
  | "DAY_DISCUSSION"
  | "DAY_VOTING"
  | "BANISHMENT_REVEAL"
  | "GAME_OVER";

export type WinnerTeam = "INNOCENTS" | "TRAITORS";

export type EliminationReason = "TRAITORS" | "DAGGER" | "BANISHED";

export interface RoomSettings {
  traitorCount: number;
  discussionSeconds: number;
  revealDayVotesLive: boolean;
}

export interface PlayerPublic {
  id: string;
  name: string;
  isHost: boolean;
  isGod: boolean;
  isAlive: boolean;
  isConnected: boolean;
  isReady: boolean;
  revealedRole?: Role;
  eliminatedRound?: number;
  eliminatedReason?: EliminationReason;
}

export interface MorningNewsReport {
  round: number;
  outcome: "DAGGER_KILL" | "TRAITOR_KILL" | "SAVED_BY_SHIELD" | "NO_KILL";
  editionNumber: string;
  headline: string;
  subheadline: string;
  body: string;
  killedPlayer?: {
    id: string;
    name: string;
  };
  issuedAt: number;
}

export interface PrivateMorningLetter {
  eligible: boolean;
  isEliminated: boolean;
  opened: boolean;
  recipientName: string;
  message: string;
}

export interface GodMorningLettersSnapshot {
  outcome: MorningNewsReport["outcome"];
  summary: string;
  killedPlayerName?: string;
  killedBy?: "DAGGER" | "TRAITORS";
  openedPlayerIds: string[];
  eligiblePlayers: Array<{ id: string; name: string; opened: boolean }>;
}

export interface VoteTallyEntry {
  targetId: string;
  targetName: string;
  count: number;
  voters?: string[];
}

export interface BanishmentReport {
  round: number;
  outcome: "BANISHED" | "NO_BANISHMENT";
  banishedPlayer?: {
    id: string;
    name: string;
  };
  voteTally: VoteTallyEntry[];
  voteDetails: Array<{ voterName: string; targetName: string | null }>;
  skipCount: number;
  prompt: string;
  confirmed: boolean;
}

export interface GodNightSnapshot {
  traitorVotes: Record<string, string>;
  traitorVoteSummary: VoteTallyEntry[];
  traitorTiedTargets: string[];
  traitorChosenTargetId: string | null;
  aliveTraitorCount: number;
  traitorVotesCount: number;
  shieldHolderAlive: boolean;
  shieldHolderName: string | null;
  shieldTargetId: string | null;
  daggerHolderAlive: boolean;
  daggerHolderName: string | null;
  daggerTargetId: string | null;
  daggerPassed: boolean;
  daggerSubmitted: boolean;
  allRoles: Record<string, Role>;
}

export interface DayTimerState {
  endsAt: number | null;
  pausedRemainingMs: number | null;
  isRunning: boolean;
}

export interface DayVotingView {
  myVoteTargetId: string | null;
  myVoteSkipped: boolean;
  submittedCount: number;
  totalEligible: number;
  liveTally?: VoteTallyEntry[];
  skipCount?: number;
  tiedTargetIds: string[];
}

export interface ClientRoomState {
  code: string;
  phase: GamePhase;
  round: number;
  settings: RoomSettings;
  hostId: string;
  me: {
    id: string;
    name: string;
    isHost: boolean;
    isAlive: boolean;
    isReady: boolean;
    role: Role | null;
  };
  players: PlayerPublic[];
  counts: {
    total: number;
    aliveNonGod: number;
    readyCount: number;
    totalNeedsReady: number;
    eliminatedCount: number;
  };
  fellowTraitors?: Array<{ id: string; name: string; isAlive: boolean }>;
  traitorVoteStatus?: {
    submittedCount: number;
    totalAliveTraitors: number;
    myVoteTargetId: string | null;
    isTied: boolean;
    liveVotes: Array<{
      traitorId: string;
      traitorName: string;
      targetId: string | null;
      targetName: string | null;
    }>;
  };
  shieldStatus?: {
    myTargetId: string | null;
    submitted: boolean;
  };
  daggerStatus?: {
    myTargetId: string | null;
    passed: boolean;
    submitted: boolean;
  };
  godNight?: GodNightSnapshot;
  privateLetter?: PrivateMorningLetter;
  godMorningLetters?: GodMorningLettersSnapshot;
  morningNews: MorningNewsReport | null;
  dayTimer: DayTimerState;
  dayVoting: DayVotingView;
  banishmentReport: BanishmentReport | null;
  winner: WinnerTeam | null;
  winReason: string | null;
  newsArchive: MorningNewsReport[];
}

export interface SessionCredentials {
  roomCode: string;
  playerId: string;
  sessionToken: string;
  playerName: string;
}

export interface AckResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

export interface CreateRoomPayload {
  name: string;
}

export interface JoinRoomPayload {
  roomCode: string;
  name: string;
}

export interface RejoinRoomPayload {
  roomCode: string;
  playerId: string;
  sessionToken: string;
}

export interface ClientToServerEvents {
  "room:create": (
    payload: CreateRoomPayload,
    cb: (res: AckResult<SessionCredentials>) => void
  ) => void;
  "room:join": (
    payload: JoinRoomPayload,
    cb: (res: AckResult<SessionCredentials>) => void
  ) => void;
  "room:rejoin": (
    payload: RejoinRoomPayload,
    cb: (res: AckResult<{ code: string }>) => void
  ) => void;
  "lobby:updateSettings": (
    payload: Partial<RoomSettings>,
    cb?: (res: AckResult) => void
  ) => void;
  "lobby:kickPlayer": (
    payload: { targetId: string },
    cb?: (res: AckResult) => void
  ) => void;
  "lobby:startGame": (cb?: (res: AckResult) => void) => void;
  "role:ready": (cb?: (res: AckResult) => void) => void;
  "god:advancePhase": (
    payload?: { targetPhase?: GamePhase; tieBreakTargetId?: string },
    cb?: (res: AckResult) => void
  ) => void;
  "god:resolveNight": (
    payload?: { tieBreakTargetId?: string },
    cb?: (res: AckResult) => void
  ) => void;
  "morning:openLetter": (cb?: (res: AckResult) => void) => void;
  "god:declareVerdict": (cb?: (res: AckResult) => void) => void;
  "god:confirmBanishment": (cb?: (res: AckResult) => void) => void;
  "night:traitorVote": (
    payload: { targetId: string },
    cb?: (res: AckResult) => void
  ) => void;
  "night:shieldProtect": (
    payload: { targetId: string },
    cb?: (res: AckResult) => void
  ) => void;
  "night:daggerStrike": (
    payload: { targetId: string | null; pass?: boolean },
    cb?: (res: AckResult) => void
  ) => void;
  "god:timerControl": (
    payload: {
      action: "start" | "pause" | "resume" | "add30" | "set";
      seconds?: number;
    },
    cb?: (res: AckResult) => void
  ) => void;
  "day:vote": (
    payload: { targetId: string | null; skip?: boolean },
    cb?: (res: AckResult) => void
  ) => void;
  "god:closeVoting": (
    payload?: { tieBreakTargetId?: string | null },
    cb?: (res: AckResult) => void
  ) => void;
  "game:playAgain": (cb?: (res: AckResult) => void) => void;
}

export interface ServerToClientEvents {
  "room:state": (state: ClientRoomState) => void;
  "room:kicked": (payload: { reason: string }) => void;
  "room:toast": (payload: {
    message: string;
    tone: "gold" | "crimson" | "emerald";
  }) => void;
}
