import { CONDITIONS, CONDITION_META, DEFAULT_MAJORITY_OPTIONS, LEVELS, LEVEL_META } from "../config";
import type { Condition, Level, LocalQuestions, Question, RemoteConfig } from "../types";

export const QUESTION_MIN = 8;
export const QUESTION_MAX = 200;
export const INSTRUCTION_MAX = 200;
export const OPTION_MAX = 30;

const isLevel = (v: unknown): v is Level => typeof v === "string" && (LEVELS as string[]).includes(v);
const isCondition = (v: unknown): v is Condition => typeof v === "string" && (CONDITIONS as string[]).includes(v);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Validates untrusted data (localStorage, API, imports). Returns null when unusable. */
export function normalizeQuestion(raw: unknown): Question | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" && /^[\w.-]{1,40}$/.test(r.id) ? r.id : "";
  const question = clean(r.question, QUESTION_MAX);
  if (!id || question.length < QUESTION_MIN || !isLevel(r.level) || !isCondition(r.condition)) return null;
  const q: Question = { id, question, level: r.level, condition: r.condition, enabled: r.enabled !== false };
  const instruction = clean(r.instruction, INSTRUCTION_MAX);
  if (instruction) q.instruction = instruction;
  if (Array.isArray(r.options) && r.options.length === 2) {
    const a = clean(r.options[0], OPTION_MAX), b = clean(r.options[1], OPTION_MAX);
    if (a && b && a.toLowerCase() !== b.toLowerCase()) q.options = [a, b];
  }
  return q;
}

export const normalizeText = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();

export const optionsFor = (q: Question): [string, string] => q.options ?? DEFAULT_MAJORITY_OPTIONS;

/**
 * Builds the full question list from layered sources.
 * Later layers win by id: built-in → admin (remote) → this device's edits → this device's custom cards.
 * Locally deleted ids are removed.
 */
export function resolveQuestions(builtin: Question[], remote: Question[], local: LocalQuestions): Question[] {
  const map = new Map<string, Question>();
  for (const q of builtin) map.set(q.id, q);
  for (const q of remote) map.set(q.id, q);
  for (const id of local.deleted) map.delete(id);
  for (const [id, q] of Object.entries(local.edits)) if (map.has(id)) map.set(id, q);
  for (const q of local.custom) map.set(q.id, q);
  return [...map.values()];
}

/** Questions that may enter a deck, given chosen levels and the admin's game configuration. */
export function eligibleQuestions(all: Question[], levels: Level[], config: RemoteConfig = {}): Question[] {
  return all.filter((q) =>
    q.enabled &&
    levels.includes(q.level) &&
    config.levels?.[q.level] !== false &&
    config.conditions?.[q.condition] !== false);
}

export const availableLevels = (config: RemoteConfig = {}): Level[] => LEVELS.filter((l) => config.levels?.[l] !== false);

export interface QualityIssue { kind: string; id: string; text: string }

/** Content checks shared by the in-app question manager and the admin dashboard. */
export function qualityIssues(all: Question[]): QualityIssue[] {
  const out: QualityIssue[] = [];
  const seen = new Map<string, string>();
  const add = (kind: string, q: Question) => out.push({ kind, id: q.id, text: q.question });
  for (const q of all) {
    const key = normalizeText(q.question);
    const prior = seen.get(key);
    if (prior && prior !== q.id) add("Duplicate wording", q); else seen.set(key, q.id);
    if (q.question.length < 15) add("Very short", q);
    if (q.question.length > 180) add("Too long for a card", q);
    if (!/[?.!…]["”']?$/.test(q.question)) add("Missing end punctuation", q);
    if (q.condition === "wildcard" && !q.instruction) add("Wildcard without a twist", q);
    if (q.condition === "majority" && q.options && q.options.length !== 2) add("Majority needs two options", q);
    if (/\b(pointed|predict(ion|ions|ed|s)?)\b/i.test(`${q.question} ${q.instruction ?? ""}`)) add("Uses an unsupported mechanic", q);
  }
  for (const level of LEVELS) {
    const n = all.filter((q) => q.enabled && q.level === level).length;
    if (n < 50) out.push({ kind: "Thin level", id: level, text: `${LEVEL_META[level].label} has ${n} enabled questions (aim for 50+).` });
  }
  for (const c of CONDITIONS) {
    if (!all.some((q) => q.enabled && q.condition === c)) out.push({ kind: "Unused condition", id: c, text: `No enabled ${CONDITION_META[c].label} questions.` });
  }
  return out;
}
