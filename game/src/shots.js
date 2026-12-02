// SUN-DIVER — PERIHELION BANK: deterministic pose hook for screenshots.
// applyPose puts the game into an exact frozen state (wave, scores, lives,
// graze, craft radius/angle, hazards, callout) and renders one frame, so a
// screenshot is always a real render of the game's own code — never edited
// or composited. The hook stays in the shipped game: it only answers when
// called, and it changes nothing during normal play.
import { spawnWave } from './patterns.js';
import { CENTER_X, CENTER_Y } from './orbit.js';

/** Build a trail arc from rFrom to rTo at the craft's angle (dive -> bank). */
function arcTrail(state, rFrom, rTo) {
  const trail = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const r = rFrom + ((rTo - rFrom) * i) / steps;
    trail.push({
      x: CENTER_X + Math.cos(state.angle) * r,
      y: CENTER_Y + Math.sin(state.angle) * r,
    });
  }
  return trail;
}

/**
 * Freeze the game in a posed state. `pose` may set: wave, cycle, secured,
 * unbanked, graze, lives, r, angle, callout, phase ('playing' | 'gameover'),
 * deathCause, shardsCollected, banks, bestGraze, trailFrom, trailTo, hold.
 * Wave hazards and shards respawn deterministically for the posed wave.
 */
export function applyPose(state, pose) {
  const wave = pose.wave ?? 7;
  const cycle = pose.cycle ?? 1;
  spawnWave(state, wave, cycle);
  state.phase = pose.phase ?? 'playing';
  state.secured = pose.secured ?? 0;
  state.unbanked = pose.unbanked ?? 0;
  state.graze = pose.graze ?? 1;
  state.bestGraze = Math.max(state.bestGraze, pose.graze ?? 1, pose.bestGraze ?? 1);
  state.lives = pose.lives ?? 3;
  state.r = pose.r ?? 164;
  state.angle = pose.angle ?? -Math.PI / 2;
  state.banks = pose.banks ?? 0;
  state.shardsCollected = pose.shardsCollected ?? 0;
  state.waveBanked = pose.waveBanked ?? state.unbanked === 0;
  state.waveFrame = pose.waveFrame ?? 600;
  state.frame = pose.frame ?? 600;
  state.hold = pose.hold ?? false;
  state.callout = pose.callout ?? '';
  state.calloutUntil = pose.callout ? state.frame + 600 : 0;
  state.deathCause = pose.deathCause ?? '';
  state.invulnerableUntil = 0;
  state.paused = false;
  if (pose.trailFrom !== undefined && pose.trailTo !== undefined) {
    state.trail = arcTrail(state, pose.trailFrom, pose.trailTo);
  } else {
    state.trail = [];
  }
  state.frozen = true;
  return state;
}

/** Unfreeze and return to live play (used after a posed screenshot). */
export function clearPose(state) {
  state.frozen = false;
  state.callout = '';
  state.calloutUntil = 0;
}

/** Expose the hook on window for the capture script and play-tests. */
export function attachShotsHook(state) {
  if (typeof window === 'undefined') return;
  window.__SUN_DIVER__ = {
    state,
    applyPose: (pose) => applyPose(state, pose),
    clearPose: () => clearPose(state),
  };
}
