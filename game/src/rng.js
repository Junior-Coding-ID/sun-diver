// SUN-DIVER — PERIHELION BANK: seeded random numbers (determinism core).
// mulberry32 with the locked seed 20261202. Every random choice in the game
// (shard placement, hazard layout, wave patterns) comes from here — never from
// any unseeded source or wall-clock, so two runs with the same input
// produce the same dossier bytes.
export const GAME_SEED = 20261202;

/** mulberry32: a small deterministic PRNG. Returns a function yielding [0, 1). */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh PRNG for one wave: seed mixes the game seed, wave number and cycle. */
export function waveRng(wave, cycle) {
  return mulberry32((GAME_SEED + wave * 100003 + cycle * 9176) >>> 0);
}

/** Random number in [min, max) from a PRNG function. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random integer in [min, max] from a PRNG function. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick one element of an array with a PRNG function. */
export function randPick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
