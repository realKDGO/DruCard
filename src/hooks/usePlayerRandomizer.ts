import { useCallback, useEffect, useRef, useState } from "react";
import { eligiblePlayers } from "../lib/gameReducer";
import { pickOne, randomInt } from "../lib/random";
import { sfx } from "../lib/sound";
import { useGame } from "../state/GameContext";
import type { Player } from "../types";

export type RandomizerPhase = "idle" | "spinning" | "done";

const FRAMES = 26, FIRST_MS = 55, LAST_MS = 420;

/**
 * Fair player selection.
 * 1. The winner is drawn first, with a uniform unbiased draw over the eligible players, and saved immediately.
 * 2. The cycling animation is cosmetic: it only decides what is displayed on the way to that winner.
 */
export function usePlayerRandomizer() {
  const { state, dispatch, reducedMotion } = useGame();
  const { players, session, settings } = state;
  const stage = session?.turn.stage;
  const eligible = eligiblePlayers(players, session, settings.avoidRepeat);
  const savedWinner = players.find((p) => p.id === session?.turn.playerId) ?? null;

  const [phase, setPhase] = useState<RandomizerPhase>(() => (stage === "picked" ? "done" : "idle"));
  const [shown, setShown] = useState<string | null>(() => (stage === "picked" ? savedWinner?.name ?? null : null));
  const [stepMs, setStepMs] = useState(FIRST_MS);
  const timers = useRef<number[]>([]);
  const clear = () => { timers.current.forEach((t) => window.clearTimeout(t)); timers.current = []; };
  useEffect(() => clear, []);

  // If this screen is reached with a turn already picked (refresh, navigation), show the result straight away.
  useEffect(() => {
    if (stage === "picked" && phase === "idle") { setPhase("done"); setShown(savedWinner?.name ?? null); }
    if (stage === "pick" && phase === "done") { setPhase("idle"); setShown(null); }
  }, [stage, phase, savedWinner?.name]);

  const animate = useCallback((winner: Player, pool: Player[]) => {
    clear();
    const names = pool.map((p) => p.name);
    if (reducedMotion || names.length < 2) {
      setPhase("spinning"); setShown("Picking…");
      timers.current.push(window.setTimeout(() => { setShown(winner.name); setPhase("done"); sfx.chosen(settings.sound); }, reducedMotion ? 450 : 900));
      return;
    }
    // Build the visual sequence up front: random names (never the same twice in a row), ending on the winner.
    const frames: string[] = [];
    for (let i = 0; i < FRAMES - 1; i++) {
      let name = names[randomInt(names.length)];
      while (frames.length && name === frames[frames.length - 1]) name = names[randomInt(names.length)];
      frames.push(name);
    }
    if (frames[frames.length - 1] === winner.name) frames[frames.length - 1] = names.find((n) => n !== winner.name)!;
    frames.push(winner.name);
    const ratio = Math.pow(LAST_MS / FIRST_MS, 1 / (FRAMES - 1));
    setPhase("spinning");
    let elapsed = 0;
    frames.forEach((name, i) => {
      const delay = FIRST_MS * Math.pow(ratio, i);
      timers.current.push(window.setTimeout(() => {
        setShown(name); setStepMs(Math.round(Math.min(delay, 260)));
        if (i === frames.length - 1) { setPhase("done"); sfx.chosen(settings.sound); } else sfx.tick(settings.sound);
      }, elapsed));
      elapsed += delay;
    });
  }, [reducedMotion, settings.sound]);

  const pick = useCallback(() => {
    if (phase !== "idle" || stage !== "pick" || !eligible.length) return;
    const winner = pickOne(eligible); // decided here, before any animation
    dispatch({ type: "PICK_PLAYER", playerId: winner.id });
    animate(winner, eligible);
  }, [phase, stage, eligible, dispatch, animate]);

  return { phase, shown, stepMs, pick, canPick: phase === "idle" && stage === "pick" && eligible.length > 0, eligibleCount: eligible.length, winner: phase === "done" ? savedWinner : null };
}
