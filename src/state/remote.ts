import { createContext, useContext } from "react";
import type { Question, RemoteConfig } from "../types";

/** Content and settings published from the admin dashboard. Empty when offline or unconfigured. */
export interface RemoteData { questions: Question[]; config: RemoteConfig; ready: boolean }

export const RemoteContext = createContext<RemoteData>({ questions: [], config: {}, ready: false });
export const useRemote = () => useContext(RemoteContext);

const bool = (v: unknown) => (typeof v === "boolean" ? v : undefined);
const num = (v: unknown, min: number, max: number) => (typeof v === "number" && Number.isInteger(v) && v >= min && v <= max ? v : undefined);

export function sanitizeConfig(raw: unknown): RemoteConfig {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const cfg: RemoteConfig = {};
  const min = num(r.minPlayers, 2, 12), max = num(r.maxPlayers, 2, 20);
  if (min) cfg.minPlayers = min;
  if (max) cfg.maxPlayers = Math.max(max, min ?? 2);
  cfg.levels = { unfiltered: bool(r.levelUnfiltered), exposed: bool(r.levelExposed), "no-filter": bool(r.levelNoFilter) };
  cfg.conditions = { solo: bool(r.condSolo), group: bool(r.condGroup), comparison: bool(r.condComparison), majority: bool(r.condMajority), wildcard: bool(r.condWildcard) };
  return cfg;
}
