import { CardBack } from "./ui";

/** A stack of face-down cards. `shuffling` only plays an animation; the order change happens in state. */
export function CardDeck({ count, shuffling }: { count: number; shuffling?: boolean }) {
  const layers = Math.min(5, Math.max(1, count));
  return (
    <div className={`deck${shuffling ? " is-shuffling" : ""}`} role="img" aria-label={`Deck of ${count} ${count === 1 ? "card" : "cards"}`}>
      {Array.from({ length: layers }, (_, i) => (
        <div key={i} className="deck-card" style={{ ["--i" as any]: layers - 1 - i }}><CardBack /></div>
      ))}
      <span className="deck-count">{count} {count === 1 ? "card" : "cards"} left</span>
    </div>
  );
}
