// SUN-DIVER — PERIHELION BANK: headless play-test (G3).
// Drives the real game in chrome-headless-shell over CDP: title -> start,
// HOLD dives 80 px/s, RELEASE climbs 125 px/s, shard -> UNBANKED, crossing
// 220 px banks into SECURED, collision costs UNBANKED + 1 life, R restarts
// instantly, zero console/page errors. Run: node tests/playtest.mjs
import { launchChrome, startServer, sleep } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
let failures = 0;
function check(name, ok, detail = '') {
  console.log((ok ? 'PASS' : 'FAIL') + '  ' + name + (detail ? '  [' + detail + ']' : ''));
  if (!ok) failures++;
}

const server = await startServer(ROOT);
const client = await launchChrome('http://localhost:8091/');
try {
  await sleep(800);
  const hasHook = await client.evaluate('!!window.__SUN_DIVER__');
  check('hook present', hasHook === true);

  const phase0 = await client.evaluate('window.__SUN_DIVER__.state.phase');
  check('title phase on load', phase0 === 'title', 'phase=' + phase0);

  await client.key('keyDown', 'Enter', 'Enter', 13);
  await client.key('keyUp', 'Enter', 'Enter', 13);
  await sleep(300);
  const phase1 = await client.evaluate('window.__SUN_DIVER__.state.phase');
  const wave1 = await client.evaluate('window.__SUN_DIVER__.state.wave');
  check('Enter starts WAVE 01', phase1 === 'playing' && wave1 === 1, 'phase=' + phase1 + ' wave=' + wave1);

  // HOLD dives ~80 px/s.
  const r0 = await client.evaluate('window.__SUN_DIVER__.state.r');
  await client.key('keyDown', ' ', 'Space', 32);
  await sleep(1000);
  const r1 = await client.evaluate('window.__SUN_DIVER__.state.r');
  await client.key('keyUp', ' ', 'Space', 32);
  const diveDrop = r0 - r1;
  check('HOLD dives ~80 px/s', diveDrop > 55 && diveDrop < 110, 'r ' + Math.round(r0) + ' -> ' + Math.round(r1) + ' (drop ' + Math.round(diveDrop) + ')');

  // RELEASE climbs ~125 px/s (measure 0.5 s so the 310 px cap cannot clip it).
  await sleep(500);
  const r2 = await client.evaluate('window.__SUN_DIVER__.state.r');
  const climb = r2 - r1;
  check('RELEASE climbs ~125 px/s', climb > 45 && climb < 85, 'r ' + Math.round(r1) + ' -> ' + Math.round(r2) + ' (climb ' + Math.round(climb) + ' in 0.5 s)');

  // Clear hazards for deterministic shard/bank checks (wave-1 rocks drift
  // through the orbit and can kill the craft mid-test by chance).
  await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    s.hazards = { rocks: [], belts: [], flares: [], comets: [], winds: [], motes: [] };
    s.lives = 3; s.unbanked = 0;
  })()`);

  // Shard collect -> UNBANKED rises.
  const shardRes = await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    const sh = s.shards[0];
    if (!sh) return 'no-shard';
    const a = Math.atan2(sh.y - 360, sh.x - 640);
    s.angle = a; s.r = Math.hypot(sh.x - 640, sh.y - 360);
    return 'moved';
  })()`);
  await sleep(400);
  const unbanked = await client.evaluate('window.__SUN_DIVER__.state.unbanked');
  check('shard collect raises UNBANKED', shardRes === 'moved' && unbanked > 0, 'unbanked=' + unbanked);

  // Crossing 220 px outward banks UNBANKED into SECURED.
  await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    s.unbanked = 500; s.r = 215; s.graze = 1;
  })()`);
  await sleep(400);
  const banked = await client.evaluate('window.__SUN_DIVER__.state.secured');
  const unbankedAfter = await client.evaluate('window.__SUN_DIVER__.state.unbanked');
  check('crossing 220 px banks into SECURED', banked >= 500 && unbankedAfter === 0, 'secured=' + banked + ' unbanked=' + unbankedAfter);

  // Collision: a rock placed on the craft costs UNBANKED + 1 life.
  // Re-teleport the craft onto the rock every 50 ms: the craft climbs at
  // 125 px/s while the rock holds its ring, so a single placement drifts off.
  const livesBefore = await client.evaluate('window.__SUN_DIVER__.state.lives');
  await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    s.unbanked = 300;
    s.hazards.rocks.push({ kind: 'rock', ringR: s.r, angle0: s.angle, drift: 1.0, r: 12 });
  })()`);
  for (let i = 0; i < 8; i++) {
    const dead = await client.evaluate(`(() => {
      const s = window.__SUN_DIVER__.state;
      if (s.lives < 3) return true;
      const rock = s.hazards.rocks[s.hazards.rocks.length - 1];
      const a = rock.angle0 + rock.drift * (s.frame / 60);
      s.angle = a; s.r = rock.ringR;
      return false;
    })()`);
    if (dead) break;
    await sleep(50);
  }
  const livesAfter = await client.evaluate('window.__SUN_DIVER__.state.lives');
  const unbankedLost = await client.evaluate('window.__SUN_DIVER__.state.unbanked');
  check('collision costs 1 life + UNBANKED', livesAfter === livesBefore - 1 && unbankedLost === 0, 'lives ' + livesBefore + '->' + livesAfter + ' unbanked=' + unbankedLost);

  // R restarts instantly.
  await client.key('keyDown', 'r', 'KeyR', 82);
  await client.key('keyUp', 'r', 'KeyR', 82);
  await sleep(300);
  const rs = await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    return s.secured + '|' + s.lives + '|' + s.wave + '|' + s.phase;
  })()`);
  check('R restarts instantly (0, 3 lives, WAVE 01)', rs === '0|3|1|playing', 'state=' + rs);

  check('zero console errors', client.consoleMessages.filter((m) => m.startsWith('error')).length === 0, client.consoleMessages.join(' / ') || 'clean');
  check('zero page errors', client.pageErrors.length === 0, client.pageErrors.join(' / ') || 'clean');
} finally {
  await client.close();
  server.kill();
}
console.log(failures === 0 ? 'PLAYTEST: ALL PASS' : 'PLAYTEST: ' + failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
