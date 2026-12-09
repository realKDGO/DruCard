/**
 * Fair randomness helpers.
 *
 * - Uses crypto.getRandomValues when available (browsers, Node 20+).
 * - randomInt uses rejection sampling, so there is no modulo bias.
 * - shuffle is Fisher-Yates driven by randomInt, so every permutation is equally likely.
 */
export type Uint32Source = () => number;

export const cryptoUint32: Uint32Source = () => {
  const c: Crypto | undefined = (globalThis as { crypto?: Crypto }).crypto;
  if (c && typeof c.getRandomValues === "function") {
    const buf = new Uint32Array(1);
    c.getRandomValues(buf);
    return buf[0];
  }
  // Fallback for very old environments. Still uniform over 32 bits.
  return ((Math.random() * 0x10000) << 16 | (Math.random() * 0x10000)) >>> 0;
};

/** Uniform integer in [0, max). Throws for max < 1 or max > 2^32. */
export function randomInt(max: number, source: Uint32Source = cryptoUint32): number {
  if (!Number.isInteger(max) || max < 1 || max > 0x100000000) throw new RangeError("max must be an integer in [1, 2^32]");
  if (max === 1) return 0;
  const range = 0x100000000;
  const limit = range - (range % max); // largest multiple of max that fits
  let x = source();
  while (x >= limit) x = source(); // reject the biased tail
  return x % max;
}

/** Returns a new array in uniformly random order. The input is not modified. */
export function shuffle<T>(items: readonly T[], source: Uint32Source = cryptoUint32): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, source);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pickOne<T>(items: readonly T[], source: Uint32Source = cryptoUint32): T {
  if (!items.length) throw new RangeError("Cannot pick from an empty list");
  return items[randomInt(items.length, source)];
}

export const newId = (prefix = "id"): string => {
  const a = cryptoUint32().toString(36), b = cryptoUint32().toString(36);
  return `${prefix}_${a}${b}`;
};
