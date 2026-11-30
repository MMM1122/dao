/** Deterministic seeded randomness — reuses the app-wide PRNG utilities. */
export { mulberry32, normal, deriveSeed, hashSeed, shuffle, freshSeed, type RNG } from "@/lib/random/prng";
