export type Level = "unfiltered" | "exposed" | "no-filter";
export type Condition = "solo" | "group" | "comparison" | "majority" | "wildcard";

export interface Question {
  id: string;
  question: string;
  level: Level;
  condition: Condition;
  instruction?: string;
  /** Only used by "majority" cards. Defaults to Yes / No. */
  options?: [string, string];
  enabled: boolean;
}

export interface Player { id: string; name: string }

/** pick → picked → prep → reveal → resolve → (next turn: pick) */
export type Stage = "pick" | "picked" | "prep" | "reveal" | "resolve";

export interface Turn {
  stage: Stage;
  playerId: string | null;
  shufflesLeft: number;
  /** The revealed card. Always null until the card has been flipped. */
  card: Question | null;
  /** Vote tally for majority cards. */
  votes: [number, number];
}

export interface Session {
  id: string;
  status: "playing" | "completed";
  cycle: number;
  levels: Level[];
  /** Remaining (unrevealed) cards. Index 0 is the top card. */
  deck: Question[];
  total: number;
  turnNo: number;
  lastPlayerId: string | null;
  turn: Turn;
}

export type TurnStatus = "answered" | "skipped";

export interface HistoryEntry {
  id: string;
  turn: number;
  cycle: number;
  playerId: string;
  playerName: string;
  questionId: string;
  question: string;
  level: Level;
  condition: Condition;
  status: TurnStatus;
  outcome?: string;
  at: number;
}

export type MotionPref = "system" | "reduced" | "full";

export interface Settings {
  sound: boolean;
  motion: MotionPref;
  levels: Level[];
  avoidRepeat: boolean;
}

export interface LocalQuestions {
  custom: Question[];
  edits: Record<string, Question>;
  deleted: string[];
}

export interface GameState {
  players: Player[];
  settings: Settings;
  local: LocalQuestions;
  session: Session | null;
  history: HistoryEntry[];
}

export interface RemoteConfig {
  minPlayers?: number;
  maxPlayers?: number;
  levels?: Partial<Record<Level, boolean>>;
  conditions?: Partial<Record<Condition, boolean>>;
}
