// SUN-DIVER — PERIHELION BANK: twelve named waves, one quota each.
// Every wave lasts 24 seconds and demands at least one positive bank.
// Shard and hazard layouts come from the wave's seeded PRNG, so the same
// wave always spawns the same field — and a trickle spawns fresh shards
// every 3 seconds so the field never runs dry mid-wave.
import { BANK_R, OUTER_ORBIT_R } from './orbit.js';
import { buildWaveHazards } from './hazards.js';
import { waveRng, randRange } from './rng.js';

export const WAVE_SECONDS = 24;
export const WAVE_FRAMES = WAVE_SECONDS * 60;
export const WAVE_NAMES = [
  'DRIFT', 'INNER RING', 'BELT', 'SHARD STREAM', 'CROSSFIRE', 'COMET WAKE',
  'FLARE', 'DOUBLE BELT', 'SOLAR WIND', 'SHADOW PASS', 'CORONA', 'ECLIPSE',
];

/** Spawn one wave's shards + hazards into the state (deterministic). */
export function spawnWave(state, wave, cycle) {
  const rng = waveRng(wave * 7 + cycle, cycle);
  const dense = wave === 4 || wave === 12;
  const innerCount = 6 + wave + (dense ? 10 : 0);
  const outerCount = 8 + wave;
  const shards = [];
  for (let i = 0; i < innerCount; i++) {
    const a = randRange(rng, 0, Math.PI * 2);
    const r = randRange(rng, 100, 210);
    shards.push({ x: 640 + Math.cos(a) * r, y: 360 + Math.sin(a) * r, r, inner: true, pulse: randRange(rng, 0, Math.PI * 2) });
  }
  for (let i = 0; i < outerCount; i++) {
    const a = randRange(rng, 0, Math.PI * 2);
    const r = randRange(rng, 240, 300);
    shards.push({ x: 640 + Math.cos(a) * r, y: 360 + Math.sin(a) * r, r, inner: false, pulse: randRange(rng, 0, Math.PI * 2) });
  }
  state.shards = shards;
  state.hazards = buildWaveHazards(wave, cycle, state.surge);
  state.wave = wave;
  state.cycle = cycle;
  state.waveFrame = 0;
  state.waveBanked = false;
  state.quotaMissed = false;
}

/** Trickle: every 3 s (180 frames) add one inner + one outer shard, cap 40. */
export function trickleShards(state) {
  if (state.waveFrame % 180 !== 0 || state.waveFrame === 0) return;
  if (state.shards.length >= 40) return;
  const rng = waveRng(state.wave * 31 + state.cycle, state.waveFrame);
  const a1 = randRange(rng, 0, Math.PI * 2);
  const r1 = randRange(rng, 100, 210);
  state.shards.push({ x: 640 + Math.cos(a1) * r1, y: 360 + Math.sin(a1) * r1, r: r1, inner: true, pulse: 0 });
  const a2 = randRange(rng, 0, Math.PI * 2);
  const r2 = randRange(rng, 240, 300);
  state.shards.push({ x: 640 + Math.cos(a2) * r2, y: 360 + Math.sin(a2) * r2, r: r2, inner: false, pulse: 0 });
}

/** Wave label for the HUD, e.g. "WAVE 07/12 — FLARE". */
export function waveLabel(state) {
  const n = String(state.wave).padStart(2, '0');
  return 'WAVE ' + n + '/12 — ' + WAVE_NAMES[state.wave - 1];
}

/** Quota status line for the HUD. */
export function quotaLabel(state) {
  return state.waveBanked ? 'QUOTA MET' : 'BANK 1× TO KEEP QUOTA';
}

/** Advance past a finished wave. Returns 'next' or 'cycle' (after wave 12). */
export function advanceWave(state) {
  if (state.wave < 12) {
    spawnWave(state, state.wave + 1, state.cycle);
    return 'next';
  }
  spawnWave(state, 1, state.cycle + 1);
  return 'cycle';
}
