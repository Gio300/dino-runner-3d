import { loadMute, saveMute } from "./storage.js";

/** Tiny synthesized blips. No audio files, so the site stays static. */
export function createAudio() {
  let ctx = null;
  let muted = loadMute();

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
      context();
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
