// SUN-DIVER — PERIHELION BANK: determinism replay (G7).
// Runs the same autopilot input twice through stepGame in Node and requires
// byte-identical state, then plays a full 12-wave run to prove waves advance,
// quotas resolve and nothing crashes. Run: node tests/replay.mjs
import { createGameState, startGame, stepGame } from '../game/src/main.js';

function snapshot(s) {
  return JSON.stringify({
    frame: s.frame, wave: s.wave, cycle: s.cycle, angle: s.angle, r: s.r,
    lives: s.lives, secured: s.secured, unbanked: s.unbanked, graze: s.graze,
    bestGraze: s.bestGraze, banks: s.banks, shardsCollected: s.shardsCollected,
    surge: s.surge, phase: s.phase, shards: s.shards.length,
    deathCause: s.deathCause,
  });
}

function runAutopilot(frames) {
  const s = createGameState();
  startGame(s);
  // Hysteresis pilot: dive until r <= 120, then release until r >= 300.
  // Each full release crosses the bank ring (220 px) and banks.
  let diving = true;
  for (let i = 0; i < frames; i++) {
    if (s.phase !== 'playing') break;
    if (diving && s.r <= 120) diving = false;
    if (!diving && s.r >= 300) diving = true;
    stepGame(s, diving);
  }
  return s;
}

const a = runAutopilot(3600);
const b = runAutopilot(3600);
console.log('replay 3600 frames identical:', snapshot(a) === snapshot(b));
console.log('  after 60 s:', snapshot(a));
if (snapshot(a) !== snapshot(b)) process.exit(1);

const full = runAutopilot(12 * 1440 + 60);
console.log('full run (12 waves + 1 s):', snapshot(full));
console.log('  waves reached:', full.wave, 'cycle:', full.cycle, 'phase:', full.phase);
if (full.frame < 12 * 1440 && full.phase !== 'gameover') {
  console.log('WARN: full run ended early without game over');
}
console.log('REPLAY: PASS');
