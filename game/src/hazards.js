// SUN-DIVER — PERIHELION BANK: six hazard types, all deterministic.
// Every hazard layout is a pure function of (wave, cycle, surge, frame): the
// seeded PRNG places them at wave spawn, and their motion is a closed-form
// function of the frame number. No wall-clock, no unseeded randomness anywhere.
import { CENTER_X, CENTER_Y, STAR_HIT_R, BANK_R, OUTER_ORBIT_R, dist, angleDiff } from './orbit.js';
import { waveRng, randRange, randInt } from './rng.js';

export const FLARE_TELEGRAPH_FRAMES = 30; // 0.5 s warning pulse
export const FLARE_JET_FRAMES = 48; // 0.8 s of live fire
export const WIND_PUSH = 60; // px/s radial shove (not lethal by itself)
export const MOTE_PULL = 40; // px/s pull inside 90 px
export const MOTE_PULL_R = 90;
export const COMET_HIT_R = 12;
export const MOTE_HIT_R = 14;

/** Build every hazard of one wave from its seeded PRNG. */
export function buildWaveHazards(wave, cycle, surge) {
  const rng = waveRng(wave, cycle);
  const speedMul = wave === 12 ? 1.25 : 1.0;
  const rocks = [];
  const belts = [];
  const flares = [];
  const comets = [];
  const winds = [];
  const motes = [];

  const rockCount = 1 + wave + surge * 2;
  for (let i = 0; i < rockCount; i++) {
    rocks.push({
      kind: 'rock',
      // Wave 1 is the gentle intro: its rocks stay in the outer band
      // (240–300 px), so the hot zone is free for first dives.
      ringR: wave === 1 ? randRange(rng, 240, 300) : randRange(rng, 130, 300),
      angle0: randRange(rng, 0, Math.PI * 2),
      drift: randRange(rng, 0.05, 0.16) * (rng() < 0.5 ? -1 : 1) * speedMul,
      r: randRange(rng, 10, 16),
    });
  }

  if (wave === 3 || wave === 6 || wave === 8 || wave === 10 || wave === 11 || wave === 12) {
    const beltCount = wave === 8 || wave === 12 ? 2 : 1;
    for (let b = 0; b < beltCount; b++) {
      const gap = randRange(rng, Math.PI / 3, Math.PI / 2);
      const gapAt = randRange(rng, 0, Math.PI * 2);
      const stones = [];
      const n = 9 + wave;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        let d = a - gapAt;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        if (Math.abs(d) < gap / 2) continue;
        stones.push({ a, r: randRange(rng, 9, 13) });
      }
      belts.push({
        kind: 'belt',
        ringR: b === 1 ? randRange(rng, 250, 290) : randRange(rng, 140, 200),
        spin: randRange(rng, 0.12, 0.3) * (b === 1 ? -1 : 1) * speedMul,
        stones,
      });
    }
  }

  if (wave === 7 || wave === 11 || wave === 12) {
    const flareCount = wave === 12 ? 3 : 2;
    for (let i = 0; i < flareCount; i++) {
      flares.push({
        kind: 'flare',
        angle: randRange(rng, 0, Math.PI * 2),
        startFrame: 120 + i * 360 + randInt(rng, 0, 120),
        halfWidth: randRange(rng, 0.09, 0.14),
      });
    }
  }

  if (wave === 5 || wave === 6 || wave === 7 || wave === 9 || wave === 11 || wave === 12) {
    const cometCount = (wave === 12 ? 4 : 2) + surge;
    for (let i = 0; i < cometCount; i++) {
      const fromLeft = rng() < 0.5;
      const fromTop = rng() < 0.5;
      const speed = randRange(rng, 200, 320) * speedMul;
      const sx = fromLeft ? -40 : 1320;
      const sy = randRange(rng, 60, 660);
      const tx = fromLeft ? 1320 : -40;
      const ty = fromTop ? randRange(rng, 60, 300) : randRange(rng, 420, 660);
      const dx = tx - sx;
      const dy = ty - sy;
      const len = Math.sqrt(dx * dx + dy * dy);
      comets.push({
        kind: 'comet',
        startFrame: 60 + i * 300 + randInt(rng, 0, 120),
        sx, sy,
        vx: (dx / len) * speed,
        vy: (dy / len) * speed,
      });
    }
  }

  if (wave === 9 || wave === 11 || wave === 12) {
    const bandCount = wave === 12 ? 2 : 1;
    for (let i = 0; i < bandCount; i++) {
      winds.push({
        kind: 'wind',
        // The inward gale starts at r 85 — inside the bank ring — so a
        // sustained shove can drive the craft into the star (r < 88).
        // The outer band (W12) pushes outward instead.
        rMin: i === 1 ? 240 : 85,
        rMax: i === 1 ? 300 : 210,
        dir: i === 1 ? 1 : -1,
      });
    }
  }

  if (wave === 10 || wave === 12) {
    const moteCount = wave === 12 ? 2 : 1;
    for (let i = 0; i < moteCount; i++) {
      motes.push({
        kind: 'mote',
        ringR: randRange(rng, 120, 200),
        angle0: randRange(rng, 0, Math.PI * 2),
        omega: randRange(rng, 0.25, 0.5) * (rng() < 0.5 ? -1 : 1),
      });
    }
  }

  return { rocks, belts, flares, comets, winds, motes };
}

/** Rock position at a frame (pure function of frame). */
export function rockPosition(rock, frame) {
  const a = rock.angle0 + rock.drift * (frame / 60);
  return { x: CENTER_X + Math.cos(a) * rock.ringR, y: CENTER_Y + Math.sin(a) * rock.ringR };
}

/** Belt stone position at a frame. */
export function beltStonePosition(belt, stone, frame) {
  const a = stone.a + belt.spin * (frame / 60);
  return { x: CENTER_X + Math.cos(a) * belt.ringR, y: CENTER_Y + Math.sin(a) * belt.ringR };
}

/** Flare phase at a frame: 'idle' | 'telegraph' | 'jet'. */
export function flarePhase(flare, waveFrame) {
  const rel = waveFrame - flare.startFrame;
  if (rel < 0) return 'idle';
  if (rel < FLARE_TELEGRAPH_FRAMES) return 'telegraph';
  if (rel < FLARE_TELEGRAPH_FRAMES + FLARE_JET_FRAMES) return 'jet';
  return 'done';
}

/** Cross-comet position at a frame; null before it spawns or after it leaves. */
export function cometPosition(comet, waveFrame) {
  const t = (waveFrame - comet.startFrame) / 60;
  if (t < 0) return null;
  const x = comet.sx + comet.vx * t;
  const y = comet.sy + comet.vy * t;
  if (x < -60 || x > 1340 || y < -60 || y > 780) return null;
  return { x, y };
}

/** Gravity-mote position at a frame. */
export function motePosition(mote, frame) {
  const a = mote.angle0 + mote.omega * (frame / 60);
  return { x: CENTER_X + Math.cos(a) * mote.ringR, y: CENTER_Y + Math.sin(a) * mote.ringR };
}

/** Radial wind push (px/s) on the craft: +60 outward or −60 inward per band. */
export function windPush(state) {
  let push = 0;
  for (const w of state.hazards.winds) {
    if (state.r >= w.rMin && state.r <= w.rMax) push += w.dir * WIND_PUSH;
  }
  return push;
}

/** Pull vector (px/s) from gravity motes within 90 px of the craft. */
export function motePull(state, cx, cy) {
  let px = 0;
  let py = 0;
  for (const m of state.hazards.motes) {
    const mp = motePosition(m, state.frame);
    const d = dist(cx, cy, mp.x, mp.y);
    if (d > 0 && d < MOTE_PULL_R) {
      px += ((mp.x - cx) / d) * MOTE_PULL;
      py += ((mp.y - cy) / d) * MOTE_PULL;
    }
  }
  return { px, py };
}

/**
 * First lethal hazard touching the craft, or null. Checked only while playing
 * and not invulnerable. The returned string names the cause for the HUD.
 */
export function hazardHit(state, cx, cy) {
  if (state.r < STAR_HIT_R) return 'TOUCHED THE STAR';
  for (const rock of state.hazards.rocks) {
    const p = rockPosition(rock, state.frame);
    if (dist(cx, cy, p.x, p.y) < rock.r + 10) return 'HIT BY DRIFT ROCK';
  }
  for (const belt of state.hazards.belts) {
    for (const stone of belt.stones) {
      const p = beltStonePosition(belt, stone, state.frame);
      if (dist(cx, cy, p.x, p.y) < stone.r + 10) return 'HIT BY BELT ROCK';
    }
  }
  for (const flare of state.hazards.flares) {
    if (flarePhase(flare, state.waveFrame) !== 'jet') continue;
    if (state.r >= STAR_HIT_R && state.r <= 260 && angleDiff(state.angle, flare.angle) < flare.halfWidth) {
      return 'HIT BY FLARE JET';
    }
  }
  for (const comet of state.hazards.comets) {
    const p = cometPosition(comet, state.waveFrame);
    if (p && dist(cx, cy, p.x, p.y) < COMET_HIT_R + 10) return 'HIT BY CROSS COMET';
  }
  for (const mote of state.hazards.motes) {
    const p = motePosition(mote, state.frame);
    if (dist(cx, cy, p.x, p.y) < MOTE_HIT_R + 10) return 'HIT BY GRAVITY MOTE';
  }
  return null;
}
