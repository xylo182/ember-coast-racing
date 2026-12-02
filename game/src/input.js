// Keyboard, pointer and the one-shot presses (start, pause, restart) queued
// as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice. The pointer also drives: hold it down
// to accelerate and it steers toward where it sits on the screen.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const BRAKE_KEY = new Set(['Space']);
const PAUSE = new Set(['KeyP', 'Escape']);
const RESTART = new Set(['KeyR']);

export function createInput(target) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let handbrake = false;
  let actions = 0;
  let pointerDown = false;
  let pointerX = 0.5;
  let pointerAt = 0;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (BRAKE_KEY.has(event.code)) {
      handbrake = true;
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (RESTART.has(event.code)) {
      if (!event.repeat) actions |= ACTION_RESTART;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (BRAKE_KEY.has(event.code)) handbrake = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    up = false;
    down = false;
    left = false;
    right = false;
    handbrake = false;
    pointerDown = false;
  });
  target.addEventListener('pointerdown', (event) => {
    pointerDown = true;
    pointerAt = performance.now();
    pointerX = event.clientX / window.innerWidth;
  });
  target.addEventListener('pointermove', (event) => {
    if (pointerDown) pointerX = event.clientX / window.innerWidth;
  });
  const release = () => {
    // A quick tap is a confirm (start, restart); a hold is driving.
    if (pointerDown && performance.now() - pointerAt < 220) actions |= ACTION_CONFIRM;
    pointerDown = false;
  };
  target.addEventListener('pointerup', release);
  target.addEventListener('pointercancel', release);

  return {
    /** Throttle -1..1: up accelerates, down brakes or reverses, pointer hold accelerates. */
    throttle() {
      if (pointerDown) return 1;
      if (up) return 1;
      if (down) return -1;
      return 0;
    },
    /** Steering -1..1: keys, or the pointer's place across the screen while held. */
    steer() {
      if (pointerDown) {
        if (pointerX < 0.42) return -1;
        if (pointerX > 0.58) return 1;
        return 0;
      }
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    handbrake() {
      return handbrake;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
