const HI_KEY = "dino-runner-3d:hi";
const WORLD_KEY = "dino-runner-3d:world";
const MUTE_KEY = "dino-runner-3d:mute";
const DISPLAY_KEY = "dino-runner-3d:display";
const INTRO_KEY = "dino-runner-3d:intro";

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export function loadHi() {
  const n = Number(read(HI_KEY));
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function saveHi(score) {
  write(HI_KEY, String(Math.floor(score)));
}

export function loadMute() {
  return read(MUTE_KEY) === "1";
}

export function saveMute(muted) {
  write(MUTE_KEY, muted ? "1" : "0");
}

/**
 * @returns {Array<{x:number,y:number,z:number,t:string}>|null}
 * null means "nothing saved yet" (use the demo). An empty array is a saved empty world.
 */
export function loadWorld(isValid) {
  const raw = read(WORLD_KEY);
  if (!raw) return null;
  try {
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || !Array.isArray(data.cells)) return null;
    return data.cells.filter(isValid);
  } catch {
    return null;
  }
}

export function saveWorld(cells) {
  return write(WORLD_KEY, JSON.stringify({ v: 1, cells }));
}

const SIZES = ["small", "medium", "large"];

/** Screen size and fullscreen layout. Default is a large play area. */
export function loadDisplay() {
  const fallback = { size: "large", fullscreen: false };
  const raw = read(DISPLAY_KEY);
  if (!raw) return fallback;
  try {
    const data = JSON.parse(raw);
    return {
      size: SIZES.includes(data.size) ? data.size : "large",
      fullscreen: !!data.fullscreen,
    };
  } catch {
    return fallback;
  }
}

/** First-run intro, plus a setting to play it again on every new game. */
export function loadIntro() {
  const raw = read(INTRO_KEY);
  if (!raw) return { seen: false, replay: false };
  try {
    const data = JSON.parse(raw);
    return { seen: !!data.seen, replay: !!data.replay };
  } catch {
    return { seen: false, replay: false };
  }
}

export function saveIntro(prefs) {
  return write(INTRO_KEY, JSON.stringify({
    v: 1,
    seen: !!prefs.seen,
    replay: !!prefs.replay,
  }));
}

export function saveDisplay(prefs) {
  return write(DISPLAY_KEY, JSON.stringify({
    v: 1,
    size: SIZES.includes(prefs.size) ? prefs.size : "large",
    fullscreen: !!prefs.fullscreen,
  }));
}
