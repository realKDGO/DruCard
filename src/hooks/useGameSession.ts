import { buildDeck } from "../lib/deck";
import { neighbourOf } from "../lib/deck";
import { currentPlayer } from "../lib/gameReducer";
import { newId } from "../lib/random";
import { sfx } from "../lib/sound";
import { useGame } from "../state/GameContext";
import type { TurnStatus } from "../types";

declare global { interface Window { dealtTrack?: (type: string, extra?: Record<string, string>) => void } }

export function useGameSession() {
  const g = useGame();
  const { state, dispatch, eligible, activeLevels, limits, notify } = g;
  const { session, players } = state;
  const sound = state.settings.sound;
  const turn = session?.turn ?? null;
  const player = currentPlayer(state);
  const card = turn?.card ?? null;
  const partner = card?.condition === "comparison" ? neighbourOf(players, turn?.playerId ?? null) : null;

  return {
    session, turn, stage: turn?.stage ?? null, player, partner, card,
    status: session?.status ?? null,
    hasGame: !!session,
    startGame(): boolean {
      if (players.length < limits.min || players.length > limits.max || !eligible.length) return false;
      dispatch({ type: "START_GAME", sessionId: newId("s"), deck: buildDeck(eligible), levels: activeLevels, min: limits.min, max: limits.max });
      return true;
    },
    endGame: () => dispatch({ type: "END_SESSION" }),
    goToPrep: () => dispatch({ type: "GO_PREP" }),
    goToReveal: () => dispatch({ type: "GO_REVEAL" }),
    flip() { sfx.flip(sound); dispatch({ type: "FLIP" }); },
    vote: (index: 0 | 1, delta: 1 | -1) => dispatch({ type: "VOTE", index, delta }),
    /** Records the result in the history and moves on to the next player selector. */
    resolve(status: TurnStatus) {
      if (!card || turn?.stage !== "resolve") return;
      dispatch({ type: "RESOLVE", status, at: Date.now(), entryId: newId("h") });
      sfx.confirm(sound);
      notify(status === "answered" ? "Marked as answered" : "Marked as skipped");
      window.dealtTrack?.("turn", { level: card.level, condition: card.condition });
    },
  };
}
