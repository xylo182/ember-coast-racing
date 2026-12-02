// One racing car: arcade physics with a velocity vector, so the car can point
// one way and slide another — that slide is the drift. Steering turns the
// nose; grip pulls the velocity back to the nose. Off the asphalt the grip
// falls and the engine weakens, so the grass is slow and dusty by itself.

import { CAR, STEP, TRACK, WORLD } from './config.js';

export function createCar(spec, track) {
  const car = {
    name: spec.name,
    color: spec.color,
    dark: spec.dark,
    skill: spec.skill,
    line: spec.line,
    player: Boolean(spec.player),
    x: 0,
    y: 0,
    angle: 0,
    vx: 0,
    vy: 0,
    /** Unwrapped distance along the track (px); laps come from this. */
    total: 0,
    /** Last nearest-sample index, the hint that keeps lookups cheap. */
    sample: 0,
    /** px from the centreline; past the asphalt edge the car is off track. */
    offTrack: false,
    /** Radians between where the nose points and where the car travels. */
    slip: 0,
    /** 0..1 while the tyres are sliding hard enough to smoke. */
    drifting: 0,
    lap: 0,
    finished: false,
    finishTime: 0,
    bestLap: 0,
    wrongWay: 0,
  };

  /** Put the car on the grid: `back` px behind the line, `side` px across it. */
  function place(back, side) {
    const s = track.pointAhead(0, -back);
    const nx = Math.cos(s.heading + Math.PI / 2);
    const ny = Math.sin(s.heading + Math.PI / 2);
    car.x = s.x + nx * side;
    car.y = s.y + ny * side;
    car.angle = s.heading;
    car.vx = 0;
    car.vy = 0;
    car.total = -back;
    car.sample = 0;
    // Laps count from the line, so a car on the grid sits at lap -1 and the
    // first crossing is the start, not a completed lap.
    car.lap = Math.floor(car.total / track.length);
    car.finished = false;
    car.finishTime = 0;
    car.bestLap = 0;
    car.wrongWay = 0;
  }

  function speed() {
    return Math.hypot(car.vx, car.vy);
  }

  /**
   * One fixed step. `throttle` is -1..1 (brake/reverse below 0), `steer` is
   * -1..1, `handbrake` drops the rear grip for a sharper slide. Returns the
   * speed after the step.
   */
  function step(throttle, steer, handbrake) {
    const here = track.nearest(car.x, car.y, car.sample);
    car.sample = here.index;
    car.offTrack = here.distance > TRACK.halfWidth + TRACK.kerb;
    const spd = speed();
    const headingX = Math.cos(car.angle);
    const headingY = Math.sin(car.angle);
    const forward = car.vx * headingX + car.vy * headingY;
    // Steering bites less the faster the car goes, and less again at parking
    // speeds, so the car is neither twitchy in the paddock nor numb at speed.
    const speedRatio = Math.min(1, spd / CAR.topSpeed);
    const steerRate = CAR.steerLow + (CAR.steerHigh - CAR.steerLow) * speedRatio;
    const turning = steer !== 0 && spd > 12;
    if (turning) {
      const direction = forward >= 0 ? 1 : -1;
      const bite = 0.35 + 0.65 * Math.min(1, spd / 300);
      car.angle += steer * steerRate * direction * STEP * bite;
    }
    // Engine and brake along the nose.
    const top = car.offTrack ? CAR.grassTopSpeed : CAR.topSpeed;
    const accel = (car.offTrack ? CAR.engineAccel * CAR.grassAccel : CAR.engineAccel) * (1 - Math.max(0, forward) / top);
    if (throttle > 0) {
      car.vx += headingX * accel * throttle * STEP;
      car.vy += headingY * accel * throttle * STEP;
    } else if (throttle < 0) {
      if (forward > 8) {
        car.vx -= headingX * CAR.brakeDecel * STEP;
        car.vy -= headingY * CAR.brakeDecel * STEP;
      } else {
        car.vx += headingX * CAR.engineAccel * 0.45 * throttle * STEP;
        car.vy += headingY * CAR.engineAccel * 0.45 * throttle * STEP;
      }
    }
    // Drag and rolling resistance, heavier on the grass.
    const drag = car.offTrack ? 0.55 : 0.12;
    const decay = Math.max(0, 1 - drag * STEP - 0.00012 * spd * STEP);
    car.vx *= decay;
    car.vy *= decay;
    // Grip: pull the velocity toward the nose. Hard steering at speed, or the
    // handbrake, lowers the grip and the tail steps out.
    const hardTurn = turning && Math.abs(steer) > 0.6 && spd > 260;
    let grip = car.offTrack ? CAR.gripGrass : CAR.gripAsphalt;
    if (hardTurn) grip = CAR.gripDrift;
    if (handbrake) grip = Math.min(grip, 2.2);
    const blend = Math.min(1, grip * STEP);
    const newForward = car.vx * headingX + car.vy * headingY;
    const sideX = -headingY;
    const sideY = headingX;
    const sideSpeed = car.vx * sideX + car.vy * sideY;
    const keptSide = sideSpeed * (1 - blend);
    car.vx = headingX * newForward + sideX * keptSide;
    car.vy = headingY * newForward + sideY * keptSide;
    // Cap the speed so nothing runs away downhill, and cap reversing at
    // reverseMax: without it a long brake would send the car backwards at
    // racing speed.
    const after = speed();
    if (after > top * 1.04) {
      car.vx *= (top * 1.04) / after;
      car.vy *= (top * 1.04) / after;
    }
    const fwdNow = car.vx * headingX + car.vy * headingY;
    if (fwdNow < -CAR.reverseMax) {
      const excess = fwdNow + CAR.reverseMax;
      car.vx -= headingX * excess;
      car.vy -= headingY * excess;
    }
    car.x += car.vx * STEP;
    car.y += car.vy * STEP;
    // The map ends: keep the car inside it instead of letting it drive into the void.
    const EDGE = 24;
    if (car.x < EDGE) {
      car.x = EDGE;
      if (car.vx < 0) car.vx = 0;
    }
    if (car.x > WORLD.width - EDGE) {
      car.x = WORLD.width - EDGE;
      if (car.vx > 0) car.vx = 0;
    }
    if (car.y < EDGE) {
      car.y = EDGE;
      if (car.vy < 0) car.vy = 0;
    }
    if (car.y > WORLD.height - EDGE) {
      car.y = WORLD.height - EDGE;
      if (car.vy > 0) car.vy = 0;
    }
    // How far the car travels versus where its nose points.
    const travel = Math.atan2(car.vy, car.vx);
    let slip = travel - car.angle;
    while (slip > Math.PI) slip -= Math.PI * 2;
    while (slip < -Math.PI) slip += Math.PI * 2;
    car.slip = after > 60 ? slip : 0;
    car.drifting = Math.abs(car.slip) > 0.28 && after > 240 ? 1 : 0;
    // Progress along the track, unwrapped across the start/finish line.
    const now = track.nearest(car.x, car.y, car.sample);
    car.sample = now.index;
    let delta = now.along - here.along;
    if (delta < -track.length / 2) delta += track.length;
    if (delta > track.length / 2) delta -= track.length;
    car.total += delta;
    if (delta < -4 && after > 60) car.wrongWay = 1;
    else if (car.wrongWay > 0) car.wrongWay = Math.max(0, car.wrongWay - STEP * 2);
    // Laps come from the unwrapped distance; the world times them.
    const lap = Math.floor(car.total / track.length);
    if (lap !== car.lap) car.lap = lap;
    return speed();
  }

  return { car, place, step, speed };
}

/** Push two overlapping cars apart and trade a little of their speed. */
export function collideCars(a, b) {
  const dx = b.car.x - a.car.x;
  const dy = b.car.y - a.car.y;
  const dist = Math.hypot(dx, dy);
  const min = CAR.radius * 2 - 4;
  if (dist >= min || dist === 0) return false;
  const nx = dx / dist;
  const ny = dy / dist;
  const push = (min - dist) / 2;
  a.car.x -= nx * push;
  a.car.y -= ny * push;
  b.car.x += nx * push;
  b.car.y += ny * push;
  const rel = (b.car.vx - a.car.vx) * nx + (b.car.vy - a.car.vy) * ny;
  if (rel < 0) {
    const jolt = -rel * 0.35;
    a.car.vx -= nx * jolt;
    a.car.vy -= ny * jolt;
    b.car.vx += nx * jolt;
    b.car.vy += ny * jolt;
  }
  return true;
}
