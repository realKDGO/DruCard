import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState, type Dispatch, type ReactNode } from "react";
import { DEFAULT_MAX_PLAYERS, DEFAULT_MIN_PLAYERS, HARD_MAX_PLAYERS } from "../config";
import { BUILT_IN_QUESTIONS } from "../data/questions";
import { gameReducer, type Action } from "../lib/gameReducer";
import { availableLevels, eligibleQuestions, resolveQuestions } from "../lib/questions";
import { loadState, saveState } from "../lib/storage";
import type { GameState, Level, Question } from "../types";
import { useRemote } from "./remote";

export interface GameCtx {
  state: GameState;
  dispatch: Dispatch<Action>;
  /** Every known question (built-in + admin + this device), including disabled ones. */
  questions: Question[];
  /** Questions that could enter a new deck right now. */
  eligible: Question[];
  activeLevels: Level[];
  availableLevels: Level[];
  limits: { min: number; max: number };
  reducedMotion: boolean;
  notice: string | null;
  notify: (message: string) => void;
}

const Ctx = createContext<GameCtx | null>(null);

export function useGame(): GameCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useGame must be used inside <GameProvider>");
  return v;
}

function useSystemReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const q = matchMedia("(prefers-reduced-motion: reduce)"), on = () => setReduced(q.matches);
    q.addEventListener("change", on);
    return () => q.removeEventListener("change", on);
  }, []);
  return reduced;
}

export function GameProvider({ children }: { children: ReactNode }) {
  const remote = useRemote();
  const [state, dispatch] = useReducer(gameReducer, undefined, loadState);
  const [notice, setNotice] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const systemReduced = useSystemReducedMotion();

  // Persist after every change (active session, deck order, shuffles left, history, settings, players, custom questions).
  useEffect(() => { saveState(state); }, [state]);

  const questions = useMemo(() => resolveQuestions(BUILT_IN_QUESTIONS, remote.questions, state.local), [remote.questions, state.local]);
  const avail = useMemo(() => availableLevels(remote.config), [remote.config]);
  const activeLevels = useMemo(() => {
    const chosen = state.settings.levels.filter((l) => avail.includes(l));
    return chosen.length ? chosen : avail;
  }, [state.settings.levels, avail]);
  const eligible = useMemo(() => eligibleQuestions(questions, activeLevels, remote.config), [questions, activeLevels, remote.config]);

  const limits = useMemo(() => {
    const min = Math.min(remote.config.minPlayers ?? DEFAULT_MIN_PLAYERS, HARD_MAX_PLAYERS);
    return { min, max: Math.max(min, Math.min(remote.config.maxPlayers ?? DEFAULT_MAX_PLAYERS, HARD_MAX_PLAYERS)) };
  }, [remote.config]);

  const reducedMotion = state.settings.motion === "reduced" || (state.settings.motion === "system" && systemReduced);
  useEffect(() => { document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full"; }, [reducedMotion]);

  const notify = useCallback((message: string) => {
    setNotice(message);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(null), 2400);
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const value = useMemo<GameCtx>(
    () => ({ state, dispatch, questions, eligible, activeLevels, availableLevels: avail, limits, reducedMotion, notice, notify }),
    [state, questions, eligible, activeLevels, avail, limits, reducedMotion, notice, notify],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
