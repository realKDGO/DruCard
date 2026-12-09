import { NAME_MAX } from "../config";
import type { Player } from "../types";

export const tidyName = (s: string) => s.replace(/\s+/g, " ").trim();
export const nameKey = (s: string) => tidyName(s).normalize("NFKC").toLocaleLowerCase();

/** Returns an error message, or null when the name is acceptable. */
export function validateName(raw: string, players: Player[], max: number, ignoreId?: string): string | null {
  const name = tidyName(raw);
  if (!name) return "Enter a name.";
  if (name.length > NAME_MAX) return `Use ${NAME_MAX} characters or fewer.`;
  if (players.some((p) => p.id !== ignoreId && nameKey(p.name) === nameKey(name))) return "That name is already taken.";
  if (!ignoreId && players.length >= max) return `Up to ${max} players.`;
  return null;
}
