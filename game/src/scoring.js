// SUN-DIVER — PERIHELION BANK: two-bucket scoring.
// Shards go to UNBANKED (at risk). Crossing the bank ring (220 px) outward
// moves UNBANKED into SECURED — that is the only way points become safe.
// Dying wipes UNBANKED. Graze (x1–x8) multiplies inner shards only and resets
// to x1 on death, never on banking: banking is safe, dying is what costs.
import { BANK_R } from './orbit.js';

export const GRAZE_TICK = 0.25;
export const GRAZE_MAX = 8;
export const INNER_SHARD_BASE = 100;
export const OUTER_SHARD_VALUE = 25;
export const QUOTA_PENALTY = 500;
export const START_LIVES = 3;

/** Format a score with a thousands separator (24,800). */
export function fmtScore(n) {
  return String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/** Graze ticks while the craft sits in the hot zone (88 < r <= 220). */
export function tickGraze(state, dt) {
  if (state.r > 88 && state.r <= BANK_R) {
    // Counted in whole frames (15 frames = 0.25 s at 60 Hz): exact, no
    // floating-point drift at the tick boundary.
    state.grazeFrames = (state.grazeFrames ?? 0) + 1;
    while (state.grazeFrames >= 15) {
      state.grazeFrames -= 15;
      if (state.graze < GRAZE_MAX) {
        state.graze += 1;
        if (state.graze > state.bestGraze) state.bestGraze = state.graze;
      }
    }
  } else {
    state.grazeFrames = 0;
  }
}

/** Value of one shard: inner shards pay 100 x graze, outer shards pay 25 flat. */
export function shardValue(shard, graze) {
  return shard.inner ? INNER_SHARD_BASE * graze : OUTER_SHARD_VALUE;
}

/** Collect a shard: its value lands in UNBANKED (still at risk). */
export function collectShard(state, shard) {
  const value = shardValue(shard, state.graze);
  state.unbanked += value;
  state.shardsCollected += 1;
  return value;
}

/**
 * Crossing the bank ring outward with UNBANKED > 0 banks it: SECURED grows,
 * UNBANKED empties, the wave quota is met. Returns the banked amount (0 when
 * nothing banks). `prevR` is the radius before this frame's step.
 */
export function tryBank(state, prevR) {
  if (prevR <= BANK_R && state.r > BANK_R && state.unbanked > 0) {
    const amount = state.unbanked;
    state.secured += amount;
    state.unbanked = 0;
    state.banks += 1;
    state.waveBanked = true;
    state.callout = 'BANKING +' + fmtScore(amount);
    state.calloutUntil = state.frame + 90;
    return amount;
  }
  return 0;
}

/**
 * Wave quota: every wave needs at least one positive bank. A missed quota
 * burns UNBANKED, fines SECURED by 500 (floored at 0) and surges the next
 * wave with extra hazards. It never costs a life — only collisions do.
 */
export function applyQuotaMiss(state) {
  state.unbanked = 0;
  state.secured = Math.max(0, state.secured - QUOTA_PENALTY);
  state.surge += 1;
  state.quotaMissed = true;
  state.callout = 'QUOTA MISSED −500';
  state.calloutUntil = state.frame + 120;
}

/** Death: UNBANKED burns, graze resets to x1, one life is lost. */
export function recordDeath(state, cause) {
  state.unbanked = 0;
  state.graze = 1;
  state.grazeFrames = 0;
  state.lives -= 1;
  state.deathCause = cause;
  state.invulnerableUntil = state.frame + 120;
}
