// SUN-DIVER — PERIHELION BANK: local test harness (Node, no browser).
// Run: node --test tests/test-sundiver.mjs
// Asserts every locked number in the spec: dive 80 px/s, exit 125 px/s,
// clamp r >= 92, graze +1 per 0.25 s, shard 100 x graze / 25 flat,
// bank at 220 px, quota penalty, death reset, determinism.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32, waveRng } from '../game/src/rng.js';
import { stepOrbit, craftPosition } from '../game/src/orbit.js';
import { tickGraze, collectShard, tryBank, applyQuotaMiss, recordDeath, shardValue } from '../game/src/scoring.js';
import { buildWaveHazards, flarePhase, windPush, FLARE_TELEGRAPH_FRAMES, FLARE_JET_FRAMES } from '../game/src/hazards.js';
import { spawnWave, WAVE_FRAMES } from '../game/src/patterns.js';

function baseState(over = {}) {
  return {
    frame: 0, waveFrame: 0, angle: 0, r: 310, hold: false,
    lives: 3, secured: 0, unbanked: 0, graze: 1, grazeClock: 0,
    bestGraze: 1, banks: 0, shardsCollected: 0, wave: 1, cycle: 1,
    waveBanked: false, surge: 0, quotaMissed: false,
    invulnerableUntil: 0, deathCause: '', callout: '', calloutUntil: 0,
    shards: [], hazards: { rocks: [], belts: [], flares: [], comets: [], winds: [], motes: [] },
    ...over,
  };
}

test('dive: HOLD drops r by 80 px/s (60 frames = 80 px)', () => {
  const s = baseState({ r: 310 });
  for (let i = 0; i < 60; i++) stepOrbit(s, 1 / 60, true, 0);
  assert.equal(Math.round(s.r), 230);
});

test('exit: RELEASE climbs r by 125 px/s (60 frames = 125 px)', () => {
  const s = baseState({ r: 92 });
  for (let i = 0; i < 60; i++) stepOrbit(s, 1 / 60, false, 0);
  assert.equal(Math.round(s.r), 217);
});

test('dive clamps at r = 92 (star can never be touched by diving)', () => {
  const s = baseState({ r: 310 });
  for (let i = 0; i < 600; i++) stepOrbit(s, 1 / 60, true, 0);
  assert.equal(s.r, 92);
});

test('wind push CAN drive r below 92 (only a shove kills by star)', () => {
  const s = baseState({ r: 92 });
  for (let i = 0; i < 30; i++) stepOrbit(s, 1 / 60, true, -60);
  assert.ok(s.r < 88, 'wind drove r to ' + s.r);
});

test('auto-orbit advances 1.0 rad/s', () => {
  const s = baseState({ angle: 0 });
  for (let i = 0; i < 60; i++) stepOrbit(s, 1 / 60, false, 0);
  assert.ok(Math.abs(s.angle - 1.0) < 1e-9);
});

test('graze: +1 per 0.25 s in the hot zone, capped at x8', () => {
  const s = baseState({ r: 150, graze: 1 });
  for (let i = 0; i < 15; i++) tickGraze(s, 1 / 60);
  assert.equal(s.graze, 2);
  for (let i = 0; i < 45; i++) tickGraze(s, 1 / 60);
  assert.equal(s.graze, 5); // 60 frames total = 1.0 s = 4 ticks from x1
  for (let i = 0; i < 600; i++) tickGraze(s, 1 / 60);
  assert.equal(s.graze, 8);
});

test('graze does not tick outside the hot zone', () => {
  const s = baseState({ r: 280, graze: 3 });
  for (let i = 0; i < 120; i++) tickGraze(s, 1 / 60);
  assert.equal(s.graze, 3);
});

test('shard values: inner 100 x graze, outer 25 flat', () => {
  assert.equal(shardValue({ inner: true }, 8), 800);
  assert.equal(shardValue({ inner: true }, 1), 100);
  assert.equal(shardValue({ inner: false }, 8), 25);
  const s = baseState({ graze: 8 });
  assert.equal(collectShard(s, { inner: true }), 800);
  assert.equal(s.unbanked, 800);
  assert.equal(collectShard(s, { inner: false }), 25);
  assert.equal(s.unbanked, 825);
});

test('bank: crossing 220 px outward banks UNBANKED into SECURED', () => {
  const s = baseState({ r: 221, unbanked: 1800 });
  const got = tryBank(s, 219);
  assert.equal(got, 1800);
  assert.equal(s.secured, 1800);
  assert.equal(s.unbanked, 0);
  assert.equal(s.banks, 1);
  assert.equal(s.waveBanked, true);
});

test('bank: crossing inward does NOT bank', () => {
  const s = baseState({ r: 219, unbanked: 1800 });
  assert.equal(tryBank(s, 221), 0);
  assert.equal(s.secured, 0);
  assert.equal(s.unbanked, 1800);
});

test('quota miss: UNBANKED burns, SECURED -500 floored at 0, surge +1', () => {
  const s = baseState({ secured: 800, unbanked: 300, surge: 0 });
  applyQuotaMiss(s);
  assert.equal(s.unbanked, 0);
  assert.equal(s.secured, 300);
  assert.equal(s.surge, 1);
  const t = baseState({ secured: 200, unbanked: 0 });
  applyQuotaMiss(t);
  assert.equal(t.secured, 0);
});

test('death: UNBANKED burns, graze resets to x1, one life lost', () => {
  const s = baseState({ unbanked: 900, graze: 8, lives: 3, frame: 500 });
  recordDeath(s, 'HIT BY FLARE JET');
  assert.equal(s.unbanked, 0);
  assert.equal(s.graze, 1);
  assert.equal(s.lives, 2);
  assert.equal(s.deathCause, 'HIT BY FLARE JET');
  assert.equal(s.invulnerableUntil, 620);
});

test('determinism: same wave spawns identical hazards twice', () => {
  const a = buildWaveHazards(7, 1, 0);
  const b = buildWaveHazards(7, 1, 0);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  const c = buildWaveHazards(7, 1, 1);
  assert.notEqual(JSON.stringify(a), JSON.stringify(c), 'surge changes the field');
});

test('determinism: PRNG streams repeat from the same seed', () => {
  const a = mulberry32(20261202);
  const b = mulberry32(20261202);
  for (let i = 0; i < 100; i++) assert.equal(a(), b());
  const w1 = waveRng(7, 1);
  const w2 = waveRng(7, 1);
  assert.equal(w1(), w2());
});

test('flare: idle -> telegraph (0.5 s) -> jet (0.8 s) -> done', () => {
  const flare = { angle: 1, startFrame: 120, halfWidth: 0.1 };
  assert.equal(flarePhase(flare, 0), 'idle');
  assert.equal(flarePhase(flare, 120), 'telegraph');
  assert.equal(flarePhase(flare, 120 + FLARE_TELEGRAPH_FRAMES - 1), 'telegraph');
  assert.equal(flarePhase(flare, 120 + FLARE_TELEGRAPH_FRAMES), 'jet');
  assert.equal(flarePhase(flare, 120 + FLARE_TELEGRAPH_FRAMES + FLARE_JET_FRAMES - 1), 'jet');
  assert.equal(flarePhase(flare, 120 + FLARE_TELEGRAPH_FRAMES + FLARE_JET_FRAMES), 'done');
});

test('wind: push is +-60 px/s only inside its band', () => {
  const s = baseState({ r: 150, hazards: { winds: [{ kind: 'wind', rMin: 120, rMax: 210, dir: -1 }] } });
  assert.equal(windPush(s), -60);
  s.r = 250;
  assert.equal(windPush(s), 0);
});

test('waves: 12 named waves, 24 s each, spawn is deterministic', () => {
  assert.equal(WAVE_FRAMES, 1440);
  const s1 = baseState();
  const s2 = baseState();
  spawnWave(s1, 7, 1);
  spawnWave(s2, 7, 1);
  assert.equal(JSON.stringify(s1.shards), JSON.stringify(s2.shards));
  assert.equal(JSON.stringify(s1.hazards), JSON.stringify(s2.hazards));
  assert.ok(s1.shards.length > 20, 'wave 7 spawns shards: ' + s1.shards.length);
  assert.ok(s1.hazards.flares.length >= 2, 'wave 7 has flare jets');
  assert.ok(s1.hazards.rocks.length >= 8, 'wave 7 has drift rocks');
});

test('craft position: polar math puts the craft on its orbit', () => {
  const s = baseState({ angle: 0, r: 310 });
  const p = craftPosition(s);
  assert.equal(Math.round(p.x), 950);
  assert.equal(Math.round(p.y), 360);
});
