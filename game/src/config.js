// Every tuning number, colour and name in one place. The world is a fixed
// 3200x2200 map; the renderer scales a 1280x720 view of it to the window, so
// no rule below depends on the screen size.

export const WORLD = { width: 4800, height: 3300 };
export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Laps in a race. */
export const LAPS = 3;

/** Speeds are px/s on the map; the HUD shows speed * KMH_PER_PX. */
export const KMH_PER_PX = 0.375;

export const CAR = {
  length: 36,
  width: 19,
  radius: 20,
  topSpeed: 640,
  engineAccel: 430,
  brakeDecel: 780,
  reverseMax: 170,
  /** Steering rate at standstill and at top speed (rad/s); it blends between them. */
  steerLow: 2.1,
  steerHigh: 1.15,
  /** How fast sideways velocity is pulled back to the heading (per second). */
  gripAsphalt: 7.5,
  gripGrass: 4.6,
  /** Grip while steering hard at speed: low grip is what lets the tail step out. */
  gripDrift: 3.1,
  /** Off the asphalt the engine is weaker and the car drags. */
  grassAccel: 0.45,
  grassTopSpeed: 265,
};

export const TRACK = {
  /** Half the asphalt width, in px. */
  halfWidth: 78,
  /** Kerb strip outside the asphalt edge. */
  kerb: 14,
  /** How far apart, in px, the centreline is resampled for lookups. */
  sampleStep: 6,
};

/**
 * The circuit's centreline, as control points in travel order (a closed
 * Catmull-Rom loop through them). The start/finish line is at point 0, on the
 * Sunset Straight along the south side.
 */
export const TRACK_POINTS = [
  [780, 2640], // 0 start/finish
  [1875, 2715], // 1 Sunset Straight
  [3075, 2595], // 2 Sunset Straight
  [3930, 2280], // 3 Palm Bend
  [4320, 1620], // 4 Anchor Turn
  [4110, 930], // 5 Cliff Esses
  [3480, 705], // 6 Cliff Esses
  [2820, 960], // 7 Cliff Esses
  [2220, 645], // 8 Lighthouse Sweep
  [1515, 585], // 9 Lighthouse Sweep
  [915, 840], // 10 Harbor Hairpin
  [570, 1440], // 11 Jetty Run
  [540, 2130], // 12 Jetty Run
];

/** Named corners, keyed by control-point index: the name shown when a driver enters one. */
export const CORNER_NAMES = {
  0: 'START / FINISH',
  1: 'SUNSET STRAIGHT',
  2: 'SUNSET STRAIGHT',
  3: 'PALM BEND',
  4: 'ANCHOR TURN',
  5: 'CLIFF ESSES',
  6: 'CLIFF ESSES',
  7: 'CLIFF ESSES',
  8: 'LIGHTHOUSE SWEEP',
  9: 'LIGHTHOUSE SWEEP',
  10: 'HARBOR HAIRPIN',
  11: 'JETTY RUN',
  12: 'JETTY RUN',
};

/** The six-car field. The player is last on the grid; the race is about coming through. */
export const FIELD_CARS = [
  { name: 'KESTREL', color: '#e5484d', dark: '#8f1f24', skill: 1.0, line: -34 },
  { name: 'MAKO', color: '#f5c542', dark: '#9a7414', skill: 0.985, line: 30 },
  { name: 'VESPER', color: '#3fbf6f', dark: '#1d6b38', skill: 0.97, line: -12 },
  { name: 'JUNIPER', color: '#9b6bff', dark: '#4d2a9e', skill: 0.955, line: 36 },
  { name: 'ORION', color: '#ff8a3d', dark: '#96400a', skill: 0.94, line: -26 },
  { name: 'AZZURA', color: '#2f7bff', dark: '#173f8f', skill: 1.0, line: 0, player: true },
];

/** Countdown lights: seconds each red light holds before the green. */
export const COUNTDOWN = { light: 0.85, go: 0.45 };

export const PALETTE = {
  backdrop: '#0c1420',
  grass: '#3d7a37',
  grassDark: '#356b30',
  sand: '#c9b078',
  sea: '#1d5f8a',
  seaDeep: '#174a6e',
  asphalt: '#3a3f47',
  asphaltEdge: '#2c3038',
  centreLine: '#e8e4d2',
  kerbRed: '#d8402f',
  kerbWhite: '#f2efe4',
  wall: '#c8ccd4',
  wallDark: '#9aa0ab',
  text: '#f4f6f8',
  muted: '#aab4c0',
  gold: '#f2c94c',
  panel: 'rgba(12, 20, 32, 0.88)',
  panelEdge: 'rgba(244, 246, 248, 0.25)',
  smoke: 'rgba(220, 224, 230, 0.55)',
  dust: 'rgba(201, 176, 120, 0.6)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best total time is kept between visits (this browser only). */
export const BEST_KEY = 'ember-coast-racing.best';
