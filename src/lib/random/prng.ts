/**
 * Deterministic seeded pseudo-random number generation.
 * mulberry32: small, fast, 32-bit state; good enough for illustrative simulation
 * (not for cryptography). Same seed → same sequence on every platform.
 */
export type RNG = () => number;

export function mulberry32(seed: number): RNG {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Hash a string or number into a 32-bit seed (FNV-1a). */
export function hashSeed(input: string | number): number {
  const s = String(input);
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Derive an independent sub-stream seed (so agent-internal randomness never touches the environment stream). */
export function deriveSeed(seed: number, stream: string): number {
  return hashSeed(`${seed >>> 0}:${stream}`);
}

/** Standard normal via Box–Muller. */
export function normal(rng: RNG): number {
  let u = 0;
  let v = 0;
  while (u === 0) u = rng();
  while (v === 0) v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** Fisher–Yates shuffle (returns a new array). */
export function shuffle<T>(arr: readonly T[], rng: RNG): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Non-deterministic seed from the browser's crypto RNG (falls back to Math.random). */
export function freshSeed(): number {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const b = new Uint32Array(1);
    crypto.getRandomValues(b);
    return b[0] >>> 0;
  }
  return Math.floor(Math.random() * 2 ** 32) >>> 0;
}
