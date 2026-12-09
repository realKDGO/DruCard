import type { Condition, Level } from "./types";

/** Single place to rename the product. */
export const APP_NAME = "DEALT";
export const APP_TAGLINE = "Pass the phone. Draw a card. Answer honestly.";
export const STORAGE_KEY = "dealt:state:v1";
export const SHUFFLE_ATTEMPTS = 3;
export const NAME_MAX = 24;
export const DEFAULT_MIN_PLAYERS = 2;
export const DEFAULT_MAX_PLAYERS = 12;
export const HARD_MAX_PLAYERS = 20;
export const HISTORY_CAP = 2000;

export const LEVELS: Level[] = ["unfiltered", "exposed", "no-filter"];
export const CONDITIONS: Condition[] = ["solo", "group", "comparison", "majority", "wildcard"];

export const LEVEL_META: Record<Level, { label: string; short: string; number: number; blurb: string; color: string }> = {
  unfiltered: { label: "Unfiltered", short: "Level 1", number: 1, blurb: "Unexpected, funny and unusual.", color: "#7dd3fc" },
  exposed: { label: "Exposed", short: "Level 2", number: 2, blurb: "Personal and socially honest.", color: "#c4b5fd" },
  "no-filter": { label: "No Filter", short: "Level 3", number: 3, blurb: "Hard choices with no clean answer.", color: "#fda4af" },
};

export const CONDITION_META: Record<Condition, { label: string; how: string }> = {
  solo: { label: "Solo", how: "The selected player answers on their own. Everyone else just listens." },
  group: { label: "Group", how: "Everyone answers the same question. The selected player goes first." },
  comparison: { label: "Comparison", how: "Two players answer separately, then compare what they said." },
  majority: { label: "Majority", how: "Everyone votes at the same time. Tally the votes below." },
  wildcard: { label: "Wildcard", how: "The normal format changes. Follow the twist on this card." },
};

export const DEFAULT_MAJORITY_OPTIONS: [string, string] = ["Yes", "No"];
export const APP_VERSION: string = typeof __APP_VERSION__ === "string" ? __APP_VERSION__ : "dev";
declare const __APP_VERSION__: string;
