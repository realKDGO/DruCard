import { usePlayerRandomizer } from "../hooks/usePlayerRandomizer";
import { useGameSession } from "../hooks/useGameSession";

/** Rectangular name selector. The winner is chosen before the names start cycling. */
export function PlayerRandomizer() {
  const r = usePlayerRandomizer();
  const s = useGameSession();
  const label = r.phase === "idle" ? "Who's next?" : r.shown ?? "";
  return (
    <div className="screen center">
      <p className="eyebrow">Turn {s.session?.turnNo}</p>
      <div className={`picker is-${r.phase}`} aria-live="polite" aria-atomic="true">
        <span className="sr-only">{r.phase === "done" ? `Selected player: ${label}` : r.phase === "spinning" ? "Picking a player" : "Ready to pick a player"}</span>
        <div key={label} className={`picker-name${r.phase === "idle" ? " prompt" : ""}`} style={{ ["--t" as any]: `${Math.max(60, r.stepMs)}ms` }} aria-hidden="true">{label}</div>
      </div>
      <p className="hint">{r.phase === "done" ? "It's your turn!" : r.phase === "spinning" ? "Picking…" : `${r.eligibleCount} ${r.eligibleCount === 1 ? "player" : "players"} in the draw. Everyone has the same chance.`}</p>
      <div className="stack-actions">
        <button type="button" className="primary wide big" disabled={!r.canPick} onClick={r.pick}>{r.phase === "idle" ? "Pick player" : r.phase === "spinning" ? "Picking…" : "Player selected"}</button>
        {r.phase === "done" && <button type="button" className="secondary wide enter" onClick={s.goToPrep}>Prepare the deck</button>}
      </div>
    </div>
  );
}
