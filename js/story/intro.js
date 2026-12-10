/**
 * Engine-neutral intro. Times are seconds. Positions are [x, y, z].
 * No Three.js, no DOM, no audio API — a Roblox port can read the same fields.
 * The Luau mirror lives at roblox/src/shared/IntroStory.luau.
 */

export const introStory = {
  id: "intro",
  version: 1,
  duration: 26,
  camera: [
    { t: 0, pos: [2.1, 1.85, 3.15], look: [0.1, 1.05, 0.15] },
    { t: 6, pos: [0.85, 1.42, 1.85], look: [0.0, 1.18, 0.05] },
    { t: 11.5, pos: [0.04, 1.22, 0.62], look: [0.0, 1.2, -0.05] },
    { t: 12.45, pos: [0.0, 1.2, 0.28], look: [0.0, 1.2, -0.4] },
    { t: 12.7, pos: [-4.2, 5.4, 13.6], look: [1.6, 1.3, 0.4] },
    { t: 17, pos: [-2.4, 6.8, 14.2], look: [0.4, 4.2, -1.2] },
    { t: 22, pos: [-3.6, 6.2, 15.4], look: [3.2, 7.5, -6] },
    { t: 25.5, pos: [-5.2, 5.2, 12.8], look: [2.4, 1.4, 1.2] },
  ],
  phases: [
    { id: "desk", t: 0 },
    { id: "crt", t: 6 },
    { id: "enter", t: 12.6 },
    { id: "virus", t: 17 },
    { id: "asteroid", t: 22 },
    { id: "handoff", t: 25.2 },
  ],
  captions: [
    {
      t: 0.6,
      dur: 5.2,
      charsPerSec: 28,
      text: "The owner is never here. They leave the computer running, and they just don't come back.",
    },
    {
      t: 6.2,
      dur: 5.4,
      charsPerSec: 26,
      text: "On the old screen, a herd of dinosaurs is still running.",
    },
    {
      t: 13.2,
      dur: 3.4,
      charsPerSec: 26,
      text: "Inside the glass is their whole world. A black grid, and nothing else.",
    },
    {
      t: 17.1,
      dur: 4.6,
      charsPerSec: 30,
      text: "Something tears through the ceiling of the simulation.",
    },
    {
      t: 22.2,
      dur: 3.2,
      charsPerSec: 28,
      text: "The virus takes the machine. Run.",
    },
  ],
  actors: [
    { id: "skip", style: "jump", home: [0.4, 0, 0.2], player: true },
    { id: "pip", style: "spin", home: [-2.3, 0, 1.5] },
    { id: "moss", style: "flail", home: [2.4, 0, 1.7] },
    { id: "nib", style: "bump", home: [-1.2, 0, 3.1] },
    { id: "dot", style: "circle", home: [1.5, 0, 3.4] },
    { id: "zip", style: "jump", home: [0.1, 0, 4.6] },
  ],
  bubbles: [
    { id: "b1", speaker: "pip", t: 17.5, dur: 1.7, text: "AAAH!" },
    { id: "b2", speaker: "moss", t: 18.0, dur: 2.1, text: "not again!" },
    { id: "b3", speaker: "nib", t: 18.5, dur: 2.4, text: "who unplugged the sky?!" },
    { id: "b4", speaker: "dot", t: 19.2, dur: 2.2, text: "I just respawned!" },
    { id: "b5", speaker: "zip", t: 19.8, dur: 1.8, text: "RUN!!" },
    { id: "b6", speaker: "skip", t: 20.4, dur: 1.6, text: "AAAH!" },
    { id: "v1", speaker: "virus", t: 19.7, dur: 2.1, glitch: true, text: "FINALLY... AN UNATTENDED MACHINE." },
    { id: "v2", speaker: "virus", t: 21.5, dur: 2.0, glitch: true, text: "I WILL CORRUPT EVERY BYTE." },
    { id: "v3", speaker: "virus", t: 23.2, dur: 2.4, glitch: true, text: "THIS COMPUTER IS MINE. PREPARE FOR DELETION." },
  ],
  /**
   * Named virus moods. A port reads `id` and the eye/motion fields;
   * it does not need Three.js. `u` across the state is computed by the sequencer.
   * ominous = break-in. angry = it has seen the dinosaurs (speech follows).
   */
  virus: {
    rest: [0, 14, -1],
    seen: [0, 5.4, -1],
    states: [
      {
        id: "hidden",
        t: 0,
        eye: { intensity: 0, pulse: 0, squash: 1, lids: false, flicker: false },
        spin: 0,
        shake: 0,
        scalePulse: 0,
        cracks: 0,
      },
      {
        id: "ominous",
        t: 17,
        eye: { intensity: 0.28, pulse: 0.6, squash: 1, lids: false, flicker: false },
        spin: 0.28,
        shake: 0,
        scalePulse: 0,
        cracks: 1,
      },
      {
        id: "angry",
        t: 19.55,
        eye: { intensity: 1.7, pulse: 0, squash: 0.55, lids: true, flicker: true },
        spin: 0.08,
        shake: 0.09,
        scalePulse: 0.07,
        cracks: 1,
      },
    ],
  },
  audio: {
    bpm: 84,
    loopBeats: 8,
    cues: [
      { id: "rumble", t: 17, dur: 9, wave: "sawtooth", midi: 34, gain: 0.055 },
    ],
    tracks: [
      {
        id: "bass",
        wave: "square",
        gain: 0.045,
        notes: [
          { beat: 0, dur: 1.5, midi: 36 },
          { beat: 2, dur: 1.5, midi: 43 },
          { beat: 4, dur: 1.5, midi: 41 },
          { beat: 6, dur: 1.5, midi: 38 },
        ],
      },
      {
        id: "lead",
        wave: "triangle",
        gain: 0.035,
        notes: [
          { beat: 0, dur: 0.45, midi: 72 },
          { beat: 0.5, dur: 0.4, midi: 74 },
          { beat: 1, dur: 0.5, midi: 79 },
          { beat: 2, dur: 0.45, midi: 76 },
          { beat: 3, dur: 0.9, midi: 72 },
          { beat: 4, dur: 0.45, midi: 74 },
          { beat: 5, dur: 0.4, midi: 77 },
          { beat: 6, dur: 0.45, midi: 79 },
          { beat: 7, dur: 0.9, midi: 74 },
        ],
      },
      {
        id: "kick",
        wave: "sine",
        gain: 0.07,
        notes: [
          { beat: 0, dur: 0.12, midi: 36 },
          { beat: 2, dur: 0.12, midi: 36 },
          { beat: 4, dur: 0.12, midi: 36 },
          { beat: 6, dur: 0.12, midi: 38 },
        ],
      },
      {
        id: "hat",
        noise: true,
        gain: 0.025,
        notes: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((beat) => ({
          beat,
          dur: 0.045,
          midi: 0,
        })),
      },
    ],
  },
  tutorial: [
    { id: "steer", prompt: "Hold LEFT or RIGHT to steer", until: "steer", dur: 7 },
    { id: "jump", prompt: "JUMP over a cactus", until: "jump", dur: 7 },
    { id: "duck", prompt: "DUCK under a low bird", until: "duck", dur: 6 },
    { id: "boost", prompt: "Hold RUN to boost", until: "boost", dur: 6 },
    { id: "camera", prompt: "Drag the screen to look around", until: "camera", dur: 7 },
  ],
};

export function phaseAt(story, t) {
  let phase = story.phases[0];
  for (const item of story.phases) {
    if (t >= item.t) phase = item;
  }
  return phase;
}
