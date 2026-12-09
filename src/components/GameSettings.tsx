import { useState } from "react";
import { APP_NAME, APP_VERSION, LEVELS, LEVEL_META } from "../config";
import { useGame } from "../state/GameContext";
import type { Level, MotionPref } from "../types";
import { ConfirmDialog } from "./ui";

export function GameSettings() {
  const { state, dispatch, availableLevels, activeLevels, notify } = useGame();
  const s = state.settings;
  const [confirm, setConfirm] = useState<"progress" | "all" | null>(null);
  const toggleLevel = (l: Level) => {
    const next = activeLevels.includes(l) ? activeLevels.filter((x) => x !== l) : [...activeLevels, l];
    if (!next.length) return notify("Keep at least one level selected.");
    dispatch({ type: "SET_SETTINGS", patch: { levels: next } });
  };
  return (
    <div className="screen">
      <section className="panel">
        <h2>Sound</h2>
        <label className="setting"><span><b>Sound effects</b><small>Selection tick, shuffle and card sounds</small></span><span className="switch"><input type="checkbox" checked={s.sound} onChange={(e) => dispatch({ type: "SET_SETTINGS", patch: { sound: e.target.checked } })} /><i /></span></label>
      </section>
      <section className="panel">
        <h2>Animation</h2>
        <div className="segmented" role="radiogroup" aria-label="Animation preference">
          {([["system", "Match device"], ["reduced", "Reduced"], ["full", "Full"]] as [MotionPref, string][]).map(([v, label]) => (
            <button key={v} type="button" role="radio" aria-checked={s.motion === v} className={s.motion === v ? "on" : ""} onClick={() => dispatch({ type: "SET_SETTINGS", patch: { motion: v } })}>{label}</button>
          ))}
        </div>
        <p className="hint">Reduced removes spinning and sliding. Cards fade instead of flipping.</p>
      </section>
      <section className="panel">
        <h2>Game preferences</h2>
        <p className="hint">Levels in the next deck</p>
        {LEVELS.map((l) => {
          const off = !availableLevels.includes(l);
          return (
            <label key={l} className="setting"><span><b>{LEVEL_META[l].short}: {LEVEL_META[l].label}</b><small>{off ? "Turned off by the host" : LEVEL_META[l].blurb}</small></span>
              <span className="switch"><input type="checkbox" disabled={off} checked={activeLevels.includes(l)} onChange={() => toggleLevel(l)} /><i /></span></label>
          );
        })}
        <label className="setting"><span><b>Avoid the same player twice in a row</b><small>Everyone else keeps an equal chance</small></span><span className="switch"><input type="checkbox" checked={s.avoidRepeat} onChange={(e) => dispatch({ type: "SET_SETTINGS", patch: { avoidRepeat: e.target.checked } })} /><i /></span></label>
      </section>
      <section className="panel">
        <h2>Reset</h2>
        <button type="button" className="secondary wide" onClick={() => setConfirm("progress")}>Reset game progress</button>
        <button type="button" className="secondary wide danger-text" onClick={() => setConfirm("all")}>Reset all data</button>
      </section>
      <p className="footnote">{APP_NAME} v{APP_VERSION}</p>
      {confirm && <ConfirmDialog danger
        title={confirm === "all" ? "Reset all data?" : "Reset game progress?"}
        body={confirm === "all" ? "Players, custom questions, edits, settings, the current game and history will be erased from this device." : "The current game, deck and history will be erased. Players and questions stay."}
        confirmLabel="Reset" onCancel={() => setConfirm(null)}
        onConfirm={() => { if (confirm === "all") dispatch({ type: "RESET_ALL" }); else { dispatch({ type: "END_SESSION" }); dispatch({ type: "CLEAR_HISTORY" }); } setConfirm(null); notify("Data reset"); }} />}
    </div>
  );
}
