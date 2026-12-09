import { useEffect, useRef, useState } from "react";
import { useGameSession } from "../hooks/useGameSession";
import { useGame } from "../state/GameContext";
import { QuestionActions } from "./QuestionActions";
import { QuestionCard } from "./QuestionCard";

export function CardReveal() {
  const s = useGameSession();
  const { state, reducedMotion } = useGame();
  const resolved = s.stage === "resolve";
  const [flipped, setFlipped] = useState(resolved);
  const [settled, setSettled] = useState(resolved);
  const [locked, setLocked] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  // The card appears in state at the moment of the flip; start the CSS transition on the next frames.
  useEffect(() => {
    if (!s.card || flipped) return;
    const raf = requestAnimationFrame(() => requestAnimationFrame(() => {
      setFlipped(true);
      timers.current.push(window.setTimeout(() => setSettled(true), reducedMotion ? 120 : 850));
    }));
    return () => cancelAnimationFrame(raf);
  }, [s.card, flipped, reducedMotion]);

  const reveal = () => {
    if (locked || s.stage !== "reveal") return; // one reveal per turn, no double taps
    setLocked(true);
    s.flip();
  };
  const resolve = (status: "answered" | "skipped") => {
    if (!settled) return;
    setSettled(false); // disables both buttons straight away
    s.resolve(status);
  };

  return (
    <div className="screen center">
      <p className="eyebrow">{s.player?.name}'s card</p>
      <QuestionCard card={s.card} flipped={flipped} canReveal={s.stage === "reveal" && !locked} onReveal={reveal} playerName={s.player?.name} partnerName={s.partner?.name} />
      {!flipped && (
        <div className="stack-actions">
          <button type="button" className="primary wide big" disabled={locked || s.stage !== "reveal"} onClick={reveal}>Reveal card</button>
        </div>
      )}
      {flipped && s.card && s.turn && (
        <QuestionActions card={s.card} votes={s.turn.votes} playerCount={state.players.length} enabled={settled} onVote={s.vote} onResolve={resolve} />
      )}
    </div>
  );
}
