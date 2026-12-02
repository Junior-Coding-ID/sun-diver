// SUN-DIVER — PERIHELION BANK: game state machine and fixed-timestep loop.
// TITLE -> PLAYING -> GAMEOVER -> (R) PLAYING. One rule: HOLD dives toward
// the star, RELEASE climbs out; shards pay into UNBANKED, and only crossing
// the green bank ring outward locks them into SECURED. stepGame is pure
// (frame number + seeded waves only), so the same inputs always replay the
// same state — the Node test harness drives it headlessly.
import { CENTER_X, CENTER_Y, OUTER_ORBIT_R, stepOrbit, craftPosition, dist } from './orbit.js';
import { tickGraze, collectShard, tryBank, applyQuotaMiss, recordDeath, START_LIVES } from './scoring.js';
import { hazardHit, windPush, motePull } from './hazards.js';
import { spawnWave, trickleShards, advanceWave, WAVE_FRAMES } from './patterns.js';
import { createInput, attachInput, readHold } from './input.js';
import { drawWorld, updateHud } from './render.js';
import { beepShard, chimeBank, flareWarning, thudDeath, waveStart, buzzQuota, toggleMute } from './audio.js';
import { attachShotsHook } from './shots.js';

export const DT = 1 / 60;

/** Sound only after boot() wires the browser; the Node harness stays silent. */
let soundOn = false;

export function createGameState() {
  return {
    phase: 'title',
    frame: 0,
    waveFrame: 0,
    angle: -Math.PI / 2,
    r: OUTER_ORBIT_R,
    hold: false,
    lives: START_LIVES,
    secured: 0,
    unbanked: 0,
    graze: 1,
    grazeFrames: 0,
    bestGraze: 1,
    banks: 0,
    shardsCollected: 0,
    wave: 1,
    cycle: 1,
    waveBanked: false,
    surge: 0,
    quotaMissed: false,
    invulnerableUntil: 0,
    deathCause: '',
    callout: '',
    calloutUntil: 0,
    paused: false,
    frozen: false,
    trail: [],
    shards: [],
    hazards: { rocks: [], belts: [], flares: [], comets: [], winds: [], motes: [] },
  };
}

/** Reset everything and start wave 1. Instant: no loading screen, no delay. */
export function startGame(state) {
  const fresh = createGameState();
  for (const k of Object.keys(fresh)) state[k] = fresh[k];
  state.phase = 'playing';
  spawnWave(state, 1, 1);
  if (soundOn) waveStart();
}

/** Move the state to a phase (title / playing / gameover). */
export function setState(state, phase) {
  state.phase = phase;
}

/** One fixed 60 Hz step. Pure except for sound calls (guarded by soundOn). */
export function stepGame(state, hold) {
  if (state.phase !== 'playing' || state.paused || state.frozen) return;
  state.frame += 1;
  state.waveFrame += 1;
  const prevR = state.r;

  const push = windPush(state);
  stepOrbit(state, DT, hold, push);

  const pos = craftPosition(state);
  const pull = motePull(state, pos.x, pos.y);
  if (pull.px !== 0 || pull.py !== 0) {
    const nx = pos.x + pull.px * DT;
    const ny = pos.y + pull.py * DT;
    state.r = Math.min(OUTER_ORBIT_R, Math.max(60, dist(nx, ny, CENTER_X, CENTER_Y)));
    state.angle = Math.atan2(ny - CENTER_Y, nx - CENTER_X);
  }

  const now = craftPosition(state);
  state.trail.push({ x: now.x, y: now.y });
  if (state.trail.length > 24) state.trail.shift();

  tickGraze(state, DT);

  for (let i = state.shards.length - 1; i >= 0; i--) {
    const shard = state.shards[i];
    if (dist(now.x, now.y, shard.x, shard.y) < 28) {
      collectShard(state, shard);
      state.shards.splice(i, 1);
      if (soundOn) beepShard(state.graze);
    }
  }

  if (tryBank(state, prevR) > 0 && soundOn) chimeBank();

  if (state.frame >= state.invulnerableUntil) {
    const cause = hazardHit(state, now.x, now.y);
    if (cause) {
      recordDeath(state, cause);
      if (soundOn) thudDeath();
      state.trail = [];
      if (state.lives <= 0) {
        state.phase = 'gameover';
      } else {
        state.r = OUTER_ORBIT_R;
      }
    }
  }

  if (state.phase !== 'playing') return;

  for (const flare of state.hazards.flares) {
    if (state.waveFrame === flare.startFrame && soundOn) flareWarning();
  }

  trickleShards(state);

  if (state.waveFrame >= WAVE_FRAMES) {
    if (!state.waveBanked) {
      applyQuotaMiss(state);
      if (soundOn) buzzQuota();
    }
    advanceWave(state);
    if (soundOn) waveStart();
  }
}

/** Wire the browser: input, HUD, render loop, pose hook. Returns the state. */
export function boot(canvas, dom) {
  const state = createGameState();
  spawnWave(state, 1, 1);
  const input = createInput();
  soundOn = true;
  attachInput(input, window, {
    onStart: () => {
      if (state.phase === 'title') startGame(state);
    },
    onRestart: () => {
      if (state.phase === 'gameover' || state.phase === 'playing') startGame(state);
    },
    onToggleMute: () => toggleMute(),
    onTogglePause: () => {
      if (state.phase === 'playing') state.paused = !state.paused;
    },
    onPointerDown: () => {
      if (state.phase === 'title') startGame(state);
    },
  });
  attachShotsHook(state);
  const ctx = canvas.getContext('2d');
  let last = 0;
  let acc = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (!last) last = t;
    let elapsed = t - last;
    last = t;
    if (elapsed > 250) elapsed = 250;
    acc += elapsed;
    while (acc >= 1000 / 60) {
      acc -= 1000 / 60;
      state.hold = readHold(input);
      stepGame(state, state.hold);
    }
    drawWorld(ctx, state, state.hold);
    updateHud(state, dom);
  }
  requestAnimationFrame(frame);
  return state;
}
