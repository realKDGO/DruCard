import { HARD_MAX_PLAYERS, HISTORY_CAP, LEVELS, NAME_MAX, SHUFFLE_ATTEMPTS, STORAGE_KEY } from "../config";
import { freshTurn, initialState } from "./gameReducer";
import { nameKey, tidyName } from "./players";
import { normalizeQuestion } from "./questions";
import type { Condition, GameState, HistoryEntry, Level, Player, Question, Session, Settings, Stage } from "../types";

const STORAGE_VERSION = 1;
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const int = (v: unknown, min: number, max: number, def: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : def);
const STAGES: Stage[] = ["pick", "picked", "prep", "reveal", "resolve"];
const CONDS: Condition[] = ["solo", "group", "comparison", "majority", "wildcard"];

function players(raw: unknown): Player[] {
  const out: Player[] = [], ids = new Set<string>(), names = new Set<string>();
  for (const p of arr(raw)) {
    const r = rec(p), id = typeof r.id === "string" ? r.id.slice(0, 40) : "", name = tidyName(typeof r.name === "string" ? r.name : "").slice(0, NAME_MAX);
    if (!id || !name || ids.has(id) || names.has(nameKey(name))) continue;
    ids.add(id); names.add(nameKey(name)); out.push({ id, name });
    if (out.length >= HARD_MAX_PLAYERS) break;
  }
  return out;
}

function settings(raw: unknown): Settings {
  const r = rec(raw), d = initialState().settings;
  const levels = LEVELS.filter((l) => arr(r.levels).includes(l));
  return {
    sound: typeof r.sound === "boolean" ? r.sound : d.sound,
    motion: r.motion === "reduced" || r.motion === "full" || r.motion === "system" ? r.motion : d.motion,
    levels: levels.length ? levels : d.levels,
    avoidRepeat: r.avoidRepeat === true,
  };
}

function questions(raw: unknown): Question[] {
  const seen = new Set<string>(), out: Question[] = [];
  for (const q of arr(raw)) { const n = normalizeQuestion(q); if (n && !seen.has(n.id)) { seen.add(n.id); out.push(n); } }
  return out;
}

function session(raw: unknown, pl: Player[]): Session | null {
  const r = rec(raw);
  if (!raw || typeof raw !== "object" || typeof r.id !== "string") return null;
  const deck = questions(r.deck);
  const levels = LEVELS.filter((l) => arr(r.levels).includes(l));
  const t = rec(r.turn);
  let turn = freshTurn();
  const stage = STAGES.includes(t.stage as Stage) ? (t.stage as Stage) : "pick";
  const pid = typeof t.playerId === "string" && pl.some((p) => p.id === t.playerId) ? t.playerId : null;
  const card = t.card ? normalizeQuestion(t.card) : null;
  if (stage !== "pick" && pid) {
    if (stage === "resolve" && card) {
      const v = arr(t.votes);
      turn = { stage, playerId: pid, shufflesLeft: int(t.shufflesLeft, 0, SHUFFLE_ATTEMPTS, 0), card, votes: [int(v[0], 0, 99, 0), int(v[1], 0, 99, 0)] };
    } else if (stage !== "resolve") {
      turn = { stage, playerId: pid, shufflesLeft: int(t.shufflesLeft, 0, SHUFFLE_ATTEMPTS, SHUFFLE_ATTEMPTS), card: null, votes: [0, 0] };
    }
  }
  const total = Math.max(deck.length + (turn.card ? 1 : 0), int(r.total, 0, 100000, 0));
  const completed = r.status === "completed" || (deck.length === 0 && turn.stage === "pick");
  if (!total) return null;
  return {
    id: r.id.slice(0, 60), status: completed ? "completed" : "playing", cycle: int(r.cycle, 1, 10000, 1),
    levels: levels.length ? levels : [...LEVELS], deck, total, turnNo: int(r.turnNo, 1, 1000000, 1),
    lastPlayerId: typeof r.lastPlayerId === "string" && pl.some((p) => p.id === r.lastPlayerId) ? r.lastPlayerId : null, turn,
  };
}

function history(raw: unknown): HistoryEntry[] {
  const out: HistoryEntry[] = [];
  for (const h of arr(raw)) {
    const r = rec(h);
    if (typeof r.id !== "string" || typeof r.playerName !== "string" || typeof r.question !== "string" || typeof r.questionId !== "string") continue;
    if (!LEVELS.includes(r.level as Level) || !CONDS.includes(r.condition as Condition) || (r.status !== "answered" && r.status !== "skipped")) continue;
    const entry: HistoryEntry = {
      id: r.id.slice(0, 60), turn: int(r.turn, 1, 1000000, 1), cycle: int(r.cycle, 1, 10000, 1),
      playerId: typeof r.playerId === "string" ? r.playerId.slice(0, 40) : "", playerName: r.playerName.slice(0, NAME_MAX), questionId: r.questionId.slice(0, 40),
      question: r.question.slice(0, 300), level: r.level as Level, condition: r.condition as Condition, status: r.status,
      at: typeof r.at === "number" && Number.isFinite(r.at) ? r.at : 0,
    };
    if (typeof r.outcome === "string" && r.outcome) entry.outcome = r.outcome.slice(0, 80);
    out.push(entry);
  }
  return out.slice(-HISTORY_CAP);
}

/** Turns anything found in storage into a valid GameState. Never throws. */
export function sanitizeState(raw: unknown): GameState {
  const r = rec(raw);
  if (r.v !== STORAGE_VERSION) return initialState();
  const pl = players(r.players);
  const local = rec(r.local), edits: Record<string, Question> = {};
  for (const [k, v] of Object.entries(rec(local.edits))) { const q = normalizeQuestion(v); if (q && q.id === k) edits[k] = q; }
  return {
    players: pl,
    settings: settings(r.settings),
    local: { custom: questions(local.custom), edits, deleted: arr(local.deleted).filter((d): d is string => typeof d === "string").slice(0, 2000) },
    session: session(r.session, pl),
    history: history(r.history),
  };
}

export function loadState(storage: Pick<Storage, "getItem"> | undefined = safeStorage()): GameState {
  try {
    const text = storage?.getItem(STORAGE_KEY);
    return text ? sanitizeState(JSON.parse(text)) : initialState();
  } catch { return initialState(); }
}

export function saveState(state: GameState, storage: Pick<Storage, "setItem"> | undefined = safeStorage()): boolean {
  try { storage?.setItem(STORAGE_KEY, JSON.stringify({ v: STORAGE_VERSION, ...state })); return true; } catch { return false; }
}

export function clearSaved(storage: Pick<Storage, "removeItem"> | undefined = safeStorage()) {
  try { storage?.removeItem(STORAGE_KEY); } catch { /* ignore */ }
}

function safeStorage(): Storage | undefined {
  try { return typeof localStorage === "undefined" ? undefined : localStorage; } catch { return undefined; }
}
