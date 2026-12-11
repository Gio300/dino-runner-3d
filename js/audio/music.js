/**
 * Looping run music. Note data is plain numbers so a Roblox port can
 * replay the same pattern. Web Audio stays in this file.
 */
export const RUN_PATTERN = {
  bpm: 124,
  loopBeats: 8,
  tracks: [
    {
      id: "bass",
      wave: "square",
      gain: 0.03,
      notes: [
        { beat: 0, dur: 0.45, midi: 36 },
        { beat: 0.5, dur: 0.2, midi: 36 },
        { beat: 1, dur: 0.4, midi: 43 },
        { beat: 2, dur: 0.45, midi: 41 },
        { beat: 3, dur: 0.35, midi: 38 },
        { beat: 4, dur: 0.45, midi: 36 },
        { beat: 5, dur: 0.4, midi: 43 },
        { beat: 6, dur: 0.45, midi: 34 },
        { beat: 7, dur: 0.4, midi: 41 },
      ],
    },
    {
      id: "arp",
      wave: "triangle",
      gain: 0.022,
      notes: [
        { beat: 0, dur: 0.18, midi: 67 },
        { beat: 0.5, dur: 0.18, midi: 72 },
        { beat: 1, dur: 0.18, midi: 76 },
        { beat: 1.5, dur: 0.18, midi: 79 },
        { beat: 2, dur: 0.18, midi: 76 },
        { beat: 2.5, dur: 0.18, midi: 72 },
        { beat: 3, dur: 0.18, midi: 74 },
        { beat: 3.5, dur: 0.18, midi: 79 },
        { beat: 4, dur: 0.18, midi: 72 },
        { beat: 4.5, dur: 0.18, midi: 76 },
        { beat: 5, dur: 0.18, midi: 79 },
        { beat: 5.5, dur: 0.18, midi: 84 },
        { beat: 6, dur: 0.18, midi: 79 },
        { beat: 6.5, dur: 0.18, midi: 74 },
        { beat: 7, dur: 0.18, midi: 72 },
        { beat: 7.5, dur: 0.18, midi: 67 },
      ],
    },
    {
      id: "kick",
      wave: "sine",
      gain: 0.04,
      notes: [
        { beat: 0, dur: 0.1, midi: 36 },
        { beat: 2, dur: 0.08, midi: 38 },
        { beat: 4, dur: 0.1, midi: 36 },
        { beat: 6, dur: 0.08, midi: 36 },
      ],
    },
    {
      id: "hat",
      noise: true,
      gain: 0.012,
      notes: [0.5, 1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5].map((beat) => ({
        beat,
        dur: 0.04,
        midi: 0,
      })),
    },
  ],
};

function midiHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function createRunMusic(pattern, { context, isMuted, isUnlocked }) {
  let master = null;
  let noise = null;
  let playing = false;
  let origin = 0;
  let boost = 1;
  const armed = new Set();

  function ensure(c) {
    if (master || !c) return;
    master = c.createGain();
    master.gain.value = 0.0001;
    master.connect(c.destination);
    const len = Math.floor(c.sampleRate * 0.25);
    noise = c.createBuffer(1, len, c.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }

  function schedule(track, note, when, beatDur) {
    const c = context();
    if (!c || !master) return;
    const dur = Math.max(0.03, note.dur * beatDur);
    const gain = c.createGain();
    gain.connect(master);
    const peak = track.gain || 0.02;
    gain.gain.setValueAtTime(peak, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    if (track.noise) {
      const src = c.createBufferSource();
      src.buffer = noise;
      const filter = c.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 2200;
      src.connect(filter);
      filter.connect(gain);
      src.start(when);
      src.stop(when + dur);
      return;
    }
    const osc = c.createOscillator();
    osc.type = track.wave || "square";
    osc.frequency.setValueAtTime(midiHz(note.midi || 60), when);
    osc.connect(gain);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  function level() {
    return playing && !isMuted() ? 0.42 * boost : 0.0001;
  }

  return {
    arm(c) {
      ensure(c);
    },
    setBoost(on) {
      boost = on ? 1.22 : 1;
    },
    /**
     * Play only while the run is active. Calling it again does not stack
     * a second loop; pausing just ducks the bus and drops the clock.
     */
    setPlaying(on) {
      const c = context();
      if (!isUnlocked() || !c) return;
      ensure(c);
      if (on && !playing) {
        playing = true;
        origin = c.currentTime + 0.04;
        armed.clear();
      } else if (!on && playing) {
        playing = false;
        armed.clear();
      }
      master.gain.setTargetAtTime(level(), c.currentTime, 0.06);
    },
    update() {
      const c = context();
      if (!c || !master) return;
      master.gain.setTargetAtTime(level(), c.currentTime, 0.05);
      if (!playing || isMuted()) return;
      const beatDur = 60 / pattern.bpm;
      const loop = pattern.loopBeats * beatDur;
      const songNow = c.currentTime - origin;
      const horizon = songNow + 0.16;
      for (const track of pattern.tracks) {
        for (const note of track.notes) {
          const base = note.beat * beatDur;
          const loopIndex = Math.floor(horizon / loop);
          for (let k = Math.max(0, loopIndex - 1); k <= loopIndex + 1; k++) {
            const at = base + k * loop;
            if (at < songNow - 0.02 || at > horizon) continue;
            const key = `${track.id}:${k}:${note.beat}`;
            if (armed.has(key)) continue;
            armed.add(key);
            schedule(track, note, origin + at, beatDur);
          }
        }
      }
      if (armed.size > 300) {
        const keep = songNow - loop;
        for (const key of armed) {
          const parts = key.split(":");
          const at = Number(parts[2]) * beatDur + Number(parts[1]) * loop;
          if (at < keep) armed.delete(key);
        }
      }
    },
    get playing() {
      return playing;
    },
    audible() {
      return playing && !isMuted();
    },
  };
}
