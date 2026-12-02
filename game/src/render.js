// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 view follows the player with a little lookahead and tightens as
// the car goes faster. The ground — grass, sea, sand, trees, grandstands, the
// corner names — is painted once to an offscreen canvas at boot; every frame
// paints the track, the cars, the smoke and the HUD over it.

import { CAR, CORNER_NAMES, FONT, KMH_PER_PX, LAPS, PALETTE, TRACK, VIEW, WORLD } from './config.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The ground is painted at half scale: big enough to stay crisp, small enough to hold. */
const GROUND_SCALE = 0.5;
const MAP = { width: 200, height: 148, x: VIEW.width - 216, y: VIEW.height - 164 };

function formatTime(seconds) {
  if (seconds === null || seconds === undefined || Number.isNaN(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function hash(n) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function createRenderer(canvas, track) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };
  const cam = { x: track.start.x, y: track.start.y, zoom: 1 };
  let frame = 0;
  const fonts = new Map();
  const ground = paintGround();

  function font(size, weight = 600) {
    const key = `${weight}/${size}`;
    if (!fonts.has(key)) fonts.set(key, `${weight} ${size}px ${FONT}`);
    return fonts.get(key);
  }

  function text(value, x, y, size, color, align = 'left', weight = 600) {
    context.font = font(size, weight);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    view.dpr = ratio;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / VIEW.width, canvas.height / VIEW.height);
    view.x = (canvas.width - VIEW.width * view.scale) / 2;
    view.y = (canvas.height - VIEW.height * view.scale) / 2;
  }

  /** The static world, painted once: everything that never moves. */
  function paintGround() {
    const g = document.createElement('canvas');
    g.width = Math.round(WORLD.width * GROUND_SCALE);
    g.height = Math.round(WORLD.height * GROUND_SCALE);
    const c = g.getContext('2d');
    c.scale(GROUND_SCALE, GROUND_SCALE);
    const random = createRandom(20261203);
    c.fillStyle = PALETTE.grass;
    c.fillRect(0, 0, WORLD.width, WORLD.height);
    // Sea in the north-east, with a sand rim where it meets the grass.
    c.fillStyle = PALETTE.sand;
    c.beginPath();
    c.ellipse(4740, 495, 780, 705, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PALETTE.sea;
    c.beginPath();
    c.ellipse(4800, 450, 690, 615, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = PALETTE.seaDeep;
    c.beginPath();
    c.ellipse(4800, 390, 450, 390, 0, 0, Math.PI * 2);
    c.fill();
    // Grass speckle so the green is not one flat slab.
    for (let i = 0; i < 4200; i += 1) {
      const x = random.range(0, WORLD.width);
      const y = random.range(0, WORLD.height);
      c.fillStyle = random.next() < 0.5 ? PALETTE.grassDark : 'rgba(255,255,255,0.05)';
      c.globalAlpha = random.range(0.1, 0.3);
      c.beginPath();
      c.arc(x, y, random.range(2, 6), 0, Math.PI * 2);
      c.fill();
    }
    c.globalAlpha = 1;
    // Trees, kept clear of the road and the sea.
    for (let i = 0; i < 110; i += 1) {
      const x = random.range(60, WORLD.width - 60);
      const y = random.range(60, WORLD.height - 60);
      if (track.nearest(x, y).distance < 175) continue;
      if (x > 4020 && y < 1200) continue;
      const r = random.range(11, 19);
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.arc(x + 4, y + 6, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#2c5e28';
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#3f7d33';
      c.beginPath();
      c.arc(x - 3, y - 4, r * 0.6, 0, Math.PI * 2);
      c.fill();
    }
    // Grandstands along the start straight, south side.
    for (let i = 0; i < 3; i += 1) {
      const x = 1050 + i * 630;
      c.fillStyle = ['#b8452f', '#2f6db8', '#c99a2e'][i];
      c.fillRect(x, 2940, 390, 63);
      c.fillStyle = 'rgba(255,255,255,0.35)';
      for (let s = 0; s < 12; s += 1) c.fillRect(x + 18 + s * 30, 2958, 15, 27);
    }
    // Tyre walls on the outside of the two tightest corners.
    for (const control of [4, 10]) {
      const near = track.samples.filter((s) => s.control === control);
      for (const s of near) {
        if ((s.dist / 26 | 0) % 2 === 0) continue;
        const ox = s.x - 2400;
        const oy = s.y - 1650;
        const len = Math.hypot(ox, oy) || 1;
        const x = s.x + (ox / len) * (TRACK.halfWidth + 52);
        const y = s.y + (oy / len) * (TRACK.halfWidth + 52);
        c.fillStyle = '#22252b';
        c.beginPath();
        c.arc(x, y, 9, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#3a3e46';
        c.beginPath();
        c.arc(x, y, 5, 0, Math.PI * 2);
        c.fill();
      }
    }
    // Corner names, painted on the grass outside the road.
    const seen = new Set();
    c.font = `700 26px ${FONT}`;
    c.textAlign = 'center';
    for (const s of track.samples) {
      const name = CORNER_NAMES[s.control];
      if (!name || seen.has(name) || name === 'START / FINISH') continue;
      if (s.control === 0) continue;
      seen.add(name);
      // Only label at the middle sample of each named corner.
      const group = track.samples.filter((t) => t.control === s.control);
      if (s !== group[Math.floor(group.length / 2)]) continue;
      const ox = s.x - 2400;
      const oy = s.y - 1650;
      const len = Math.hypot(ox, oy) || 1;
      const x = s.x + (ox / len) * (TRACK.halfWidth + 150);
      const y = s.y + (oy / len) * (TRACK.halfWidth + 150);
      c.fillStyle = 'rgba(244,246,248,0.5)';
      c.fillText(name, x, y);
    }
    return g;
  }

  function drawTrack() {
    const pts = track.samples;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    // Kerbs on the tight corners: red and white dashes along both edges.
    const runs = [];
    let run = null;
    for (let i = 0; i < pts.length; i += 1) {
      const tight = pts[i].curvature > 0.0032;
      if (tight && !run) run = { from: i, to: i };
      else if (tight && run) run.to = i;
      else if (!tight && run) {
        runs.push(run);
        run = null;
      }
    }
    if (run) runs.push(run);
    for (const side of [-1, 1]) {
      for (const pass of [0, 1]) {
        context.strokeStyle = pass === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
        context.lineWidth = TRACK.kerb;
        context.setLineDash([22, 22]);
        context.lineDashOffset = pass === 0 ? 0 : 22;
        for (const r of runs) {
          context.beginPath();
          for (let i = r.from; i <= r.to; i += 1) {
            const s = pts[i];
            const nx = Math.cos(s.heading + Math.PI / 2) * side * (TRACK.halfWidth + TRACK.kerb / 2);
            const ny = Math.sin(s.heading + Math.PI / 2) * side * (TRACK.halfWidth + TRACK.kerb / 2);
            if (i === r.from) context.moveTo(s.x + nx, s.y + ny);
            else context.lineTo(s.x + nx, s.y + ny);
          }
          context.stroke();
        }
      }
    }
    context.setLineDash([]);
    // Asphalt with a darker edge, then the dashed centre line.
    context.strokeStyle = PALETTE.asphaltEdge;
    context.lineWidth = (TRACK.halfWidth + TRACK.kerb) * 2;
    context.beginPath();
    context.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) context.lineTo(pts[i].x, pts[i].y);
    context.closePath();
    context.stroke();
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = TRACK.halfWidth * 2;
    context.stroke();
    context.strokeStyle = 'rgba(232,228,210,0.4)';
    context.lineWidth = 3;
    context.setLineDash([30, 38]);
    context.stroke();
    context.setLineDash([]);
    // Start/finish: a checker band across the road at sample 0.
    const s0 = pts[0];
    const hx = Math.cos(s0.heading);
    const hy = Math.sin(s0.heading);
    const nx = -hy;
    const ny = hx;
    const cell = 13;
    for (let row = 0; row < 2; row += 1) {
      for (let col = 0; col < 12; col += 1) {
        const across = -TRACK.halfWidth + col * cell;
        const along = row * cell - cell;
        const x = s0.x + hx * along + nx * across;
        const y = s0.y + hy * along + ny * across;
        context.fillStyle = (row + col) % 2 === 0 ? '#f2efe4' : '#15171c';
        context.save();
        context.translate(x + cell / 2, y + cell / 2);
        context.rotate(s0.heading);
        context.fillRect(-cell / 2, -cell / 2, cell, cell);
        context.restore();
      }
    }
  }

  function drawSkids(world) {
    context.strokeStyle = 'rgba(20, 22, 26, 0.4)';
    context.lineWidth = 5;
    context.lineCap = 'round';
    for (const skid of world.skids) {
      if (!skid.active) continue;
      context.globalAlpha = Math.min(1, skid.life / 7) * 0.55;
      context.beginPath();
      context.moveTo(skid.x1, skid.y1);
      context.lineTo(skid.x2, skid.y2);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function drawParticles(world) {
    for (const p of world.particles) {
      if (!p.active) continue;
      const t = p.life / p.max;
      const radius = p.size * (1.6 - t * 0.6);
      context.fillStyle = p.kind === 0 ? PALETTE.smoke : PALETTE.dust;
      context.globalAlpha = t * 0.6;
      context.beginPath();
      context.arc(p.x, p.y, radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawCar(entry) {
    const car = entry.car;
    // Shadow, then the body in the car's own rotation.
    context.save();
    context.translate(car.x + 5, car.y + 7);
    context.rotate(car.angle);
    context.fillStyle = 'rgba(0,0,0,0.35)';
    roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    context.fill();
    context.restore();
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle);
    context.fillStyle = car.color;
    roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 6);
    context.fill();
    context.strokeStyle = car.dark;
    context.lineWidth = 2;
    context.stroke();
    // Nose stripe, windshield, rear wing.
    context.fillStyle = 'rgba(255,255,255,0.75)';
    context.fillRect(CAR.length / 2 - 10, -CAR.width / 2 + 3, 4, CAR.width - 6);
    context.fillStyle = '#14181f';
    roundRect(-2, -CAR.width / 2 + 3, 12, CAR.width - 6, 3);
    context.fill();
    context.fillStyle = car.dark;
    context.fillRect(-CAR.length / 2 - 2, -CAR.width / 2 - 2, 5, CAR.width + 4);
    // Headlights.
    context.fillStyle = 'rgba(255,244,200,0.9)';
    context.fillRect(CAR.length / 2 - 2, -CAR.width / 2 + 2, 3, 3);
    context.fillRect(CAR.length / 2 - 2, CAR.width / 2 - 5, 3, 3);
    // Number on the roof: the car's fixed race number.
    context.fillStyle = '#f4f6f8';
    context.beginPath();
    context.arc(2, 0, 6.5, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#14181f';
    context.font = font(9, 800);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(car.number), 2, 0.5);
    context.restore();
    if (car.player) {
      // Marker and name above the player's car, always upright.
      context.fillStyle = '#f4f6f8';
      context.beginPath();
      context.moveTo(car.x, car.y - CAR.width / 2 - 16);
      context.lineTo(car.x - 7, car.y - CAR.width / 2 - 27);
      context.lineTo(car.x + 7, car.y - CAR.width / 2 - 27);
      context.closePath();
      context.fill();
      context.font = font(13, 800);
      context.textAlign = 'center';
      context.textBaseline = 'alphabetic';
      context.fillStyle = 'rgba(12,20,32,0.7)';
      context.fillText('YOU', car.x + 1, car.y - CAR.width / 2 - 30);
      context.fillStyle = '#f4f6f8';
      context.fillText('YOU', car.x, car.y - CAR.width / 2 - 31);
    }
  }

  function drawSpeedLines(speedRatio) {
    if (speedRatio < 0.6) return;
    const strength = (speedRatio - 0.6) / 0.4;
    const cx = VIEW.width / 2;
    const cy = VIEW.height / 2;
    context.strokeStyle = `rgba(244,246,248,${0.16 * strength})`;
    context.lineWidth = 2;
    for (let i = 0; i < 16; i += 1) {
      const a = hash(i * 3 + frame) * Math.PI * 2;
      const r0 = 330 + hash(i * 7 + frame * 0.3) * 120;
      const r1 = r0 + 60 + strength * 90;
      context.beginPath();
      context.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.72);
      context.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1 * 0.72);
      context.stroke();
    }
  }

  function pill(x, y, w, h, radius = 12) {
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, radius);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 1;
    context.stroke();
  }

  function drawHud(world) {
    const st = world.state;
    const player = st.player.car;
    const lap = Math.min(Math.max(player.lap + 1, 1), LAPS);
    const board = world.positions();
    const place = board.findIndex((e) => e.car.player) + 1;
    const speed = Math.round(world.state.player.speed() * KMH_PER_PX);
    const speedRatio = Math.min(1, world.state.player.speed() / CAR.topSpeed);
    // Top-left: lap, position, time.
    pill(18, 16, 218, 108, 12);
    text(`LAP ${lap}/${LAPS}`, 34, 56, 34, PALETTE.text, 'left', 800);
    text(`P${place} / ${board.length}`, 34, 88, 22, PALETTE.gold, 'left', 700);
    text(formatTime(st.time), 34, 112, 20, PALETTE.muted, 'left', 600);
    // Top-right: speed.
    pill(VIEW.width - 236, 16, 218, 108, 12);
    text(String(speed), VIEW.width - 40, 84, 58, PALETTE.text, 'right', 800);
    context.fillStyle = 'rgba(244,246,248,0.18)';
    context.fillRect(VIEW.width - 218, 104, 182, 6);
    context.fillStyle = PALETTE.gold;
    context.fillRect(VIEW.width - 218, 104, 182 * speedRatio, 6);
    // The km/h label sits at the top-left of the speed pill.
    text('km/h', VIEW.width - 218, 60, 18, PALETTE.muted, 'left', 600);
    // Top-centre: countdown lights, messages, wrong way.
    if (st.phase === 'countdown') {
      for (let i = 0; i < 3; i += 1) {
        const lit = i < st.lights;
        context.fillStyle = lit ? '#e5484d' : 'rgba(244,246,248,0.25)';
        context.beginPath();
        context.arc(VIEW.width / 2 - 56 + i * 56, 56, 24, 0, Math.PI * 2);
        context.fill();
        context.strokeStyle = 'rgba(244,246,248,0.4)';
        context.lineWidth = 2;
        context.stroke();
      }
    }
    if (st.messageTime > 0 && st.message) {
      context.globalAlpha = Math.min(1, st.messageTime);
      text(st.message, VIEW.width / 2, 150, 46, st.message === 'GO!' ? '#7ee787' : PALETTE.gold, 'center', 800);
      context.globalAlpha = 1;
    }
    if (player.wrongWay > 0) {
      text('WRONG WAY', VIEW.width / 2, 200, 30, '#ff6b5e', 'center', 800);
    }
    // Bottom-left: the corner just entered.
    if (st.cornerTime > 0 && st.corner) {
      context.globalAlpha = Math.min(1, st.cornerTime / 1.2);
      text(st.corner, 24, VIEW.height - 28, 26, PALETTE.gold, 'left', 800);
      context.globalAlpha = 1;
    }
    // Bottom-right: minimap.
    pill(MAP.x, MAP.y, MAP.width, MAP.height, 12);
    const scale = Math.min((MAP.width - 24) / WORLD.width, (MAP.height - 24) / WORLD.height);
    const ox = MAP.x + (MAP.width - WORLD.width * scale) / 2;
    const oy = MAP.y + (MAP.height - WORLD.height * scale) / 2;
    context.strokeStyle = 'rgba(244,246,248,0.55)';
    context.lineWidth = 2.5;
    context.beginPath();
    for (let i = 0; i < track.samples.length; i += 1) {
      const s = track.samples[i];
      if (i === 0) context.moveTo(ox + s.x * scale, oy + s.y * scale);
      else context.lineTo(ox + s.x * scale, oy + s.y * scale);
    }
    context.closePath();
    context.stroke();
    for (const entry of board) {
      const c = entry.car;
      context.fillStyle = c.color;
      context.beginPath();
      context.arc(ox + c.x * scale, oy + c.y * scale, c.player ? 5 : 3.5, 0, Math.PI * 2);
      context.fill();
      if (c.player) {
        context.strokeStyle = '#f4f6f8';
        context.lineWidth = 2;
        context.stroke();
      }
    }
  }

  function drawPanel(title, lines, prompt, accent) {
    context.fillStyle = 'rgba(8, 14, 24, 0.5)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const width = 680;
    const height = 150 + lines.length * 36 + 84;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    pill(x, y, width, height, 16);
    text(title, VIEW.width / 2, y + 74, 46, accent ?? PALETTE.text, 'center', 800);
    for (let i = 0; i < lines.length; i += 1) {
      text(lines[i], VIEW.width / 2, y + 128 + i * 36, 21, PALETTE.muted, 'center', 500);
    }
    const pulse = 0.65 + 0.35 * Math.sin(frame / 18);
    context.globalAlpha = pulse;
    text(prompt, VIEW.width / 2, y + height - 36, 22, PALETTE.gold, 'center', 700);
    context.globalAlpha = 1;
  }

  function drawTitle(world, best) {
    const lines = [
      'A three-lap coastal circuit sprint — six cars, one crown.',
      'Brake late into the Harbor Hairpin, carry speed through the Lighthouse Sweep.',
      'Arrows or W A S D to drive · Space is the handbrake · P pauses · R restarts',
      'Hold the mouse to drive, or click to start.',
    ];
    if (best > 0) lines.push(`Best total time: ${formatTime(best)}`);
    drawPanel('EMBER COAST RACING', lines, 'PRESS SPACE OR CLICK TO START');
  }

  function drawResults(world) {
    const st = world.state;
    const results = st.results ?? [];
    const mine = results.find((r) => r.player);
    const title = mine ? `P${mine.place} — ${mine.place === 1 ? 'YOU WIN' : 'RACE OVER'}` : 'RACE OVER';
    // A hand-laid table reads better than one panel line per row, so draw it raw.
    context.fillStyle = 'rgba(8, 14, 24, 0.5)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const width = 680;
    const height = 210 + results.length * 38 + 70;
    const x = (VIEW.width - width) / 2;
    const y = (VIEW.height - height) / 2;
    pill(x, y, width, height, 16);
    text(title, VIEW.width / 2, y + 72, 44, mine && mine.place === 1 ? PALETTE.gold : PALETTE.text, 'center', 800);
    text('Ember Coast Circuit · 3 laps', VIEW.width / 2, y + 108, 20, PALETTE.muted, 'center', 500);
    for (let i = 0; i < results.length; i += 1) {
      const r = results[i];
      const ry = y + 152 + i * 38;
      context.fillStyle = r.color;
      context.beginPath();
      context.arc(x + 52, ry - 7, 8, 0, Math.PI * 2);
      context.fill();
      text(`${r.place}. ${r.name}${r.player ? ' (YOU)' : ''}`, x + 72, ry, 21, r.player ? PALETTE.text : PALETTE.muted, 'left', r.player ? 700 : 500);
      const time = r.time ? formatTime(r.time) : `LAP ${r.lap}/${LAPS}`;
      const best = r.bestLap ? `best ${formatTime(r.bestLap)}` : '';
      text(`${time}   ${best}`, x + width - 40, ry, 21, PALETTE.muted, 'right', 500);
    }
    const pulse = 0.65 + 0.35 * Math.sin(frame / 18);
    context.globalAlpha = pulse;
    text('PRESS R TO RACE AGAIN', VIEW.width / 2, y + height - 30, 22, PALETTE.gold, 'center', 700);
    context.globalAlpha = 1;
  }

  /** Where the camera wants to be for this world: the player, a lookahead in
   * its direction of travel, and a zoom that tightens with speed. */
  function cameraTarget(world) {
    const st = world.state;
    const player = st.player;
    const speedRatio = Math.min(1, player.speed() / CAR.topSpeed);
    const lookX = player.car.vx * 0.28;
    const lookY = player.car.vy * 0.28;
    const zoom = st.phase === 'countdown' || st.phase === 'grid' ? 0.82 : 1.06 - 0.22 * speedRatio;
    const viewW = VIEW.width / zoom;
    const viewH = VIEW.height / zoom;
    const x = Math.min(Math.max(player.car.x + lookX, viewW / 2), WORLD.width - viewW / 2);
    const y = Math.min(Math.max(player.car.y + lookY, viewH / 2), WORLD.height - viewH / 2);
    return { x, y, zoom };
  }

  /** Put the camera straight on its target: for screenshots, which paint only
   * a couple of frames and cannot wait for the follow to catch up. */
  function snap(world) {
    const target = cameraTarget(world);
    cam.x = target.x;
    cam.y = target.y;
    cam.zoom = target.zoom;
  }

  /** Paint one frame: the world, then the HUD or a panel for the screen. */
  function draw(world, screen, best) {
    frame += 1;
    const st = world.state;
    const player = st.player;
    const speedRatio = Math.min(1, player.speed() / CAR.topSpeed);
    // Camera: follow the player with a lookahead in its direction of travel.
    // On the grid and under the lights the view pulls back to show the field.
    const target = cameraTarget(world);
    cam.zoom += (target.zoom - cam.zoom) * 0.04;
    cam.x += (target.x - cam.x) * 0.08;
    cam.y += (target.y - cam.y) * 0.08;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // World space: view scale, then camera zoom and offset.
    const s = view.scale * cam.zoom;
    context.setTransform(s, 0, 0, s, view.x + (VIEW.width / 2 - cam.x * cam.zoom) * view.scale, view.y + (VIEW.height / 2 - cam.y * cam.zoom) * view.scale);
    context.drawImage(ground, 0, 0, WORLD.width, WORLD.height);
    drawTrack();
    drawSkids(world);
    const board = world.positions();
    for (let i = board.length - 1; i >= 0; i -= 1) drawCar(board[i]);
    drawParticles(world);
    // Screen space for the HUD and panels.
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSpeedLines(speedRatio);
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best);
      return;
    }
    drawHud(world);
    if (screen === SCREEN_PAUSED) drawPanel('PAUSED', ['The field waits for you.'], 'PRESS P TO RESUME');
    else if (screen === SCREEN_OVER) drawResults(world);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, snap };
}
