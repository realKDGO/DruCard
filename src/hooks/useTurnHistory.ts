import { useMemo } from "react";
import { useGame } from "../state/GameContext";

export function useTurnHistory() {
  const { state, dispatch } = useGame();
  const { history, session } = state;
  return useMemo(() => {
    const cycle = session?.cycle;
    const inCycle = cycle ? history.filter((h) => h.cycle === cycle) : history;
    return {
      entries: history,
      newestFirst: history.slice().reverse(),
      answered: history.filter((h) => h.status === "answered").length,
      skipped: history.filter((h) => h.status === "skipped").length,
      cycleAnswered: inCycle.filter((h) => h.status === "answered").length,
      cycleSkipped: inCycle.filter((h) => h.status === "skipped").length,
      clear: () => dispatch({ type: "CLEAR_HISTORY" }),
    };
  }, [history, session?.cycle, dispatch]);
}
