// SUN-DIVER — PERIHELION BANK: screenshot capture (Playwright-free CDP).
// Renders real frames of the game's own code in chrome-headless-shell and
// saves 4 finals to screenshots/ plus 5 frozen poses to shots-test/ (the
// poses are glance-test evidence only and are NOT committed).
// Run: node shots.mjs   (serves game/ on :8091 itself)
import { launchChrome, startServer, sleep } from './tests/cdp.mjs';
import { statSync } from 'node:fs';

const ROOT = new URL('.', import.meta.url).pathname;

async function poseShot(client, file, pose) {
  await client.evaluate('window.__SUN_DIVER__.applyPose(' + JSON.stringify(pose) + ')');
  await sleep(350);
  await client.screenshot(file);
  const size = statSync(file).size;
  console.log('shot ' + file + '  ' + size + ' bytes' + (size > 262144 ? '  *** OVER 256 KiB ***' : ''));
}

const server = await startServer(ROOT);
const client = await launchChrome('http://localhost:8091/');
try {
  await sleep(800);

  // --- 1-cover.jpg: Wave 07 FLARE, banking moment, graze x8, lives 2/3.
  await client.evaluate(`window.__SUN_DIVER__.applyPose({
    wave: 7, secured: 24800, unbanked: 1800, graze: 8, lives: 2,
    r: 164, angle: -1.5707963, banks: 12, shardsCollected: 96, bestGraze: 8,
    trailFrom: 106, trailTo: 164, callout: 'BANKING +1,800', waveFrame: 600
  })`);
  const flareStart = await client.evaluate('window.__SUN_DIVER__.state.hazards.flares[0].startFrame');
  await poseShot(client, ROOT + 'screenshots/1-cover.jpg', {
    wave: 7, secured: 24800, unbanked: 1800, graze: 8, lives: 2,
    r: 164, angle: -1.5707963, banks: 12, shardsCollected: 96, bestGraze: 8,
    trailFrom: 106, trailTo: 164, callout: 'BANKING +1,800', waveFrame: flareStart + 15,
  });

  // --- 2-risk.jpg: max risk — graze x8, 1 life, near-miss flare jet.
  await client.evaluate(`window.__SUN_DIVER__.applyPose({
    wave: 7, secured: 18200, unbanked: 4200, graze: 8, lives: 1,
    r: 110, angle: -1.5707963, banks: 9, shardsCollected: 74, bestGraze: 8, waveFrame: 600
  })`);
  const risk = await client.evaluate(`(() => {
    const s = window.__SUN_DIVER__.state;
    const f = s.hazards.flares[0];
    return { start: f.startFrame, angle: f.angle, half: f.halfWidth };
  })()`);
  await poseShot(client, ROOT + 'screenshots/2-risk.jpg', {
    wave: 7, secured: 18200, unbanked: 4200, graze: 8, lives: 1,
    r: 110, angle: risk.angle + risk.half + 0.06, banks: 9, shardsCollected: 74,
    bestGraze: 8, callout: '', waveFrame: risk.start + 40,
  });

  // --- 3-wave.jpg: Wave 10 SHADOW PASS — motes + belt escalation.
  await poseShot(client, ROOT + 'screenshots/3-wave.jpg', {
    wave: 10, secured: 31200, unbanked: 900, graze: 5, lives: 2,
    r: 280, angle: -1.5707963, banks: 14, shardsCollected: 96, bestGraze: 8,
    callout: '', waveFrame: 700,
  });

  // --- 4-gameover.jpg: GAME OVER + FINAL SCORE + named cause + stats.
  await poseShot(client, ROOT + 'screenshots/4-gameover.jpg', {
    phase: 'gameover', wave: 8, secured: 24890, unbanked: 0, graze: 1, lives: 0,
    r: 200, angle: 0.6, banks: 23, shardsCollected: 187, bestGraze: 8,
    deathCause: 'HIT BY BELT ROCK', callout: '', waveFrame: 900,
  });

  // --- 5 frozen poses for the 3-second glance test (shots-test/, uncommitted).
  for (const r of [106, 164, 220, 280]) {
    await poseShot(client, ROOT + 'shots-test/pose-' + r + '.jpg', {
      wave: 7, secured: 24800, unbanked: 1800, graze: 8, lives: 2,
      r, angle: -1.5707963, banks: 12, shardsCollected: 96, bestGraze: 8,
      trailFrom: 106, trailTo: r, callout: r === 106 ? '' : 'BANKING +1,800',
      waveFrame: flareStart + 15,
    });
  }
  console.log('SHOTS DONE');
} finally {
  await client.close();
  server.kill();
}
