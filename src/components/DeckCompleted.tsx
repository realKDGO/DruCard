import { useGameSession } from "../hooks/useGameSession";
import { useQuestionDeck } from "../hooks/useQuestionDeck";
import { useTurnHistory } from "../hooks/useTurnHistory";
import { ProgressBar } from "./ui";

export function DeckCompleted({ onHistory, onHome }: { onHistory: () => void; onHome: () => void }) {
  const s = useGameSession();
  const d = useQuestionDeck();
  const h = useTurnHistory();
  return (
    <div className="screen center">
      <h2 className="display big-title">Deck complete</h2>
      <p className="hint">Every card in this deck has been played.</p>
      <div className="summary">
        <b>{d.progress.revealed} of {d.progress.total} cards revealed</b>
        <ProgressBar value={d.progress.revealed} max={d.progress.total} label="Deck progress" />
        <span>{h.cycleAnswered} answered · {h.cycleSkipped} skipped · deck {s.session?.cycle}</span>
      </div>
      <div className="stack-actions">
        <button type="button" className="primary wide" disabled={d.eligibleCount === 0} onClick={d.startNewCycle}>Start a new deck</button>
        <button type="button" className="secondary wide" onClick={onHistory}>View history</button>
        <button type="button" className="quiet wide" onClick={onHome}>Return home</button>
      </div>
      {d.eligibleCount === 0 && <p className="error">No enabled questions are available for a new deck.</p>}
    </div>
  );
}
