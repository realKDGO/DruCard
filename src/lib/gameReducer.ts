import { LEVELS, SHUFFLE_ATTEMPTS } from "../config";
import { isPermutation } from "./deck";
import { tidyName, validateName } from "./players";
import { normalizeQuestion, optionsFor } from "./questions";
import type { GameState, HistoryEntry, Level, Player, Question, Session, Settings, Turn, TurnStatus } from "../types";

export const defaultSettings = (): Settings => ({ sound: true, motion: "system", levels: [...LEVELS], avoidRepeat: false });

export const initialState = (): GameState => ({
  players: [],
  settings: defaultSettings(),
  local: { custom: [], edits: {}, deleted: [] },
  session: null,
  history: [],
});

export const freshTurn = (): Turn => ({ stage: "pick", playerId: null, shufflesLeft: SHUFFLE_ATTEMPTS, card: null, votes: [0, 0] });

export type Action =
  | { type: "ADD_PLAYER"; id: string; name: string; max: number }
  | { type: "RENAME_PLAYER"; id: string; name: string; max: number }
  | { type: "REMOVE_PLAYER"; id: string }
  | { type: "MOVE_PLAYER"; from: number; to: number }
  | { type: "SET_SETTINGS"; patch: Partial<Settings> }
  | { type: "START_GAME"; sessionId: string; deck: Question[]; levels: Level[]; min: number; max: number }
  | { type: "PICK_PLAYER"; playerId: string }
  | { type: "GO_PREP" }
  | { type: "SHUFFLE"; deck: Question[] }
  | { type: "GO_REVEAL" }
  | { type: "FLIP" }
  | { type: "VOTE"; index: 0 | 1; delta: 1 | -1 }
  | { type: "RESOLVE"; status: TurnStatus; at: number; entryId: string }
  | { type: "NEW_CYCLE"; deck: Question[] }
  | { type: "END_SESSION" }
  | { type: "CLEAR_HISTORY" }
  | { type: "ADD_CUSTOM"; q: Question }
  | { type: "UPDATE_QUESTION"; q: Question }
  | { type: "DELETE_QUESTION"; id: string }
  | { type: "RESTORE_QUESTION"; id: string }
  | { type: "RESET_ALL" };

/** Players who may be drawn this turn. Everyone is eligible unless "avoid repeat" is on. */
export function eligiblePlayers(players: Player[], session: Session | null, avoidRepeat: boolean): Player[] {
  if (avoidRepeat && players.length > 1 && session?.lastPlayerId) {
    const rest = players.filter((p) => p.id !== session.lastPlayerId);
    if (rest.length) return rest;
  }
  return players;
}

export const deckProgress = (s: Session) => ({ revealed: s.total - s.deck.length, total: s.total });

export const currentPlayer = (state: GameState): Player | null =>
  state.players.find((p) => p.id === state.session?.turn.playerId) ?? null;

const withTurn = (state: GameState, turn: Turn, extra: Partial<Session> = {}): GameState =>
  state.session ? { ...state, session: { ...state.session, ...extra, turn } } : state;

export function gameReducer(state: GameState, action: Action): GameState {
  const session = state.session;
  const turn = session?.turn;

  switch (action.type) {
    // ----- players (locked while a game exists) -----
    case "ADD_PLAYER": {
      if (session || validateName(action.name, state.players, action.max)) return state;
      return { ...state, players: [...state.players, { id: action.id, name: tidyName(action.name) }] };
    }
    case "RENAME_PLAYER": {
      if (session || validateName(action.name, state.players, action.max, action.id)) return state;
      return { ...state, players: state.players.map((p) => (p.id === action.id ? { ...p, name: tidyName(action.name) } : p)) };
    }
    case "REMOVE_PLAYER":
      return session ? state : { ...state, players: state.players.filter((p) => p.id !== action.id) };
    case "MOVE_PLAYER": {
      const { from, to } = action, n = state.players.length;
      if (session || from === to || from < 0 || to < 0 || from >= n || to >= n) return state;
      const next = state.players.slice();
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return { ...state, players: next };
    }

    case "SET_SETTINGS": {
      const settings = { ...state.settings, ...action.patch };
      settings.levels = LEVELS.filter((l) => settings.levels.includes(l));
      if (!settings.levels.length) return state; // at least one level must stay selected
      return { ...state, settings };
    }

    // ----- game flow -----
    case "START_GAME": {
      const n = state.players.length;
      if (n < action.min || n > action.max || !action.deck.length) return state;
      const next: Session = {
        id: action.sessionId, status: "playing", cycle: 1, levels: action.levels,
        deck: action.deck, total: action.deck.length, turnNo: 1, lastPlayerId: null, turn: freshTurn(),
      };
      return { ...state, session: next, history: [] };
    }

    case "PICK_PLAYER": {
      if (!session || session.status !== "playing" || turn?.stage !== "pick") return state;
      const allowed = eligiblePlayers(state.players, session, state.settings.avoidRepeat);
      if (!allowed.some((p) => p.id === action.playerId)) return state;
      return withTurn(state, { ...freshTurn(), stage: "picked", playerId: action.playerId });
    }

    case "GO_PREP":
      return turn?.stage === "picked" ? withTurn(state, { ...turn, stage: "prep" }) : state;

    case "SHUFFLE": {
      if (!session || turn?.stage !== "prep" || turn.shufflesLeft < 1 || session.deck.length < 2) return state;
      if (!isPermutation(session.deck, action.deck)) return state; // never lose, add or duplicate a card
      return withTurn(state, { ...turn, shufflesLeft: turn.shufflesLeft - 1 }, { deck: action.deck });
    }

    case "GO_REVEAL":
      return turn?.stage === "prep" && session && session.deck.length > 0 ? withTurn(state, { ...turn, stage: "reveal" }) : state;

    case "FLIP": {
      if (!session || turn?.stage !== "reveal" || !session.deck.length) return state;
      const [top, ...rest] = session.deck; // the revealed card is always the first card of the deck
      return withTurn(state, { ...turn, stage: "resolve", card: top, votes: [0, 0] }, { deck: rest });
    }

    case "VOTE": {
      if (!turn || turn.stage !== "resolve" || turn.card?.condition !== "majority") return state;
      const votes: [number, number] = [turn.votes[0], turn.votes[1]];
      votes[action.index] += action.delta;
      if (votes[action.index] < 0 || votes[0] + votes[1] > state.players.length) return state;
      return withTurn(state, { ...turn, votes });
    }

    case "RESOLVE": {
      if (!session || !turn || turn.stage !== "resolve" || !turn.card || !turn.playerId) return state;
      const player = state.players.find((p) => p.id === turn.playerId);
      if (!player) return state;
      const q = turn.card;
      const [a, b] = optionsFor(q);
      const entry: HistoryEntry = {
        id: action.entryId, turn: session.turnNo, cycle: session.cycle, playerId: player.id, playerName: player.name,
        questionId: q.id, question: q.question, level: q.level, condition: q.condition, status: action.status, at: action.at,
      };
      if (q.condition === "majority" && turn.votes[0] + turn.votes[1] > 0) entry.outcome = `${a} ${turn.votes[0]} – ${b} ${turn.votes[1]}`;
      const done = session.deck.length === 0;
      return {
        ...state,
        history: [...state.history, entry],
        session: { ...session, status: done ? "completed" : "playing", turnNo: session.turnNo + 1, lastPlayerId: player.id, turn: freshTurn() },
      };
    }

    case "NEW_CYCLE": {
      if (!session || session.status !== "completed" || !action.deck.length) return state;
      return { ...state, session: { ...session, status: "playing", cycle: session.cycle + 1, deck: action.deck, total: action.deck.length, lastPlayerId: null, turn: freshTurn() } };
    }

    case "END_SESSION":
      return { ...state, session: null };
    case "CLEAR_HISTORY":
      return { ...state, history: [] };

    // ----- this device's question edits (never touch a running deck) -----
    case "ADD_CUSTOM": {
      const q = normalizeQuestion(action.q);
      if (!q || state.local.custom.some((c) => c.id === q.id)) return state;
      return { ...state, local: { ...state.local, custom: [...state.local.custom, q] } };
    }
    case "UPDATE_QUESTION": {
      const q = normalizeQuestion(action.q);
      if (!q) return state;
      if (state.local.custom.some((c) => c.id === q.id))
        return { ...state, local: { ...state.local, custom: state.local.custom.map((c) => (c.id === q.id ? q : c)) } };
      return { ...state, local: { ...state.local, edits: { ...state.local.edits, [q.id]: q } } };
    }
    case "DELETE_QUESTION": {
      const { custom, edits, deleted } = state.local;
      if (custom.some((c) => c.id === action.id)) return { ...state, local: { custom: custom.filter((c) => c.id !== action.id), edits, deleted } };
      const rest = { ...edits };
      delete rest[action.id];
      return { ...state, local: { custom, edits: rest, deleted: deleted.includes(action.id) ? deleted : [...deleted, action.id] } };
    }
    case "RESTORE_QUESTION": {
      const rest = { ...state.local.edits };
      delete rest[action.id];
      return { ...state, local: { ...state.local, edits: rest, deleted: state.local.deleted.filter((d) => d !== action.id) } };
    }

    case "RESET_ALL":
      return initialState();
    default:
      return state;
  }
}

