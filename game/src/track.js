// The circuit: a closed Catmull-Rom loop through the control points, resampled
// into short straight pieces. Every lookup the game needs — where a car is on
// the track, how far along it has come, how sharp the road ahead is — runs
// off that one resampled list, so the track, the AI and the lap counter all
// agree about the same road.

import { CORNER_NAMES, TRACK, TRACK_POINTS } from './config.js';

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/** Wrap an index around the control-point loop. */
function wrap(i, n) {
  return ((i % n) + n) % n;
}

export function buildTrack() {
  const points = TRACK_POINTS;
  const n = points.length;
  // Sample each spline span finely, then keep points about sampleStep apart.
  const raw = [];
  const spanSteps = 48;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[wrap(i - 1, n)];
    const p1 = points[i];
    const p2 = points[wrap(i + 1, n)];
    const p3 = points[wrap(i + 2, n)];
    for (let s = 0; s < spanSteps; s += 1) {
      raw.push({ point: catmullRom(p0, p1, p2, p3, s / spanSteps), control: i });
    }
  }
  // Resample to even spacing so "how far along" is just an index times the step.
  const samples = [];
  let carried = 0;
  for (let i = 0; i < raw.length; i += 1) {
    const a = raw[i].point;
    const b = raw[(i + 1) % raw.length].point;
    const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let at = TRACK.sampleStep - carried;
    while (at < segLen) {
      const t = at / segLen;
      const x = a[0] + (b[0] - a[0]) * t;
      const y = a[1] + (b[1] - a[1]) * t;
      const control = t < 0.5 ? raw[i].control : raw[(i + 1) % raw.length].control;
      samples.push({ x, y, control, dist: samples.length * TRACK.sampleStep });
      at += TRACK.sampleStep;
    }
    carried = (carried + segLen) % TRACK.sampleStep;
  }
  const count = samples.length;
  const length = count * TRACK.sampleStep;
  // Heading and curvature at each sample: the angle to the next sample, and how
  // fast that angle turns, smoothed over a short window so one kink cannot lie.
  for (let i = 0; i < count; i += 1) {
    const a = samples[i];
    const b = samples[(i + 1) % count];
    a.heading = Math.atan2(b.y - a.y, b.x - a.x);
  }
  for (let i = 0; i < count; i += 1) {
    let turn = 0;
    for (let k = -2; k <= 2; k += 1) {
      const h1 = samples[wrap(i + k, count)].heading;
      const h2 = samples[wrap(i + k + 1, count)].heading;
      let d = h2 - h1;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      turn += d;
    }
    samples[i].curvature = Math.abs(turn) / (5 * TRACK.sampleStep);
    samples[i].corner = CORNER_NAMES[samples[i].control] ?? '';
  }
  // The start/finish line sits at sample 0, across the asphalt.
  const start = samples[0];
  const ahead = samples[1];
  const dirX = ahead.x - start.x;
  const dirY = ahead.y - start.y;
  const dirLen = Math.hypot(dirX, dirY);
  const startHeading = Math.atan2(dirY, dirX);

  /** Nearest sample to a point, as {index, distance, along} (along: px along the track). */
  function nearest(x, y, hint) {
    // A hint (last known index) lets us search a window first; the full scan is
    // the fallback for a car placed far from where it was.
    const window = 60;
    let best = -1;
    let bestD = Infinity;
    const scan = (from, to) => {
      for (let i = from; i < to; i += 1) {
        const s = samples[wrap(i, count)];
        const dx = s.x - x;
        const dy = s.y - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = wrap(i, count);
        }
      }
    };
    if (hint !== undefined) scan(hint - window, hint + window);
    if (best === -1 || bestD > (TRACK.halfWidth + 260) * (TRACK.halfWidth + 260)) {
      bestD = Infinity;
      scan(0, count);
    }
    const s = samples[best];
    return { index: best, distance: Math.sqrt(bestD), along: s.dist };
  }

  /** A point on the centreline `ahead` px past sample `index`, plus its heading. */
  function pointAhead(index, ahead) {
    const steps = Math.round(ahead / TRACK.sampleStep);
    const s = samples[wrap(index + steps, count)];
    return { x: s.x, y: s.y, heading: s.heading, curvature: s.curvature, corner: s.corner };
  }

  /** The sharpest curvature in the next `ahead` px past sample `index`. */
  function worstCurvature(index, ahead) {
    const steps = Math.round(ahead / TRACK.sampleStep);
    let worst = 0;
    for (let k = 0; k <= steps; k += 1) {
      const c = samples[wrap(index + k, count)].curvature;
      if (c > worst) worst = c;
    }
    return worst;
  }

  return {
    samples,
    count,
    length,
    start,
    startHeading,
    nearest,
    pointAhead,
    worstCurvature,
  };
}
