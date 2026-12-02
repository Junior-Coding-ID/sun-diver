// SUN-DIVER — PERIHELION BANK: canvas world + DOM HUD.
// Palette (locked): navy #070b16, star #ffd27a / corona #ff7b00, BANK RING
// #2aff8f dashed 4 px with glow (the single most prominent element), hot-zone
// tint rgba(255,90,0,0.08), orbit track #22304d, craft white + amber trail,
// shards gold #ffd700, hazards red #ff4d4d / orange #ff8c1a. HUD text is
// white/gold/amber at >= 4.5:1 contrast. The world is canvas; the HUD is DOM
// so its big numbers stay crisp when the screenshot shrinks to 768x480.
import { CENTER_X, CENTER_Y, STAR_CORE_R, STAR_HIT_R, BANK_R, OUTER_ORBIT_R, craftPosition, chevronDirection } from './orbit.js';
import { fmtScore } from './scoring.js';
import { waveLabel, quotaLabel } from './patterns.js';
import { rockPosition, beltStonePosition, flarePhase, cometPosition, motePosition, FLARE_TELEGRAPH_FRAMES } from './hazards.js';

/** Deterministic starfield: 140 stars placed by a fixed seed, never random. */
const STARS = [];
{
  let a = 1234567;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 140; i++) {
    STARS.push({ x: next() * 1280, y: next() * 720, r: 0.6 + next() * 1.4, a: 0.25 + next() * 0.55 });
  }
}

function polar(cx, cy, angle, r) {
  return { x: cx + Math.cos(angle) * r, y: cy + Math.sin(angle) * r };
}

/** Draw the star: bright core, orange corona glow, faint 88 px danger ring. */
export function drawStar(ctx, frame) {
  const pulse = 1 + Math.sin(frame / 45) * 0.03;
  const glow = ctx.createRadialGradient(CENTER_X, CENTER_Y, 10, CENTER_X, CENTER_Y, 150 * pulse);
  glow.addColorStop(0, 'rgba(255,210,122,0.95)');
  glow.addColorStop(0.45, 'rgba(255,123,0,0.45)');
  glow.addColorStop(1, 'rgba(255,123,0,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, 150 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(CENTER_X - 18, CENTER_Y - 18, 8, CENTER_X, CENTER_Y, STAR_CORE_R);
  core.addColorStop(0, '#fff3c4');
  core.addColorStop(0.55, '#ffd27a');
  core.addColorStop(1, '#ff7b00');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, STAR_CORE_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,77,77,0.55)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, STAR_HIT_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** Draw the BANK RING: 4 px dashed green with glow — the most prominent ring. */
export function drawBankRing(ctx, frame) {
  ctx.save();
  ctx.shadowColor = '#2aff8f';
  ctx.shadowBlur = 16;
  ctx.strokeStyle = '#2aff8f';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = -frame * 0.35;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, BANK_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** Bank-ring label, drawn LAST (after hazards) so rocks never cover it. */
export function drawBankRingLabel(ctx) {
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const label = '◆ BANK RING ◆';
  const w = ctx.measureText(label).width + 20;
  const lx = CENTER_X - w / 2;
  const ly = CENTER_Y + BANK_R + 10;
  ctx.fillStyle = 'rgba(7,11,22,0.88)';
  ctx.fillRect(lx, ly, w, 22);
  ctx.fillStyle = '#2aff8f';
  ctx.fillText(label, CENTER_X, ly + 16);
}

/** Draw the outer orbit track and the hot-zone tint disc. */
export function drawZones(ctx) {
  ctx.fillStyle = 'rgba(255,90,0,0.08)';
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, BANK_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#22304d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(CENTER_X, CENTER_Y, OUTER_ORBIT_R, 0, Math.PI * 2);
  ctx.stroke();
  // Label below the circle: the top is reserved for the SECURED number.
  ctx.fillStyle = '#5b6b8c';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('OUTER ORBIT', CENTER_X, CENTER_Y + OUTER_ORBIT_R + 16);
}

/** Draw one shard: a gold diamond, pulsing, bigger + hotter when inner. */
export function drawShard(ctx, shard, frame) {
  const pulse = 1 + Math.sin(frame / 12 + shard.pulse) * 0.18;
  const size = (shard.inner ? 9 : 7) * pulse;
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = '#ffd700';
  ctx.shadowBlur = shard.inner ? 12 : 6;
  ctx.fillStyle = shard.inner ? '#ffd700' : '#e8b64c';
  ctx.fillRect(-size / 2, -size / 2, size, size);
  ctx.restore();
}

/** Draw a drift rock: spiked grey-red asteroid. */
export function drawRock(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#8a6f6f';
  ctx.strokeStyle = '#ff4d4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rr = r * (i % 2 === 0 ? 1 : 0.72);
    const px = Math.cos(a) * rr;
    const py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Draw a flare jet: telegraph pulse, then a live fire spoke. */
export function drawFlare(ctx, flare, phase, frame) {
  const a = flare.angle;
  const p0 = polar(CENTER_X, CENTER_Y, a, STAR_HIT_R);
  const p1 = polar(CENTER_X, CENTER_Y, a, 260);
  if (phase === 'telegraph') {
    const blink = 0.4 + 0.6 * Math.abs(Math.sin(frame / 4));
    ctx.save();
    ctx.strokeStyle = 'rgba(255,140,26,' + blink.toFixed(2) + ')';
    ctx.lineWidth = 10;
    ctx.setLineDash([14, 10]);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#ff8c1a';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('! FLARE !', (p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - 14);
  } else if (phase === 'jet') {
    ctx.save();
    ctx.shadowColor = '#ff8c1a';
    ctx.shadowBlur = 18;
    ctx.strokeStyle = '#ff8c1a';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.strokeStyle = '#ffd27a';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
    ctx.restore();
  }
}

/** Draw a cross comet with its bright trail. */
export function drawComet(ctx, comet, waveFrame) {
  const p = cometPosition(comet, waveFrame);
  if (!p) return;
  const t = (waveFrame - comet.startFrame) / 60;
  const tail = 0.35;
  const tx = p.x - comet.vx * tail;
  const ty = p.y - comet.vy * tail;
  const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(1, 'rgba(255,140,26,0)');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#ff8c1a';
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

/** Draw a gravity mote: dark orb with a red pull ring. */
export function drawMote(ctx, mote, frame) {
  const p = motePosition(mote, frame);
  ctx.save();
  ctx.strokeStyle = 'rgba(255,77,77,0.5)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#1a1026';
  ctx.strokeStyle = '#ff4d4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath();
  ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw wind bands: translucent annular streaks with flow arrows. */
export function drawWind(ctx, state) {
  for (const w of state.hazards.winds) {
    ctx.save();
    ctx.strokeStyle = w.dir > 0 ? 'rgba(120,200,255,0.35)' : 'rgba(255,180,80,0.35)';
    ctx.lineWidth = 10;
    ctx.setLineDash([26, 18]);
    ctx.lineDashOffset = -state.frame * (w.dir > 0 ? 0.8 : -0.8);
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, (w.rMin + w.rMax) / 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#cfe8ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = w.dir > 0 ? 'GALE — PUSHES OUT' : 'GALE — PUSHES IN';
    ctx.fillText(label, CENTER_X, CENTER_Y - (w.rMin + w.rMax) / 2 - 12);
  }
}

/** Draw the craft: white comet head, amber trail, in/out chevron. */
export function drawCraft(ctx, state, hold) {
  const p = craftPosition(state);
  if (state.trail.length > 1) {
    ctx.save();
    for (let i = 1; i < state.trail.length; i++) {
      const a = i / state.trail.length;
      ctx.strokeStyle = 'rgba(255,180,60,' + (a * 0.85).toFixed(2) + ')';
      ctx.lineWidth = 2 + a * 7;
      ctx.beginPath();
      ctx.moveTo(state.trail[i - 1].x, state.trail[i - 1].y);
      ctx.lineTo(state.trail[i].x, state.trail[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const blink = state.frame < state.invulnerableUntil && Math.floor(state.frame / 4) % 2 === 0;
  if (blink) return;
  const tang = state.angle + Math.PI / 2;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(tang);
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-15, -13);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-15, 13);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.restore();
  const dir = chevronDirection(state, hold);
  // A small triangle pointing along the radial direction of travel: inward
  // (toward the star) while holding, outward while released. The triangle is
  // drawn rotated, so its point always aims where the craft is heading.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(dir === 'in' ? state.angle + Math.PI : state.angle);
  ctx.translate(dir === 'in' ? -40 : 40, 0);
  ctx.fillStyle = dir === 'in' ? '#ff8c1a' : '#2aff8f';
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-9, -12);
  ctx.lineTo(-9, 12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Draw the whole world in layer order. */
export function drawWorld(ctx, state, hold) {
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, 1280, 720);
  for (const s of STARS) {
    ctx.fillStyle = 'rgba(255,255,255,' + s.a + ')';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  drawZones(ctx);
  drawBankRing(ctx, state.frame);
  drawWind(ctx, state);
  drawStar(ctx, state.frame);
  for (const shard of state.shards) drawShard(ctx, shard, state.frame);
  for (const rock of state.hazards.rocks) {
    const p = rockPosition(rock, state.frame);
    drawRock(ctx, p.x, p.y, rock.r);
  }
  for (const belt of state.hazards.belts) {
    for (const stone of belt.stones) {
      const p = beltStonePosition(belt, stone, state.frame);
      drawRock(ctx, p.x, p.y, stone.r);
    }
  }
  for (const flare of state.hazards.flares) {
    drawFlare(ctx, flare, flarePhase(flare, state.waveFrame), state.frame);
  }
  for (const comet of state.hazards.comets) drawComet(ctx, comet, state.waveFrame);
  for (const mote of state.hazards.motes) drawMote(ctx, mote, state.frame);
  if (state.phase === 'playing' || state.phase === 'gameover') drawCraft(ctx, state, hold);
  drawBankRingLabel(ctx);
}

/** Push state into the DOM HUD. Call every frame; cheap text updates only. */
export function updateHud(state, dom) {
  const set = (el, text) => {
    if (el && el.textContent !== text) el.textContent = text;
  };
  set(dom.secured, fmtScore(state.secured));
  set(dom.unbanked, '+' + fmtScore(state.unbanked));
  set(dom.graze, 'GRAZE ×' + state.graze);
  set(dom.lives, '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, 3 - state.lives)));
  set(dom.wave, waveLabel(state));
  set(dom.quota, quotaLabel(state));
  if (dom.graze) dom.graze.style.color = state.graze >= 8 ? '#ff5a5a' : '#ffffff';
  if (dom.callout) {
    if (state.frame < state.calloutUntil && state.callout) {
      dom.callout.textContent = state.callout;
      dom.callout.style.opacity = '1';
    } else {
      dom.callout.style.opacity = '0';
    }
  }
  if (dom.title) dom.title.style.display = state.phase === 'title' ? 'flex' : 'none';
  if (dom.gameover) dom.gameover.style.display = state.phase === 'gameover' ? 'flex' : 'none';
  if (state.phase === 'gameover') {
    set(dom.goScore, fmtScore(state.secured));
    set(dom.goCause, state.deathCause + ' — WAVE ' + String(state.wave).padStart(2, '0'));
    set(dom.goStats, state.shardsCollected + ' SHARDS · ' + state.banks + ' BANKS · BEST GRAZE ×' + state.bestGraze);
  }
}
