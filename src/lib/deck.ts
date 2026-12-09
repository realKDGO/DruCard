import { shuffle, type Uint32Source, cryptoUint32 } from "./random";
import type { Player, Question } from "../types";

/** Builds a freshly shuffled deck. Questions are copied, so later content edits never change a running deck. */
export function buildDeck(questions: Question[], source: Uint32Source = cryptoUint32): Question[] {
  const unique = new Map<string, Question>();
  for (const q of questions) if (!unique.has(q.id)) unique.set(q.id, { ...q });
  return shuffle([...unique.values()], source);
}

/** True when `next` holds exactly the same cards as `prev` (any order). Guards against lost or duplicated cards. */
export function isPermutation(prev: Question[], next: Question[]): boolean {
  if (prev.length !== next.length) return false;
  const counts = new Map<string, number>();
  for (const q of prev) counts.set(q.id, (counts.get(q.id) ?? 0) + 1);
  for (const q of next) {
    const c = counts.get(q.id);
    if (!c) return false;
    counts.set(q.id, c - 1);
  }
  return true;
}

export const sameOrder = (a: Question[], b: Question[]) => a.length === b.length && a.every((q, i) => q.id === b[i].id);

/** The player whose turn comes next in seating order. Used for comparison cards. */
export function neighbourOf(players: Player[], playerId: string | null): Player | null {
  if (players.length < 2 || !playerId) return null;
  const i = players.findIndex((p) => p.id === playerId);
  return i < 0 ? null : players[(i + 1) % players.length];
}
