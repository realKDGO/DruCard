import { useCallback, useEffect, useState } from "react";
import { APP_NAME } from "./config";
import { CardReveal } from "./components/CardReveal";
import { DeckCompleted } from "./components/DeckCompleted";
import { DeckPreparation } from "./components/DeckPreparation";
import { GameSettings } from "./components/GameSettings";
import { HomeScreen } from "./components/HomeScreen";
import { PlayerRandomizer } from "./components/PlayerRandomizer";
import { PlayerSetup } from "./components/PlayerSetup";
import { QuestionManager } from "./components/QuestionManager";
import { TurnHistory } from "./components/TurnHistory";
import { ConfirmDialog, ProgressBar, ScreenHeader, Toast } from "./components/ui";
import { useGameSession } from "./hooks/useGameSession";
import { deckProgress } from "./lib/gameReducer";
import { GameProvider, useGame } from "./state/GameContext";

export type Screen = "home" | "setup" | "game" | "history" | "questions" | "settings";
const SCREENS: Screen[] = ["home", "setup", "game", "history", "questions", "settings"];
const TITLES: Record<Screen, string> = { home: APP_NAME, setup: "Players", game: "Game", history: "History", questions: "Questions", settings: "Settings" };

function Shell() {
  const { state, notice } = useGame();
  const game = useGameSession();
  const [screen, setScreen] = useState<Screen>(() => (state.session ? "game" : "home"));
  const [confirmNew, setConfirmNew] = useState(false);

  // Browser/Android back button support: every screen change is a history entry.
  useEffect(() => {
    history.replaceState({ screen }, "");
    const pop = (e: PopStateEvent) => { const s = e.state?.screen; setScreen(SCREENS.includes(s) ? s : "home"); };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const go = useCallback((next: Screen) => { if (next !== screen) history.pushState({ screen: next }, ""); setScreen(next); window.scrollTo(0, 0); }, [screen]);
  const back = () => { if (history.state?.screen && history.length > 1) history.back(); else go("home"); };

  // The game screen only makes sense with a session.
  useEffect(() => { if (screen === "game" && !game.hasGame) setScreen("home"); }, [screen, game.hasGame]);

  const newGame = () => { if (game.hasGame || state.history.length) setConfirmNew(true); else go("setup"); };
  const startGame = () => { if (game.startGame()) go("game"); };

  let body;
  switch (screen) {
    case "setup": body = <PlayerSetup onStart={startGame} onManageQuestions={() => go("questions")} />; break;
    case "history": body = <TurnHistory />; break;
    case "questions": body = <QuestionManager />; break;
    case "settings": body = <GameSettings />; break;
    case "game":
      body = !game.session ? null : game.status === "completed" ? <DeckCompleted onHistory={() => go("history")} onHome={() => go("home")} />
        : game.stage === "pick" || game.stage === "picked" ? <PlayerRandomizer />
        : game.stage === "prep" ? <DeckPreparation /> : <CardReveal />;
      break;
    default: body = <HomeScreen go={go} onNewGame={newGame} />;
  }

  const p = game.session && screen === "game" ? deckProgress(game.session) : null;
  return (
    <div className="app">
      <div className="shell">
        {screen !== "home" && (
          <ScreenHeader title={TITLES[screen]} onBack={back}
            right={screen === "game" ? <button type="button" className="quiet small" onClick={() => go("history")}>History</button> : undefined} />
        )}
        {p && game.status !== "completed" && (
          <div className="deck-progress"><span>{p.revealed} of {p.total} cards revealed</span><ProgressBar value={p.revealed} max={p.total} label="Deck progress" /></div>
        )}
        <main>{body}</main>
      </div>
      <Toast message={notice} />
      {confirmNew && (
        <ConfirmDialog danger title="Start a new game?" confirmLabel="New game"
          body="The current game and its history will be cleared. Your players and questions stay."
          onCancel={() => setConfirmNew(false)}
          onConfirm={() => { setConfirmNew(false); game.endGame(); go("setup"); }} />
      )}
    </div>
  );
}

export default function App() {
  return <GameProvider><Shell /></GameProvider>;
}
