/**
 * Tunables and the prop registry.
 * To add a block: append a PROP, then handle its id in js/props.js.
 * To add a mode later: branch in js/game.js (menu / play / build).
 */

export const PIXEL = 0.07;
export const DINO_DEPTH = 5;
export const OBSTACLE_DEPTH = 4;
export const PTERO_PIXEL = 0.048;

export const CELL = 2;
export const LEVEL_H = 1.7;
export const TRACK_CELLS_X = 40;
export const TRACK_Z = [-2, -1, 0, 1, 2];
export const LEVELS = 4;
export const TRACK_LENGTH = TRACK_CELLS_X * CELL;

export const LEVEL_NAMES = ["GROUND", "LOW", "MID", "HIGH"];

/** World Y of a placed pterodactyl, chosen by the build-grid level. */
export const PTERO_ALTITUDE = [1.55, 2.15, 3.15, 3.55];

export const PHYSICS = {
  gravity: 30,
  jumpV: 16.2,
  shortHop: 0.82,
  fastFall: 2.5,
  baseSpeed: 8.6,
  menuSpeed: 7.2,
  maxSpeed: 20,
  boostSpeed: 27,
  accel: 0.32,
  scoreRate: 2.4,
  coyote: 0.1,
  jumpBuffer: 0.12,
  intro: 0.85,
};

/** One tap or swipe yaws onto the next cardinal. Movement snaps; the camera eases. */
export const TURN = {
  dur: 0.2,
};

/** Hits before a game over, plus a blink and a slow refill. */
export const HEALTH = {
  max: 4,
  invuln: 0.8,
  regenDelay: 3.5,
  regenEvery: 4,
};

/** Full bar is a higher jump. A second press in the air spends more and flips. */
export const STAMINA = {
  max: 1,
  min: 0.08,
  regen: 0.34,
  jumpCost: 0.34,
  doubleCost: 0.3,
  powerMul: 1.42,
};

export const FLIP = {
  dur: 0.46,
};

/** Extra margin, in world units, around each cactus silhouette box. */
export const CACTUS_HIT_MARGIN = 0.04;

export const CAMERA = {
  fov: 50,
  /** Menu still uses the angled side view. Play uses the chase rig. */
  play: { x: -7.0, y: 5.7, z: 11.4, lookX: 4.4, lookY: 1.15, lookZ: -0.7 },
  menu: { x: -6.4, y: 4.3, z: 9.8, lookX: 0.6, lookY: 1.3, lookZ: 0 },
  /** Behind the dino, along the heading he is actually running. */
  chase: { back: 8.2, height: 3.35, lookAhead: 8.4, lookHeight: 1.15, side: 2.6 },
  /** How quickly the follow yaw settles behind a new cardinal heading. */
  follow: 18,
  /** Drag orbit. Offsets ease back 1.5s after the heading changes and the pointer is idle. */
  manual: {
    yawSpeed: 0.0055,
    pitchSpeed: 0.004,
    pitchMin: -0.5,
    pitchMax: 0.55,
    idle: 1.5,
    ease: 2.8,
    arm: 0.05,
  },
};

export const PROPS = [
  { id: "cactus", name: "CACTUS", key: "1" },
  { id: "wide", name: "WIDE", key: "2" },
  { id: "rock", name: "ROCK", key: "3" },
  { id: "ramp", name: "RAMP", key: "4" },
  { id: "platform", name: "PLATFORM", key: "5" },
  { id: "tree", name: "TREE", key: "6" },
  { id: "ptero", name: "PTERO", key: "7" },
  { id: "erase", name: "ERASE", key: "0" },
];

export const PROP_IDS = new Set(PROPS.map((p) => p.id).filter((id) => id !== "erase"));

/** A starter track so Build Mode is fun before the first save. */
export const DEMO_CELLS = [
  { x: 1, y: 0, z: -2, t: "tree" },
  { x: 14, y: 0, z: 2, t: "tree" },
  { x: 4, y: 0, z: -1, t: "rock" },
  { x: 5, y: 0, z: 0, t: "cactus" },
  { x: 7, y: 0, z: 1, t: "rock" },
  { x: 8, y: 0, z: -2, t: "tree" },
  { x: 9, y: 0, z: 0, t: "wide" },
  { x: 11, y: 0, z: 2, t: "tree" },
  { x: 12, y: 0, z: -1, t: "rock" },
  { x: 13, y: 0, z: 0, t: "rock" },
  { x: 16, y: 0, z: 0, t: "ramp" },
  { x: 18, y: 1, z: 0, t: "platform" },
  { x: 19, y: 1, z: 0, t: "platform" },
  { x: 20, y: 1, z: 0, t: "platform" },
  { x: 18, y: 0, z: -2, t: "tree" },
  { x: 21, y: 0, z: 2, t: "tree" },
  { x: 23, y: 0, z: 0, t: "cactus" },
  { x: 24, y: 0, z: 1, t: "rock" },
  { x: 26, y: 0, z: -2, t: "tree" },
  { x: 27, y: 0, z: 0, t: "ptero" },
  { x: 30, y: 0, z: 0, t: "wide" },
  { x: 31, y: 0, z: 2, t: "tree" },
  { x: 33, y: 0, z: -1, t: "rock" },
  { x: 34, y: 2, z: 0, t: "ptero" },
  { x: 36, y: 0, z: 0, t: "cactus" },
  { x: 37, y: 0, z: -2, t: "tree" },
  { x: 38, y: 0, z: 1, t: "rock" },
];
