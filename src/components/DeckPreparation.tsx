import { useEffect, useRef, useState } from "react";
import { SHUFFLE_ATTEMPTS } from "../config";
import { useGameSession } from "../hooks/useGameSession";
import { useQuestionDeck } from "../hooks/useQuestionDeck";
import { sfx } from "../lib/sound";
import { useGame } from "../state/GameContext";
import { CardDeck } from "./CardDeck";

export function DeckPreparation() {
  const s = useGameSession();
  const d = useQuestionDeck();
  const { state, reducedMotion } = useGame();
  const [busy, setBusy] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const doShuffle = () => {
    if (busy || !d.shuffle()) return;
    sfx.shuffle(state.settings.sound);
    setBusy(true);
    timer.current = window.setTimeout(() => setBusy(false), reducedMotion ? 150 : 800);
  };
  const exhausted = d.shufflesLeft === 0;
  return (
    <div className="screen center">
      <div className="turn-banner"><span className="turn-dot" aria-hidden="true" /><div><small>It's your turn</small><h2>{s.player?.name}</h2></div></div>
      <CardDeck count={d.remaining} shuffling={busy} />
      <div className="pips" aria-hidden="true">{Array.from({ length: SHUFFLE_ATTEMPTS }, (_, i) => <i key={i} className={i < d.shufflesLeft ? "on" : ""} />)}</div>
      <p className="hint" aria-live="polite">{d.shufflesLeft} of {SHUFFLE_ATTEMPTS} shuffles left{d.remaining < 2 ? " · nothing to shuffle" : ""}</p>
      <div className="stack-actions">
        <button type="button" className="secondary wide" disabled={!d.canShuffle || busy} onClick={doShuffle}>{exhausted ? "No shuffles left" : "Shuffle deck"}</button>
        <button type="button" className="primary wide" disabled={busy} onClick={s.goToReveal}>Continue</button>
      </div>
    </div>
  );
}
