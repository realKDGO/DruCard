import { optionsFor } from "../lib/questions";
import type { Question, TurnStatus } from "../types";

interface Props {
  card: Question;
  votes: [number, number];
  playerCount: number;
  enabled: boolean;
  onVote: (index: 0 | 1, delta: 1 | -1) => void;
  onResolve: (status: TurnStatus) => void;
}

export function QuestionActions({ card, votes, playerCount, enabled, onVote, onResolve }: Props) {
  const opts = optionsFor(card);
  const total = votes[0] + votes[1];
  const result = total === 0 ? "No votes yet" : votes[0] === votes[1] ? `Tie, ${votes[0]}–${votes[1]}` : `${opts[votes[0] > votes[1] ? 0 : 1]} wins, ${Math.max(...votes)}–${Math.min(...votes)}`;
  return (
    <div className="actions">
      {card.condition === "majority" && (
        <div className="tally" role="group" aria-label="Vote tally">
          {([0, 1] as const).map((i) => (
            <div key={i} className={`tally-opt${votes[i] > votes[1 - i] ? " lead" : ""}`}>
              <button type="button" className="tally-add" disabled={!enabled || total >= playerCount} onClick={() => onVote(i, 1)} aria-label={`Add a vote for ${opts[i]}`}>
                <span>{opts[i]}</span><b>{votes[i]}</b>
              </button>
              <button type="button" className="tally-minus" disabled={!enabled || votes[i] === 0} onClick={() => onVote(i, -1)} aria-label={`Remove a vote for ${opts[i]}`}>−</button>
            </div>
          ))}
          <p className="tally-result" aria-live="polite">{result} · {total} of {playerCount} votes</p>
        </div>
      )}
      <div className="answer-row">
        <button type="button" className="primary" disabled={!enabled} onClick={() => onResolve("answered")}>Answered</button>
        <button type="button" className="secondary" disabled={!enabled} onClick={() => onResolve("skipped")}>Skipped</button>
      </div>
    </div>
  );
}
