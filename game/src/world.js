// The race itself: the grid, the countdown, the laps, the positions, the
// smoke and the skid marks. The world owns no drawing and no browser in it —
// step() advances one fixed step and the caller reads the state to paint it.

import { COUNTDOWN, FIELD_CARS, LAPS, STEP } from './config.js';
import { createCar, collideCars } from './car.js';
import { driveCar } from './ai.js';

const MAX_PARTICLES = 320;
const MAX_SKIDS = 600;

export function createWorld(random, track) {
  const entries = FIELD_CARS.map((spec) => createCar(spec, track));
  // Fixed race numbers, in field order: the roof number never changes, even
  // as the positions do.
  entries.forEach((entry, i) => {
    entry.car.number = i + 1;
  });
  const player = entries.find((entry) => entry.car.player);
  const state = {
    entries,
    player,
    phase: 'grid', // grid | countdown | racing | done
    countdown: 0,
    lights: 0,
    time: 0,
    lapTimes: new Map(),
    lapStart: new Map(),
    corner: '',
    cornerTime: 0,
    message: '',
    messageTime: 0,
    results: null,
  };
  const particles = [];
  for (let i = 0; i < MAX_PARTICLES; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 4, kind: 0 });
  }
  let particleCursor = 0;
  const skids = [];
  for (let i = 0; i < MAX_SKIDS; i += 1) {
    skids.push({ active: false, x1: 0, y1: 0, x2: 0, y2: 0, life: 0 });
  }
  let skidCursor = 0;

  function grid() {
    // Two columns, three rows behind the line; the player starts last.
    const order = [entries[0], entries[1], entries[2], entries[3], entries[4], entries[5]];
    const slots = [
      [70, -40], [70, 40],
      [150, -40], [150, 40],
      [230, -40], [230, 40],
    ];
    for (let i = 0; i < order.length; i += 1) {
      order[i].place(slots[i][0], slots[i][1]);
    }
    state.phase = 'grid';
    state.countdown = 0;
    state.lights = 0;
    state.time = 0;
    state.lapTimes.clear();
    state.lapStart.clear();
    state.corner = '';
    state.message = '';
    state.results = null;
    for (const particle of particles) particle.active = false;
    for (const skid of skids) skid.active = false;
  }

  function startCountdown() {
    state.phase = 'countdown';
    state.countdown = 0;
    state.lights = 0;
  }

  function spawnParticle(x, y, vx, vy, life, size, kind) {
    const p = particles[particleCursor];
    particleCursor = (particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.life = life;
    p.max = life;
    p.size = size;
    p.kind = kind;
  }

  function exhaust(entry) {
    const car = entry.car;
    const speed = entry.speed();
    if (speed < 40) return;
    const rearX = car.x - Math.cos(car.angle) * 18;
    const rearY = car.y - Math.sin(car.angle) * 18;
    if (car.drifting) {
      for (let i = 0; i < 2; i += 1) {
        spawnParticle(
          rearX + random.range(-8, 8), rearY + random.range(-8, 8),
          random.range(-14, 14), random.range(-14, 14),
          random.range(0.5, 0.9), random.range(7, 13), 0,
        );
      }
      // A skid mark from each rear wheel, laid down this step.
      const sideX = -Math.sin(car.angle);
      const sideY = Math.cos(car.angle);
      for (const side of [-1, 1]) {
        const skid = skids[skidCursor];
        skidCursor = (skidCursor + 1) % MAX_SKIDS;
        const wx = rearX + sideX * 8 * side;
        const wy = rearY + sideY * 8 * side;
        skid.active = true;
        skid.x1 = wx - car.vx * STEP;
        skid.y1 = wy - car.vy * STEP;
        skid.x2 = wx;
        skid.y2 = wy;
        skid.life = 7;
      }
    } else if (car.offTrack && speed > 120) {
      spawnParticle(
        rearX, rearY,
        random.range(-10, 10), random.range(-10, 10),
        random.range(0.4, 0.7), random.range(6, 11), 1,
      );
    }
  }

  function positions() {
    const racing = [...entries];
    racing.sort((a, b) => {
      if (a.car.finished && b.car.finished) return a.car.finishTime - b.car.finishTime;
      if (a.car.finished) return -1;
      if (b.car.finished) return 1;
      return b.car.total - a.car.total;
    });
    return racing;
  }

  function finishRace() {
    state.phase = 'done';
    const board = positions();
    state.results = board.map((entry, i) => ({
      place: i + 1,
      name: entry.car.name,
      color: entry.car.color,
      player: entry.car.player,
      time: entry.car.finished ? entry.car.finishTime : null,
      lap: Math.min(Math.max(entry.car.lap + 1, 1), LAPS),
      bestLap: entry.car.bestLap,
    }));
  }

  function noteLap(entry, now) {
    const lap = entry.car.lap;
    if (lap === 0) {
      // Crossed the start line: the first timed lap begins here.
      state.lapStart.set(entry, now);
      return;
    }
    const started = state.lapStart.get(entry) ?? now;
    const lapTime = now - started;
    state.lapStart.set(entry, now);
    if (lapTime > 5 && lapTime < 600) {
      if (!entry.car.bestLap || lapTime < entry.car.bestLap) entry.car.bestLap = lapTime;
      if (entry.car.player) state.lapTimes.set(lap, lapTime);
    }
    if (lap >= LAPS) {
      entry.car.finished = true;
      entry.car.finishTime = now;
      if (entry.car.player) finishRace();
    }
  }

  /**
   * One fixed step. `drive` is {throttle, steer, handbrake} for the player;
   * ignored until the lights go green. Returns events the caller announces.
   */
  function step(drive) {
    const events = { lap: 0, corner: '', finished: false, wrongWay: false };
    if (state.phase === 'countdown') {
      state.countdown += STEP;
      const lit = Math.min(3, Math.floor(state.countdown / COUNTDOWN.light) + 1);
      state.lights = state.countdown >= COUNTDOWN.light * 3 + COUNTDOWN.go ? 0 : lit;
      if (state.countdown >= COUNTDOWN.light * 3 + COUNTDOWN.go) {
        state.phase = 'racing';
        state.time = 0;
        for (const entry of entries) state.lapStart.set(entry, 0);
        state.message = 'GO!';
        state.messageTime = 1.2;
      }
      return events;
    }
    if (state.phase !== 'racing') return events;
    state.time += STEP;
    const playerTotal = player.car.total;
    for (const entry of entries) {
      const before = entry.car.lap;
      if (entry.car.player) {
        entry.step(drive.throttle, drive.steer, drive.handbrake);
      } else if (!entry.car.finished) {
        const ai = driveCar(entry, track, entries, playerTotal);
        entry.step(ai.throttle, ai.steer, ai.handbrake);
      }
      if (entry.car.lap > before) {
        noteLap(entry, state.time);
        if (entry.car.player) events.lap = entry.car.lap;
      }
      exhaust(entry);
    }
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) collideCars(entries[i], entries[j]);
    }
    // Corner names and the wrong-way call, from the player's place on the road.
    const here = track.nearest(player.car.x, player.car.y, player.car.sample);
    const corner = track.samples[here.index].corner;
    if (corner && corner !== state.corner) {
      state.corner = corner;
      state.cornerTime = 2.2;
      events.corner = corner;
    } else if (!corner) {
      state.corner = '';
    }
    if (state.cornerTime > 0) state.cornerTime -= STEP;
    if (state.messageTime > 0) state.messageTime -= STEP;
    if (player.car.wrongWay > 0) events.wrongWay = true;
    if (player.car.lap === LAPS - 1 && state.message !== 'FINAL LAP') {
      state.message = 'FINAL LAP';
      state.messageTime = 2.5;
    }
    for (const particle of particles) {
      if (!particle.active) continue;
      particle.life -= STEP;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * STEP;
      particle.y += particle.vy * STEP;
    }
    for (const skid of skids) {
      if (!skid.active) continue;
      skid.life -= STEP;
      if (skid.life <= 0) skid.active = false;
    }
    if (state.phase === 'done') events.finished = true;
    return events;
  }

  grid();
  return { state, particles, skids, grid, startCountdown, step, positions };
}
