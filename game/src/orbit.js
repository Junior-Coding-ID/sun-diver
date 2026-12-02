// SUN-DIVER — PERIHELION BANK: radial orbit control.
// The craft auto-orbits the star at 1.0 rad/s. HOLD dives inward at 80 px/s,
// RELEASE climbs outward at 125 px/s. The dive clamps at r = 92 px, above the
// star collision radius (88 px): diving alone can never touch the star — only
// a wind push or a gravity-mote pull can shove the craft into it. That is the
// whole risk contract: the dive is safe, the shove is what kills.
export const CENTER_X = 640;
export const CENTER_Y = 360;
export const STAR_CORE_R = 80;
export const STAR_HIT_R = 88;
export const BANK_R = 220;
export const OUTER_ORBIT_R = 310;
export const ORBIT_SPEED = 1.0;
export const DIVE_SPEED = 80;
export const EXIT_SPEED = 125;
export const DIVE_CLAMP_R = 92;
export const CRAFT_R = 10;

/** Polar position of the craft in canvas pixels. */
export function craftPosition(state) {
  return {
    x: CENTER_X + Math.cos(state.angle) * state.r,
    y: CENTER_Y + Math.sin(state.angle) * state.r,
  };
}

/** One fixed-timestep radial step. `push` is extra radial speed (px/s) from wind. */
export function stepOrbit(state, dt, hold, push) {
  state.angle += ORBIT_SPEED * dt;
  if (hold) {
    state.r -= DIVE_SPEED * dt;
  } else {
    state.r += EXIT_SPEED * dt;
  }
  // The dive/exit alone clamps at 92 px: diving can never touch the star.
  // But a wind shove is a separate force: while any push acts, the floor is
  // 60 px, so a sustained inward gale CAN drive the craft into the star
  // (r < 88) — that shove, never the dive, is what kills by star.
  state.r += push * dt;
  if (push === 0) {
    if (state.r < DIVE_CLAMP_R) state.r = DIVE_CLAMP_R;
  } else if (state.r < 60) {
    state.r = 60;
  }
  if (state.r > OUTER_ORBIT_R) state.r = OUTER_ORBIT_R;
}

/** Which way the craft is travelling, for the direction chevron on the sprite. */
export function chevronDirection(state, hold) {
  if (state.r <= DIVE_CLAMP_R + 0.5 && hold) return 'hold';
  return hold ? 'in' : 'out';
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

/** Smallest absolute angular difference between two angles, in radians. */
export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}
