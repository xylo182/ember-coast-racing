// The racing line: how a computer driver reads the road. It aims at a point
// a little way ahead of the car, on its own line across the asphalt, and picks
// a speed the sharpest bend ahead allows. A driver that has fallen behind
// gets a little more speed and one that has pulled away a little less, so the
// field stays close for a whole race instead of spreading out.

import { CAR } from './config.js';

/** Lateral g the AI will spend in a corner, in px/s^2: higher is braver. Kept
 * low enough that the steering rate, not just the grip, can hold the line. */
const CORNER_GRIP = 480;
/** How far ahead, in px, the driver looks for its steering point and its braking point. */
const LOOKAHEAD = 150;
const BRAKE_AHEAD = 300;

function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

function angleDifference(target, current) {
  let d = target - current;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Drive one car. `aggression` above 1 is a braver driver: faster into corners
 * and later on the brakes, which is how the screenshot autopilot makes the
 * player car slide. Returns {throttle, steer, handbrake}.
 */
export function driveCar(entry, track, cars, playerTotal, aggression = 1) {
  const car = entry.car;
  const speed = entry.speed();
  const here = track.nearest(car.x, car.y, car.sample);
  // The line this car wants: its own offset across the road, shifted away
  // from a slower car directly ahead of it.
  let line = car.line;
  for (const other of cars) {
    if (other === entry) continue;
    const dx = other.car.x - car.x;
    const dy = other.car.y - car.y;
    const ahead = dx * Math.cos(car.angle) + dy * Math.sin(car.angle);
    const side = -dx * Math.sin(car.angle) + dy * Math.cos(car.angle);
    if (ahead > 0 && ahead < 110 && Math.abs(side) < 46) {
      line = side > 0 ? car.line - 42 : car.line + 42;
      break;
    }
  }
  const target = track.pointAhead(here.index, LOOKAHEAD);
  const nx = Math.cos(target.heading + Math.PI / 2);
  const ny = Math.sin(target.heading + Math.PI / 2);
  const tx = target.x + nx * clamp(line, -58, 58);
  const ty = target.y + ny * clamp(line, -58, 58);
  const wantAngle = Math.atan2(ty - car.y, tx - car.x);
  const steer = clamp(angleDifference(wantAngle, car.angle) * 2.4, -1, 1);
  // The corner ahead sets the speed: v^2 = grip / curvature.
  const worst = track.worstCurvature(here.index, BRAKE_AHEAD);
  let targetSpeed = Math.sqrt(CORNER_GRIP / Math.max(worst, 0.0006));
  targetSpeed = clamp(targetSpeed, 200, CAR.topSpeed) * car.skill * aggression;
  // Rubber-banding against the player keeps the field together.
  if (playerTotal !== undefined && !car.player) {
    const gap = playerTotal - car.total;
    if (gap > 450) targetSpeed *= 1.07;
    else if (gap < -450) targetSpeed *= 0.94;
  }
  if (car.offTrack) targetSpeed = Math.min(targetSpeed, CAR.grassTopSpeed);
  let throttle = 0;
  if (speed < targetSpeed - 12) throttle = 1;
  else if (speed > targetSpeed + 45) throttle = -0.8;
  return { throttle, steer, handbrake: false };
}

/** The autopilot that drives the player car for screenshots: the same driver, braver. */
export function driveAutopilot(entry, track, cars) {
  return driveCar(entry, track, cars, undefined, 1.14);
}
