import { useState } from "react";
import { CONDITION_META } from "../config";
import { useTurnHistory } from "../hooks/useTurnHistory";
import { LevelPill } from "./ui";

type Filter = "all" | "answered" | "skipped";

export function TurnHistory() {
  const h = useTurnHistory();
  const [filter, setFilter] = useState<Filter>("all");
  const rows = h.newestFirst.filter((e) => filter === "all" || e.status === filter);
  return (
    <div className="screen">
      <div className="chips" role="group" aria-label="Filter history">
        {(["all", "answered", "skipped"] as Filter[]).map((f) => (
          <button key={f} type="button" className={`chip${filter === f ? " on" : ""}`} aria-pressed={filter === f} onClick={() => setFilter(f)}>
            {f === "all" ? `All ${h.entries.length}` : f === "answered" ? `Answered ${h.answered}` : `Skipped ${h.skipped}`}
          </button>
        ))}
      </div>
      {rows.length === 0 ? <p className="empty">{h.entries.length ? "Nothing matches this filter." : "Turns appear here once a question is answered or skipped."}</p> : (
        <ol className="history">
          {rows.map((e) => (
            <li key={e.id} className="history-item">
              <div className="history-head"><b>#{e.turn} · {e.playerName}</b><span className={`status s-${e.status}`}>{e.status === "answered" ? "Answered" : "Skipped"}</span></div>
              <p>{e.question}</p>
              <div className="history-meta"><LevelPill level={e.level} /><span>{CONDITION_META[e.condition].label}</span>{e.outcome && <span>Vote: {e.outcome}</span>}<time dateTime={new Date(e.at).toISOString()}>{new Date(e.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</time></div>
            </li>
          ))}
        </ol>
      )}
      <p className="hint">Only finished turns are listed. Upcoming cards stay hidden.</p>
    </div>
  );
}
