import { useState } from "react";
import { NAME_MAX } from "../config";
import { usePlayers } from "../hooks/usePlayers";
import { useGame } from "../state/GameContext";
import { Icon } from "./ui";

interface Props { onStart: () => void; onManageQuestions: () => void }

export function PlayerSetup({ onStart, onManageQuestions }: Props) {
  const p = usePlayers();
  const { eligible } = useGame();
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [editError, setEditError] = useState<string | null>(null);

  const add = () => {
    const err = p.add(name);
    setError(err);
    if (!err) setName("");
  };
  const saveEdit = (id: string) => {
    const err = p.rename(id, draft);
    setEditError(err);
    if (!err) setEditing(null);
  };
  const missing = p.limits.min - p.count;

  return (
    <div className="screen">
      <form className="add-row" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <label className="sr-only" htmlFor="new-player">Player name</label>
        <input id="new-player" className="field" value={name} maxLength={NAME_MAX + 10} autoComplete="off" autoCapitalize="words"
          placeholder="Add a player" aria-invalid={!!error} aria-describedby="name-error"
          onChange={(e) => { setName(e.target.value); setError(null); }} disabled={p.count >= p.limits.max && !name} />
        <button type="submit" className="primary add-btn" aria-label="Add player"><Icon name="plus" /></button>
      </form>
      <p id="name-error" className="error" role="alert">{error}</p>

      <div className="count-line"><b>{p.count}</b> {p.count === 1 ? "player" : "players"}<span>min {p.limits.min} · max {p.limits.max}</span></div>

      {p.count === 0 ? <p className="empty">No players yet. Add everyone who is playing.</p> : (
        <ol className="player-list">
          {p.players.map((pl, i) => (
            <li key={pl.id} className="player-row">
              <span className="seat">{i + 1}</span>
              {editing === pl.id ? (
                <form className="edit-form" onSubmit={(e) => { e.preventDefault(); saveEdit(pl.id); }}>
                  <input className="field" value={draft} autoFocus aria-label={`Rename ${pl.name}`} aria-invalid={!!editError}
                    onChange={(e) => { setDraft(e.target.value); setEditError(null); }} onKeyDown={(e) => { if (e.key === "Escape") setEditing(null); }} />
                  <button type="submit" className="icon-btn" aria-label="Save name"><Icon name="check" /></button>
                  <button type="button" className="icon-btn" aria-label="Cancel" onClick={() => setEditing(null)}><Icon name="x" /></button>
                  {editError && <span className="error" role="alert">{editError}</span>}
                </form>
              ) : (
                <>
                  <span className="player-name">{pl.name}</span>
                  <span className="row-actions">
                    <button type="button" className="icon-btn" aria-label={`Move ${pl.name} up`} disabled={i === 0} onClick={() => p.move(i, i - 1)}><Icon name="up" size={18} /></button>
                    <button type="button" className="icon-btn" aria-label={`Move ${pl.name} down`} disabled={i === p.count - 1} onClick={() => p.move(i, i + 1)}><Icon name="down" size={18} /></button>
                    <button type="button" className="icon-btn" aria-label={`Rename ${pl.name}`} onClick={() => { setEditing(pl.id); setDraft(pl.name); setEditError(null); }}><Icon name="edit" size={18} /></button>
                    <button type="button" className="icon-btn" aria-label={`Remove ${pl.name}`} onClick={() => p.remove(pl.id)}><Icon name="trash" size={18} /></button>
                  </span>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {p.count > 1 && <p className="hint">Order is the seating order. Comparison cards pair a player with the next one in the list.</p>}

      <div className="bottom-bar">
        {eligible.length === 0 && <p className="error">There are no enabled questions. <button type="button" className="link" onClick={onManageQuestions}>Manage questions</button></p>}
        {missing > 0 && <p className="hint">Add {missing} more {missing === 1 ? "player" : "players"} to start.</p>}
        <button type="button" className="primary wide" disabled={!p.canStart} onClick={onStart}>Start game</button>
      </div>
    </div>
  );
}
