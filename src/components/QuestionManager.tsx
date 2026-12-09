import { useMemo, useState } from "react";
import { CONDITIONS, CONDITION_META, LEVELS, LEVEL_META } from "../config";
import { INSTRUCTION_MAX, OPTION_MAX, QUESTION_MAX, QUESTION_MIN, normalizeText, optionsFor } from "../lib/questions";
import { newId } from "../lib/random";
import { BUILT_IN_QUESTIONS } from "../data/questions";
import { useGame } from "../state/GameContext";
import type { Condition, Level, Question } from "../types";
import { ConfirmDialog, Icon, LevelPill, Sheet } from "./ui";

const builtInIds = new Set(BUILT_IN_QUESTIONS.map((q) => q.id));
const blank = (): Question => ({ id: newId("c"), question: "", level: "unfiltered", condition: "solo", enabled: true });

export function QuestionManager() {
  const { state, dispatch, questions } = useGame();
  const [search, setSearch] = useState("");
  const [level, setLevel] = useState<Level | "">("");
  const [cond, setCond] = useState<Condition | "">("");
  const [status, setStatus] = useState<"" | "on" | "off">("");
  const [editing, setEditing] = useState<{ q: Question; isNew: boolean } | null>(null);
  const [confirm, setConfirm] = useState<Question | null>(null);
  const [limit, setLimit] = useState(60);

  const customIds = useMemo(() => new Set(state.local.custom.map((c) => c.id)), [state.local.custom]);
  const rows = useMemo(() => {
    const s = search.trim().toLowerCase();
    return questions.filter((q) => (!level || q.level === level) && (!cond || q.condition === cond) && (!status || q.enabled === (status === "on")) && (!s || q.question.toLowerCase().includes(s)));
  }, [questions, search, level, cond, status]);
  const enabledCount = questions.filter((q) => q.enabled).length;

  return (
    <div className="screen">
      <div className="mgr-top">
        <span><b>{enabledCount}</b> of {questions.length} enabled</span>
        <button type="button" className="primary" onClick={() => setEditing({ q: blank(), isNew: true })}><Icon name="plus" size={18} /> Add</button>
      </div>
      <div className="filters">
        <div className="search"><Icon name="search" size={18} /><input className="field" type="search" placeholder="Search questions" aria-label="Search questions" value={search} onChange={(e) => { setSearch(e.target.value); setLimit(60); }} /></div>
        <select className="field" aria-label="Filter by level" value={level} onChange={(e) => setLevel(e.target.value as Level | "")}><option value="">All levels</option>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_META[l].label}</option>)}</select>
        <select className="field" aria-label="Filter by condition" value={cond} onChange={(e) => setCond(e.target.value as Condition | "")}><option value="">All conditions</option>{CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_META[c].label}</option>)}</select>
        <select className="field" aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value as "" | "on" | "off")}><option value="">Any status</option><option value="on">Enabled</option><option value="off">Disabled</option></select>
      </div>
      <p className="hint">Changes apply to the next deck. A game in progress keeps the cards it already has.</p>
      {rows.length === 0 ? <p className="empty">{questions.length === 0 ? "The question database is empty. Add a question to get started." : "No questions match."}</p> : (
        <ul className="q-list">
          {rows.slice(0, limit).map((q) => {
            const custom = customIds.has(q.id), edited = !!state.local.edits[q.id];
            return (
              <li key={q.id} className={`q-row${q.enabled ? "" : " off"}`}>
                <p>{q.question}</p>
                <div className="q-row-meta"><LevelPill level={q.level} /><span>{CONDITION_META[q.condition].label}</span>{custom && <span className="tag">Yours</span>}{edited && <span className="tag">Edited</span>}{!q.enabled && <span className="tag">Disabled</span>}</div>
                <div className="q-row-actions">
                  <label className="switch"><input type="checkbox" checked={q.enabled} onChange={(e) => dispatch({ type: "UPDATE_QUESTION", q: { ...q, enabled: e.target.checked } })} aria-label={`${q.enabled ? "Disable" : "Enable"} question`} /><i /></label>
                  <button type="button" className="icon-btn" aria-label="Edit question" onClick={() => setEditing({ q: { ...q }, isNew: false })}><Icon name="edit" size={18} /></button>
                  {edited && <button type="button" className="quiet small" onClick={() => dispatch({ type: "RESTORE_QUESTION", id: q.id })}>Reset</button>}
                  <button type="button" className="icon-btn" aria-label="Delete question" onClick={() => setConfirm(q)}><Icon name="trash" size={18} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {rows.length > limit && <button type="button" className="secondary wide" onClick={() => setLimit(limit + 60)}>Show more ({rows.length - limit})</button>}
      {state.local.deleted.length > 0 && <button type="button" className="quiet" onClick={() => state.local.deleted.forEach((id) => dispatch({ type: "RESTORE_QUESTION", id }))}>Restore {state.local.deleted.length} deleted</button>}

      {editing && <QuestionForm initial={editing.q} isNew={editing.isNew} all={questions} onClose={() => setEditing(null)}
        onSave={(q) => { dispatch(editing.isNew ? { type: "ADD_CUSTOM", q } : { type: "UPDATE_QUESTION", q }); setEditing(null); }} />}
      {confirm && <ConfirmDialog danger title="Delete this question?" confirmLabel="Delete"
        body={builtInIds.has(confirm.id) ? "It will be removed from this device. You can restore it later." : "This question will be removed permanently."}
        onCancel={() => setConfirm(null)} onConfirm={() => { dispatch({ type: "DELETE_QUESTION", id: confirm.id }); setConfirm(null); }} />}
    </div>
  );
}

function QuestionForm({ initial, isNew, all, onSave, onClose }: { initial: Question; isNew: boolean; all: Question[]; onSave: (q: Question) => void; onClose: () => void }) {
  const [q, setQ] = useState(initial);
  const [a, setA] = useState(optionsFor(initial)[0]);
  const [b, setB] = useState(optionsFor(initial)[1]);
  const [error, setError] = useState("");
  const submit = () => {
    const text = q.question.replace(/\s+/g, " ").trim();
    if (text.length < QUESTION_MIN) return setError(`Write at least ${QUESTION_MIN} characters.`);
    if (all.some((o) => o.id !== q.id && normalizeText(o.question) === normalizeText(text))) return setError("A question with this wording already exists.");
    const instruction = (q.instruction ?? "").trim();
    if (q.condition === "wildcard" && !instruction) return setError("A wildcard needs a twist so players know how the format changes.");
    const out: Question = { ...q, question: text, instruction: instruction || undefined };
    delete out.options;
    if (q.condition === "majority" && a.trim() && b.trim() && a.trim().toLowerCase() !== b.trim().toLowerCase()) out.options = [a.trim(), b.trim()];
    if (!instruction) delete out.instruction;
    onSave(out);
  };
  return (
    <Sheet title={isNew ? "Add question" : "Edit question"} onClose={onClose}>
      <form className="form" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <label>Question<textarea className="field" rows={3} maxLength={QUESTION_MAX} value={q.question} onChange={(e) => { setQ({ ...q, question: e.target.value }); setError(""); }} /></label>
        <div className="form-grid">
          <label>Level<select className="field" value={q.level} onChange={(e) => setQ({ ...q, level: e.target.value as Level })}>{LEVELS.map((l) => <option key={l} value={l}>{LEVEL_META[l].label}</option>)}</select></label>
          <label>Condition<select className="field" value={q.condition} onChange={(e) => setQ({ ...q, condition: e.target.value as Condition })}>{CONDITIONS.map((c) => <option key={c} value={c}>{CONDITION_META[c].label}</option>)}</select></label>
        </div>
        <p className="hint">{CONDITION_META[q.condition].how}</p>
        {q.condition === "majority" && <div className="form-grid"><label>Option 1<input className="field" maxLength={OPTION_MAX} value={a} onChange={(e) => setA(e.target.value)} /></label><label>Option 2<input className="field" maxLength={OPTION_MAX} value={b} onChange={(e) => setB(e.target.value)} /></label></div>}
        <label>{q.condition === "wildcard" ? "Twist (required)" : "Extra note (optional)"}<textarea className="field" rows={2} maxLength={INSTRUCTION_MAX} value={q.instruction ?? ""} onChange={(e) => { setQ({ ...q, instruction: e.target.value }); setError(""); }} /></label>
        <label className="check"><input type="checkbox" checked={q.enabled} onChange={(e) => setQ({ ...q, enabled: e.target.checked })} /> Enabled</label>
        <p className="error" role="alert">{error}</p>
        <div className="dialog-actions"><button type="button" className="secondary" onClick={onClose}>Cancel</button><button type="submit" className="primary">Save</button></div>
      </form>
    </Sheet>
  );
}
