// SUN-DIVER — PERIHELION BANK: procedural WebAudio, no sound files.
// Every sound is a tiny oscillator envelope made at call time: shard blips
// rise in pitch with graze, banks chime, flares warn, deaths thud, waves
// start with a rising tone. M mutes everything. The AudioContext is created
// lazily on the first user gesture, so the page never asks for audio first.
let audioCtx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ctx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, vol, slideTo) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const t0 = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Shard blip: pitch climbs with graze (440 Hz at x1, up to ~880 Hz at x8). */
export function beepShard(graze) {
  const freq = 440 + (graze - 1) * 62;
  tone(freq, 0.09, 'sine', 0.16);
}

/** Bank chime: two-note major lift when UNBANKED becomes SECURED. */
export function chimeBank() {
  tone(660, 0.12, 'triangle', 0.2);
  if (typeof window !== 'undefined') {
    window.setTimeout(() => tone(990, 0.22, 'triangle', 0.2), 90);
  }
}

/** Flare warning: low sawtooth growl as the telegraph pulses. */
export function flareWarning() {
  tone(180, 0.4, 'sawtooth', 0.1, 320);
}

/** Death thud: low drop. */
export function thudDeath() {
  tone(140, 0.5, 'sine', 0.3, 40);
}

/** Wave start: quick rising tone naming the new wave. */
export function waveStart() {
  tone(330, 0.15, 'square', 0.08, 520);
}

/** Quota missed: dull descending buzz. */
export function buzzQuota() {
  tone(220, 0.35, 'sawtooth', 0.12, 110);
}
