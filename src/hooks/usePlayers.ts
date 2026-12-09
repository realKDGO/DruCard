import { useGame } from "../state/GameContext";
import { newId } from "../lib/random";
import { validateName } from "../lib/players";

export function usePlayers() {
  const { state, dispatch, limits, eligible } = useGame();
  const { players, session } = state;
  const locked = !!session;
  return {
    players, limits, locked,
    count: players.length,
    canStart: players.length >= limits.min && players.length <= limits.max && eligible.length > 0,
    /** Returns an error message, or null when the name was added. */
    add(name: string): string | null {
      const err = validateName(name, players, limits.max);
      if (err || locked) return err ?? "Finish or end the current game first.";
      dispatch({ type: "ADD_PLAYER", id: newId("p"), name, max: limits.max });
      return null;
    },
    rename(id: string, name: string): string | null {
      const err = validateName(name, players, limits.max, id);
      if (err || locked) return err ?? "Finish or end the current game first.";
      dispatch({ type: "RENAME_PLAYER", id, name, max: limits.max });
      return null;
    },
    remove: (id: string) => dispatch({ type: "REMOVE_PLAYER", id }),
    move: (from: number, to: number) => dispatch({ type: "MOVE_PLAYER", from, to }),
  };
}
