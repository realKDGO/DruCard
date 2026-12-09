import { CONDITION_META, LEVEL_META } from "../config";
import { conditionText } from "../lib/instructions";
import { optionsFor } from "../lib/questions";
import type { Question } from "../types";
import { CardBack, LevelPill } from "./ui";

interface Props {
  card: Question | null;
  flipped: boolean;
  canReveal: boolean;
  onReveal: () => void;
  playerName?: string | null;
  partnerName?: string | null;
}

/**
 * 3D flip card. The question text is not even in the DOM until the card has been revealed.
 * Back face is a real button, so mouse, touch and keyboard (Enter / Space) all work.
 */
export function QuestionCard({ card, flipped, canReveal, onReveal, playerName, partnerName }: Props) {
  const cond = card ? CONDITION_META[card.condition] : null;
  const long = (card?.question.length ?? 0) > 120;
  return (
    <div className={`flip${flipped ? " is-flipped" : ""}`}>
      <div className="flip-inner">
        <button type="button" className="face back" onClick={onReveal} disabled={!canReveal || flipped} tabIndex={flipped ? -1 : 0} aria-hidden={flipped} aria-label="Reveal card">
          <CardBack />
        </button>
        <div className="face front" aria-hidden={!flipped} role="group" aria-label="Question card">
          {card && cond && (
            <>
              <div className="q-top"><LevelPill level={card.level} /><span className="q-level">{LEVEL_META[card.level].short} of 3</span></div>
              <p className={`q-text${long ? " long" : ""}`}>{card.question}</p>
              {card.condition === "majority" && <p className="q-options">{optionsFor(card).join("  ·  ")}</p>}
              <div className="q-cond">
                <span className={`cond-tag c-${card.condition}`}>{cond.label}</span>
                <p>{conditionText(card, playerName, partnerName)}</p>
                {card.instruction && <p className="twist">{card.instruction}</p>}
              </div>
              <p className="q-note">Always optional. Skipping is fine.</p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
