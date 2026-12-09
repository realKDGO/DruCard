import { APP_NAME, APP_TAGLINE } from "../config";
import { useGameSession } from "../hooks/useGameSession";
import { useTurnHistory } from "../hooks/useTurnHistory";
import { useGame } from "../state/GameContext";
import { deckProgress } from "../lib/gameReducer";
import { Icon, type IconName } from "./ui";
import type { Screen } from "../App";

interface Props { go: (s: Screen) => void; onNewGame: () => void }

export function HomeScreen({ go, onNewGame }: Props) {
  const { session } = useGameSession();
  const { eligible, questions } = useGame();
  const history = useTurnHistory();
  const progress = session ? deckProgress(session) : null;
  const item = (icon: IconName, label: string, sub: string, onClick: () => void) => (
    <button type="button" className="menu-item" onClick={onClick}>
      <span className="menu-icon"><Icon name={icon} /></span>
      <span className="menu-text"><b>{label}</b><small>{sub}</small></span>
    </button>
  );
  return (
    <div className="screen home">
      <div className="hero">
        <div className="hero-mark" aria-hidden="true"><svg viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M32 4 60 32 32 60 4 32Z" /><path d="M32 16 48 32 32 48 16 32Z" opacity=".6" /><circle cx="32" cy="32" r="5" fill="currentColor" stroke="none" /></svg></div>
        <h1 className="brand">{APP_NAME}</h1>
        <p className="tagline">{APP_TAGLINE}</p>
      </div>
      <nav className="menu" aria-label="Main menu">
        {session && item("play", "Continue game", session.status === "completed" ? "Deck completed" : `Turn ${session.turnNo} · ${progress!.revealed} of ${progress!.total} cards revealed`, () => go("game"))}
        {item("cards", "New game", `${eligible.length} questions ready`, onNewGame)}
        {item("edit", "Manage questions", `${questions.length} questions in total`, () => go("questions"))}
        {item("history", "View history", history.entries.length ? `${history.entries.length} turns recorded` : "No turns yet", () => go("history"))}
        {item("gear", "Game settings", "Sound, motion and deck options", () => go("settings"))}
      </nav>
      <p className="footnote">One device. Pass it around. Every question is optional.</p>
    </div>
  );
}
