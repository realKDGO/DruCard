import { CONDITION_META } from "../config";
import type { Question } from "../types";

/** The instruction shown on a card. It always matches the card's interaction condition. */
export function conditionText(q: Question, playerName?: string | null, partnerName?: string | null): string {
  const p = playerName || "The selected player";
  switch (q.condition) {
    case "solo": return `${p} answers on their own. Everyone else listens.`;
    case "group": return `Everyone answers the same question. ${p} goes first.`;
    case "comparison": return partnerName ? `${p} and ${partnerName} each answer, then compare what you said.` : CONDITION_META.comparison.how;
    case "majority": return CONDITION_META.majority.how;
    case "wildcard": return CONDITION_META.wildcard.how;
  }
}
