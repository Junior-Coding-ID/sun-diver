// SUN-DIVER — PERIHELION BANK: stress test (G6).
// Jumps live play to Wave 12 ECLIPSE (all hazards + 1.25x speed + dense
// shards), toggles HOLD/RELEASE, and measures real rAF frames per second
// over 5 s in chrome-headless-shell. Run: node tests/stress.mjs
import { launchChrome, startServer, sleep } from './cdp.mjs';

const ROOT = new URL('..', import.meta.url).pathname;
const server = await startServer(ROOT);
const client = await launchChrome('http://localhost:8091/');
let failures = 0;
try {
  await sleep(800);
  await client.key('keyDown', 'Enter', 'Enter', 13);
  await client.key('keyUp', 'Enter', 'Enter', 13);
  await sleep(300);
  // Jump to wave 12 via a fresh module import in page context (the pose
  // hook would freeze the game, which would defeat an FPS measurement).
  await client.evaluate(`(async () => {
    const patterns = await import('./src/patterns.js');
    const s = window.__SUN_DIVER__.state;
    patterns.spawnWave(s, 12, 1);
    s.lives = 99;
  })()`);
  await sleep(200);
  const counts = await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    return { wave: s.wave, shards: s.shards.length,
      rocks: s.hazards.rocks.length,
      belts: s.hazards.belts.reduce((n, b) => n + b.stones.length, 0),
      flares: s.hazards.flares.length, comets: s.hazards.comets.length,
      winds: s.hazards.winds.length, motes: s.hazards.motes.length };
  })()`);
  console.log('wave 12 field:', JSON.stringify(counts));
  if (counts.wave !== 12 || counts.shards < 30 || counts.flares < 3) {
    console.log('FAIL: wave 12 field incomplete');
    failures++;
  }
  // Wiggle HOLD for 5 s while measuring rAF rate.
  await client.key('keyDown', ' ', 'Space', 32);
  await client.evaluate(`(() => {
    window.__fpsN = 0;
    window.__fpsT0 = performance.now();
    const tick = () => {
      window.__fpsN++;
      if (performance.now() - window.__fpsT0 < 5000) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`);
  await sleep(2500);
  await client.key('keyUp', ' ', 'Space', 32);
  await sleep(3000);
  const fps = await client.evaluate('window.__fpsN / ((performance.now() - window.__fpsT0) / 1000)');
  console.log('FPS over 5 s on Wave 12:', fps.toFixed(1));
  if (fps < 50) {
    console.log('FAIL: FPS below 50');
    failures++;
  }
  const errs = client.pageErrors.length + client.consoleMessages.filter((m) => m.startsWith('error')).length;
  console.log('page/console errors during stress:', errs);
  if (errs > 0) failures++;
} finally {
  await client.close();
  server.kill();
}
console.log(failures === 0 ? 'STRESS: PASS' : 'STRESS: ' + failures + ' FAILURES');
process.exit(failures === 0 ? 0 : 1);
