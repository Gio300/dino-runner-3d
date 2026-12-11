import { phaseAt } from "./intro.js?v=4995211";

function lerp(a, b, u) {
  return a + (b - a) * u;
}

function lerp3(a, b, u) {
  return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
}

function smooth(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

/** Camera pose at time t. Pure. */
export function cameraAt(story, t) {
  const keys = story.camera;
  if (!keys.length) return { pos: [0, 0, 0], look: [0, 0, -1] };
  if (t <= keys[0].t) return { pos: keys[0].pos.slice(), look: keys[0].look.slice() };
  const last = keys[keys.length - 1];
  if (t >= last.t) return { pos: last.pos.slice(), look: last.look.slice() };
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t < b.t) {
      if (b.cut) return { pos: a.pos.slice(), look: a.look.slice() };
      const u = smooth((t - a.t) / Math.max(0.0001, b.t - a.t));
      return { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u) };
    }
    if (t === b.t && i === keys.length - 2) {
      return { pos: b.pos.slice(), look: b.look.slice() };
    }
  }
  return { pos: last.pos.slice(), look: last.look.slice() };
}

function activeCaption(story, t) {
  let found = null;
  for (const cap of story.captions) {
    if (t >= cap.t && t < cap.t + cap.dur) found = cap;
  }
  if (!found) return "";
  const n = Math.max(0, Math.floor((t - found.t) * (found.charsPerSec || 28)));
  return found.text.slice(0, n);
}

function activeBubbles(story, t) {
  return story.bubbles.filter((b) => t >= b.t && t < b.t + b.dur).map((b) => ({
    id: b.id,
    speaker: b.speaker,
    text: b.text,
    glitch: !!b.glitch,
    age: t - b.t,
  }));
}

/** Active named virus mood, plus how far through that mood we are (0..1). */
export function virusAt(story, t) {
  const spec = story.virus;
  if (!spec?.states?.length) return null;
  let state = spec.states[0];
  let next = null;
  for (let i = 0; i < spec.states.length; i++) {
    if (t >= spec.states[i].t) {
      state = spec.states[i];
      next = spec.states[i + 1] || null;
    }
  }
  const end = next ? next.t : story.duration;
  const span = Math.max(0.001, end - state.t);
  const age = Math.max(0, t - state.t);
  return {
    id: state.id,
    t: state.t,
    age,
    u: Math.min(1, age / span),
    eye: state.eye,
    spin: state.spin,
    shake: state.shake,
    scalePulse: state.scalePulse,
    cracks: state.cracks,
    rest: spec.rest,
    seen: spec.seen,
    tint: sampleRgb(spec.tint, t),
  };
}

function sampleRgb(keys, t) {
  if (!keys?.length) return [0.1, 0.6, 0.18];
  if (t <= keys[0].t) return keys[0].rgb.slice();
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.rgb.slice();
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const u = (t - a.t) / Math.max(0.0001, b.t - a.t);
      return lerp3(a.rgb, b.rgb, u);
    }
  }
  return last.rgb.slice();
}

export function bedAt(story, t) {
  const keys = story.audio?.bed;
  if (!keys?.length) return 1;
  if (t <= keys[0].t) return keys[0].v;
  const last = keys[keys.length - 1];
  if (t >= last.t) return last.v;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (t >= a.t && t <= b.t) {
      const u = (t - a.t) / Math.max(0.0001, b.t - a.t);
      return lerp(a.v, b.v, u);
    }
  }
  return last.v;
}

function activeCues(story, t) {
  return (story.audio?.cues || []).filter((cue) => t >= cue.t && t < cue.t + cue.dur);
}

/** Everything a renderer needs for one instant. Pure. */
export function snapshotAt(story, t) {
  const time = Math.max(0, t);
  return {
    t: time,
    phase: phaseAt(story, time).id,
    camera: cameraAt(story, time),
    caption: activeCaption(story, time),
    bubbles: activeBubbles(story, time),
    virus: virusAt(story, time),
    bed: bedAt(story, time),
    cues: activeCues(story, time),
    done: time >= story.duration,
  };
}

/**
 * Plays a story by calling hooks with snapshots. The hooks are the only
 * engine-specific part; this file never imports a renderer.
 */
export function createSequencer(story, hooks = {}) {
  let time = 0;
  let done = false;

  function emit() {
    const snap = snapshotAt(story, time);
    hooks.onSnapshot?.(snap);
    if (snap.done) finish();
    return snap;
  }

  function finish() {
    if (done) return;
    done = true;
    hooks.onDone?.();
  }

  return {
    start() {
      time = 0;
      done = false;
      return emit();
    },
    update(dt) {
      if (done) return snapshotAt(story, time);
      time += Math.max(0, dt);
      return emit();
    },
    seek(t) {
      time = Math.max(0, t);
      done = false;
      return emit();
    },
    skip() {
      time = story.duration;
      finish();
      return snapshotAt(story, time);
    },
    get time() {
      return time;
    },
    get done() {
      return done;
    },
  };
}

/**
 * Tutorial steps from the same story module. `input` is a bag of
 * `() => boolean` checks named by each step's `until` field.
 */
export function createTutorial(steps, hooks = {}) {
  let index = 0;
  let age = 0;
  let finished = false;

  function current() {
    return steps[index] || null;
  }

  function finish() {
    if (finished) return;
    finished = true;
    index = steps.length;
    hooks.onPrompt?.("");
    hooks.onDone?.();
  }

  return {
    start() {
      index = 0;
      age = 0;
      finished = false;
      hooks.onPrompt?.(current()?.prompt || "");
    },
    update(dt, input) {
      if (finished) return null;
      const step = current();
      if (!step) {
        finish();
        return null;
      }
      age += Math.max(0, dt);
      const hit = step.until && typeof input?.[step.until] === "function" && input[step.until]();
      if (hit || age >= (step.dur || 6)) {
        index += 1;
        age = 0;
        const next = current();
        if (!next) finish();
        else hooks.onPrompt?.(next.prompt);
      }
      return current();
    },
    skip() {
      finish();
    },
    get step() {
      return current();
    },
  };
}
