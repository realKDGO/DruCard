import { SHUFFLE_ATTEMPTS } from "../config";
import { buildDeck } from "../lib/deck";
import { deckProgress } from "../lib/gameReducer";
import { shuffle } from "../lib/random";
import { useGame } from "../state/GameContext";

export function useQuestionDeck() {
  const { state, dispatch, eligible } = useGame();
  const session = state.session;
  const deck = session?.deck ?? [];
  const turn = session?.turn;
  const inPrep = turn?.stage === "prep";
  return {
    remaining: deck.length,
    total: session?.total ?? 0,
    progress: session ? deckProgress(session) : { revealed: 0, total: 0 },
    shufflesLeft: turn?.shufflesLeft ?? SHUFFLE_ATTEMPTS,
    canShuffle: inPrep && (turn?.shufflesLeft ?? 0) > 0 && deck.length > 1,
    eligibleCount: eligible.length,
    /** Truly reorders the remaining cards. Returns false if the shuffle was refused. */
    shuffle(): boolean {
      if (!session || !inPrep || (turn?.shufflesLeft ?? 0) < 1 || deck.length < 2) return false;
      dispatch({ type: "SHUFFLE", deck: shuffle(deck) });
      return true;
    },
    startNewCycle() {
      if (eligible.length) dispatch({ type: "NEW_CYCLE", deck: buildDeck(eligible) });
    },
  };
}
