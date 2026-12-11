import { loadMute, saveMute } from "./storage.js?v=39e4784";

/** Tiny synthesized blips. No audio files, so the site stays static. */
export function createAudio() {
  let ctx = null;
  let muted = loadMute();
  let unlocked = false;
  let rumble = null;

  function context() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    if (muted) return;
    const c = context();
    if (!c) return;
    const osc = c.createOscillator();
    const amp = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, c.currentTime);
    amp.gain.setValueAtTime(gain, c.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    osc.connect(amp);
    amp.connect(c.destination);
    osc.start();
    osc.stop(c.currentTime + dur);
  }

  return {
    unlock() {
      unlocked = true;
      const c = context();
      return c;
    },
    context() {
      return unlocked ? context() : null;
    },
    get unlocked() {
      return unlocked;
    },
    state() {
      return ctx ? ctx.state : "closed";
    },
    /** Quiet drone while the distant asteroid hangs in the sky. */
    setThreat(on) {
      if (!unlocked) return;
      const c = context();
      if (!c) return;
      if (!rumble) {
        const osc = c.createOscillator();
        osc.type = "sawtooth";
        osc.frequency.value = 36;
        const filter = c.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 95;
        const gain = c.createGain();
        gain.gain.value = 0.0001;
        const lfo = c.createOscillator();
        lfo.frequency.value = 0.17;
        const lfoGain = c.createGain();
        lfoGain.gain.value = 3;
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(c.destination);
        osc.start();
        lfo.start();
        rumble = gain;
      }
      const target = on && !muted ? 0.028 : 0.0001;
      rumble.gain.setTargetAtTime(target, c.currentTime, 0.45);
    },
    hurt() {
      tone(160, 0.07, "square", 0.04);
      tone(90, 0.1, "sawtooth", 0.03);
    },
    jump() {
      tone(280, 0.07, "square", 0.045);
      tone(460, 0.09, "square", 0.03);
    },
    score() {
      tone(740, 0.05, "square", 0.035);
      tone(980, 0.08, "square", 0.025);
    },
    die() {
      tone(140, 0.18, "sawtooth", 0.05);
      tone(70, 0.28, "square", 0.04);
    },
    place() {
      tone(520, 0.04, "square", 0.03);
    },
    remove() {
      tone(180, 0.05, "square", 0.03);
    },
    get muted() {
      return muted;
    },
    toggle() {
      muted = !muted;
      saveMute(muted);
      if (!muted) tone(660, 0.05, "square", 0.04);
      return muted;
    },
  };
}
