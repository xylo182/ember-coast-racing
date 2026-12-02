// The screenshot scenes behind ?shot=start|race|overtake|finish. Each one
// plays the real rules forward from a fresh world with the autopilot driving
// the player car, so the frame is what a real race looks like and the same
// seed always gives the same frame. The loop paints twice and sets
// window.__shotReady, which the screenshot tool waits for.

import { STEP } from './config.js';
import { driveAutopilot } from './ai.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const IDLE = { throttle: 0, steer: 0, handbrake: false };

/** Run the countdown out, then race `seconds` with the autopilot at the wheel. */
function runRace(world, track, seconds, stopWhen, onStep) {
  if (world.state.phase === 'grid') world.startCountdown();
  let guard = 0;
  while (world.state.phase === 'countdown' && guard < 600) {
    world.step(IDLE);
    guard += 1;
  }
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const drive = driveAutopilot(world.state.player, track, world.state.entries);
    world.step(drive);
    if (onStep) onStep(world);
    if (stopWhen && stopWhen(world)) break;
    if (world.state.phase === 'done') break;
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the grid, two lights lit. race: mid-race, lap two, the field close.
 * overtake: the player side by side with a rival in a corner. finish: the
 * results screen after the player's third lap.
 */
export function stageShot(name, world, track) {
  world.grid();
  if (name === 'start') {
    world.startCountdown();
    let guard = 0;
    while (world.state.lights < 2 && guard < 600) {
      world.step(IDLE);
      guard += 1;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'overtake') {
    // Pass 1: find the closest the player ever gets to a rival, after the
    // start. Pass 2: replay to that moment. The physics is deterministic, so
    // the replay lands on the same frame.
    let bestTime = 0;
    let bestDist = Infinity;
    runRace(world, track, 170, null, (w) => {
      if (w.state.phase !== 'racing' || w.state.time < 12) return;
      const player = w.state.player.car;
      for (const entry of w.state.entries) {
        if (entry.car.player) continue;
        const d = Math.hypot(entry.car.x - player.x, entry.car.y - player.y);
        if (d < bestDist) {
          bestDist = d;
          bestTime = w.state.time;
        }
      }
    });
    const target = bestTime > 0 ? bestTime : 42;
    world.grid();
    runRace(world, track, target, (w) => w.state.time >= target);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'finish') {
    runRace(world, track, 620);
    return { screen: SCREEN_OVER, best: world.state.player.car.finishTime || 0 };
  }
  // race: forty seconds in, the field still together.
  runRace(world, track, 42);
  return { screen: SCREEN_PLAY, best: 0 };
}
