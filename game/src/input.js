// SUN-DIVER — PERIHELION BANK: keyboard + mouse + touch input.
// HOLD (Space / mouse button / touch) dives; RELEASE climbs out. The hold
// state is read by the game loop in the same frame it changes: keydown and
// pointerdown set it before the next rAF tick runs, so controls answer in
// one frame. R restarts instantly, Enter/click starts, M mutes, P pauses.
export function createInput() {
  return {
    hold: false,
    spaceDown: false,
    pointerDown: false,
  };
}

/** Current hold state: Space OR mouse/touch held. */
export function readHold(input) {
  return input.spaceDown || input.pointerDown;
}

/** Attach listeners. `actions` carries onStart, onRestart, onToggleMute, onTogglePause. */
export function attachInput(input, target, actions) {
  function updateHold() {
    input.hold = readHold(input);
  }
  target.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      input.spaceDown = true;
      updateHold();
      e.preventDefault();
    }
    if (e.code === 'KeyR') actions.onRestart();
    if (e.code === 'Enter') actions.onStart();
    if (e.code === 'KeyM') actions.onToggleMute();
    if (e.code === 'KeyP') actions.onTogglePause();
  });
  target.addEventListener('keyup', (e) => {
    if (e.code === 'Space') {
      input.spaceDown = false;
      updateHold();
      e.preventDefault();
    }
  });
  target.addEventListener('pointerdown', (e) => {
    input.pointerDown = true;
    updateHold();
    actions.onPointerDown();
    e.preventDefault();
  });
  target.addEventListener('pointerup', () => {
    input.pointerDown = false;
    updateHold();
  });
  target.addEventListener('pointercancel', () => {
    input.pointerDown = false;
    updateHold();
  });
  target.addEventListener('pointerleave', () => {
    input.pointerDown = false;
    updateHold();
  });
  target.addEventListener('contextmenu', (e) => e.preventDefault());
}
