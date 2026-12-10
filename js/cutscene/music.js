/**
 * Procedural chiptune. The note pattern comes from the story module.
 * WebAudio only — no sample files. Gain follows the game's mute flag.
 */

function midiHz(midi) {
  return 440 * 2 ** ((midi - 69) / 12);
}

export function createScore(pattern, { isMuted }) {
  let ctx = null;
  let master = null;
  let noise = null;
  let playing = false;
  let origin = 0;
  const armed = new Set();
  let drone = null;

  function context() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.4);
    noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function schedule(track, note, when, beatDur) {
    const c = context();
    if (!c || !master) return;
    if (when < c.currentTime - 0.02) return;
    const dur = Math.max(0.03, note.dur * beatDur);
    const gain = c.createGain();
    gain.connect(master);
    const peak = track.gain || 0.04;
    gain.gain.setValueAtTime(peak, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    if (track.noise) {
      const src = c.createBufferSource();
      src.buffer = noise;
      const filter = c.createBiquadFilter();
      filter.type = "highpass";
      filter.frequency.value = 1800;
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

  function update() {
    const c = context();
    if (!c || !playing || !master) return;
    if (c.state === "suspended") c.resume();
    master.gain.value = isMuted() ? 0 : 0.9;
    const beatDur = 60 / pattern.bpm;
    const loop = pattern.loopBeats * beatDur;
    const now = c.currentTime;
    const songNow = now - origin;
    const horizon = songNow + 0.18;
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
    if (armed.size > 400) {
      const keep = songNow - loop;
      for (const key of armed) {
        const parts = key.split(":");
        const at = Number(parts[2]) * beatDur + Number(parts[1]) * loop;
        if (at < keep) armed.delete(key);
      }
    }
  }

  function sync(cues) {
    const rumble = (cues || []).find((cue) => cue.id === "rumble");
    const c = context();
    if (!c || !master) return;
    if (rumble && !drone) {
      const osc = c.createOscillator();
      osc.type = rumble.wave || "sawtooth";
      osc.frequency.value = midiHz(rumble.midi || 34);
      const filter = c.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 160;
      const gain = c.createGain();
      gain.gain.value = 0.0001;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      const lfo = c.createOscillator();
      lfo.frequency.value = 3.5;
      const lfoGain = c.createGain();
      lfoGain.gain.value = 6;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start();
      drone = { gain, peak: rumble.gain || 0.05 };
    }
    if (drone) {
      const target = rumble && !isMuted() ? drone.peak : 0.0001;
      drone.gain.gain.setTargetAtTime(target, c.currentTime, 0.25);
    }
  }

  return {
    sync,
    start() {
      const c = context();
      if (!c) return;
      if (c.state === "suspended") c.resume();
      origin = c.currentTime + 0.06;
      playing = true;
      armed.clear();
      update();
    },
    update,
    stop() {
      playing = false;
      if (master) master.gain.value = 0;
    },
  };
}
