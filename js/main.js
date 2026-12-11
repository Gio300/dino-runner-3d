import { PROPS } from "./config.js?v=4995211";
import { createGame } from "./game.js?v=4995211";
import { loadDisplay, loadIntro, saveDisplay, saveIntro } from "./storage.js?v=4995211";

const $ = (id) => document.getElementById(id);

const boot = $("boot");
const menu = $("menu");
const help = $("help");
const over = $("over");
const buildEl = $("build");
const hud = $("hud");
const pause = $("pause");
const flash = $("flash");
const toast = $("toast");
const stage = $("stage");

const display = loadDisplay();
let powered = true;

function show(el, on) {
  el.classList.toggle("hidden", !on);
}

function pad(n) {
  return String(Math.max(0, Math.floor(n))).padStart(5, "0");
}

let toastTimer = 0;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 1400);
}

function applyDisplay() {
  document.body.dataset.size = display.size;
  document.body.classList.toggle("fs", display.fullscreen);
  for (const button of document.querySelectorAll("#size-row button")) {
    button.classList.toggle("lit", button.dataset.size === display.size);
  }
  const full = $("btn-fullscreen");
  full.classList.toggle("lit", display.fullscreen);
  full.textContent = display.fullscreen ? "EXIT FULLSCREEN" : "FULLSCREEN";
  requestAnimationFrame(() => game?.resize());
}

const handheldQuery = window.matchMedia("(max-width: 900px), (pointer: coarse)");
function syncShell() {
  const handheld = handheldQuery.matches;
  document.body.classList.toggle("handheld", handheld);
  document.body.classList.toggle("desktop", !handheld);
  requestAnimationFrame(() => game?.resize());
}

applyDisplay();
syncShell();
handheldQuery.addEventListener("change", syncShell);

let helpFrom = "menu";
let game;

try {
  game = createGame($("view"), {
    onMode(mode, detail) {
      const playing = mode === "play" || mode === "pause" || mode === "over";
      document.body.dataset.mode = mode;
      show(menu, mode === "menu");
      show(buildEl, mode === "build");
      show(hud, playing);
      show(pause, mode === "pause");
      show(over, mode === "over");
      show($("cutscene"), mode === "intro");
      if (mode !== "intro") {
        $("cutscene").classList.remove("glitching");
        $("glitch-overlay").classList.remove("on");
      }
      if (mode !== "play") show($("tutorial-prompt"), false);
      show($("play-actions"), mode !== "build");
      show($("build-actions"), mode === "build");
      $("btn-pause").textContent = mode === "pause" ? "RESUME" : "PAUSE";
      if (mode !== "help") show(help, false);
      $("menu-hi").textContent = pad(detail.hi || 0);
      $("hi").textContent = pad(detail.hi || 0);
      if (mode === "over") {
        $("over-score").textContent = pad(detail.score || 0);
        $("over-hi").textContent = `HI ${pad(detail.hi || 0)}`;
        $("over-best").classList.toggle("hidden", !detail.best);
        $("btn-over-build").classList.toggle("hidden", detail.course !== "custom");
      }
    },
    onScore(score, hi) {
      $("score").textContent = pad(score);
      $("hi").textContent = pad(hi);
      $("menu-hi").textContent = pad(hi);
    },
    onBuild(info) {
      $("build-meta").textContent = `${info.count} BLOCKS`;
      $("height-label").textContent = info.levelName;
      for (const button of document.querySelectorAll("#tools button")) {
        button.classList.toggle("active", button.dataset.tool === info.tool);
      }
    },
    onToast: showToast,
    onFlash() {
      flash.classList.remove("on");
      void flash.offsetWidth;
      flash.classList.add("on");
    },
    onCloseHelp() {
      show(help, false);
      if (helpFrom === "menu") show(menu, true);
    },
    onCaption(text, phase) {
      $("cutscene-caption").textContent = text || "";
      const glitch = phase === "anger" || phase === "asteroid";
      $("cutscene").classList.toggle("glitching", glitch);
      $("glitch-overlay").classList.toggle("on", glitch);
    },
    onPrompt(text) {
      $("tutorial-prompt").textContent = text || "";
      show($("tutorial-prompt"), !!text && document.body.dataset.mode === "play");
    },
    onVitals(v) {
      const health = $("meter-health");
      const stamina = $("meter-stamina");
      if (!health || !stamina) return;
      health.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, v.health))})`;
      stamina.firstElementChild.style.transform = `scaleX(${Math.max(0, Math.min(1, v.stamina))})`;
      health.classList.toggle("low", v.health <= 0.34);
      stamina.classList.toggle("full", v.stamina >= 0.98);
      stage.classList.toggle("power", !!v.power);
    },
  });

  function wire(id, fn) {
    $(id).addEventListener("click", () => {
      game.unlockAudio();
      fn();
    });
  }

  wire("btn-play", () => game.startEndless());
  $("btn-skip").addEventListener("click", (event) => {
    event.stopPropagation();
    game.unlockAudio();
    game.skipIntro();
  });
  $("cutscene").addEventListener("pointerdown", (event) => {
    if (event.target.closest("#btn-skip")) return;
    game.unlockAudio();
    game.skipIntro();
  });
  wire("btn-build", () => game.openBuild());
  wire("btn-help", () => {
    helpFrom = "menu";
    show(menu, false);
    show(help, true);
  });
  wire("btn-help-close", () => {
    show(help, false);
    show(menu, true);
  });
  wire("btn-retry", () => game.retry());
  wire("btn-over-menu", () => game.openMenu());
  wire("btn-over-build", () => game.openBuild());
  wire("btn-resume", () => game.resume());
  wire("btn-pause-menu", () => game.openMenu());
  wire("btn-build-menu", () => game.openMenu());
  wire("btn-build-play", () => game.startCustom());
  wire("btn-save", () => game.saveBuild());
  wire("btn-load", () => game.loadBuild());

  let clearArm = 0;
  wire("btn-clear", () => {
    const button = $("btn-clear");
    if (Date.now() - clearArm > 1800) {
      clearArm = Date.now();
      button.textContent = "SURE?";
      return;
    }
    game.clearBuild();
    button.textContent = "CLEAR";
    clearArm = 0;
  });

  wire("btn-height-up", () => game.nudgeHeight(1));
  wire("btn-height-down", () => game.nudgeHeight(-1));

  const tools = $("tools");
  for (const prop of PROPS) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tool = prop.id;
    button.textContent = prop.name;
    button.addEventListener("click", () => {
      game.unlockAudio();
      game.setTool(prop.id);
    });
    tools.appendChild(button);
  }

  const soundButtons = [$("btn-sound"), $("btn-sound-top"), $("btn-sound-pad")];
  function paintSound(muted) {
    document.body.classList.toggle("muted", muted);
    $("btn-sound").textContent = muted ? "OFF" : "SND";
    $("btn-sound").setAttribute("aria-pressed", muted ? "true" : "false");
    $("btn-sound-top").textContent = muted ? "MUTED" : "SOUND";
    $("btn-sound-pad").setAttribute("aria-pressed", muted ? "true" : "false");
  }
  for (const button of soundButtons) {
    button.addEventListener("click", () => {
      game.unlockAudio();
      paintSound(game.toggleMute());
    });
  }

  function hold(id, onDown, onUp) {
    const button = $(id);
    const down = (event) => {
      event.preventDefault();
      game.unlockAudio();
      button.setPointerCapture?.(event.pointerId);
      onDown();
    };
    button.addEventListener("pointerdown", down);
    button.addEventListener("pointerup", onUp);
    button.addEventListener("pointercancel", onUp);
    button.addEventListener("lostpointercapture", onUp);
  }

  hold("btn-jump", () => game.pressJump(true), () => game.pressJump(false));
  hold("btn-duck", () => game.setDuck(true), () => game.setDuck(false));
  hold("btn-boost", () => game.setBoost(true), () => game.setBoost(false));
  $("btn-place").addEventListener("click", () => {
    game.unlockAudio();
    game.placeHere();
  });
  $("btn-erase-pad").addEventListener("click", () => {
    game.unlockAudio();
    game.eraseHere();
  });

  for (const button of document.querySelectorAll("#dpad .dp")) {
    const dir = button.dataset.dir;
    let timer = 0;
    const pulse = (first) => {
      const mode = document.body.dataset.mode;
      if (mode === "build") {
        if (dir === "left") game.nudgeFocus(-1);
        if (dir === "right") game.nudgeFocus(1);
        if (dir === "up") game.nudgeHeight(1);
        if (dir === "down") game.nudgeHeight(-1);
        return;
      }
      if (!first) return;
      if (dir === "up") game.pressJump(true);
      if (dir === "down") game.setDuck(true);
    };
    const start = (event) => {
      event.preventDefault();
      game.unlockAudio();
      button.setPointerCapture?.(event.pointerId);
      pulse(true);
      const playing = document.body.dataset.mode !== "build";
      if (dir === "down") game.setDuck(true);
      if (playing && dir === "left") {
        game.queueTurn(1);
        game.setSteer(-1, true);
      }
      if (playing && dir === "right") {
        game.queueTurn(-1);
        game.setSteer(1, true);
      }
      timer = setInterval(() => pulse(false), 150);
    };
    const end = () => {
      clearInterval(timer);
      if (dir === "up") game.pressJump(false);
      if (dir === "down") game.setDuck(false);
      if (dir === "left") game.setSteer(-1, false);
      if (dir === "right") game.setSteer(1, false);
    };
    button.addEventListener("pointerdown", start);
    button.addEventListener("pointerup", end);
    button.addEventListener("pointercancel", end);
  }

  $("btn-pause").addEventListener("click", () => {
    game.unlockAudio();
    const mode = document.body.dataset.mode;
    if (mode === "play") game.pause();
    else if (mode === "pause") game.resume();
  });

  function setPower(on) {
    powered = on;
    $("power-on").classList.toggle("lit", on);
    $("power-off").classList.toggle("lit", !on);
    show($("screen-off"), !on);
    game.setPowered(on);
  }
  $("power-on").addEventListener("click", () => setPower(true));
  $("power-on-2").addEventListener("click", () => setPower(true));
  $("power-off").addEventListener("click", () => setPower(false));

  function openSettings() {
    show($("settings"), true);
  }
  $("btn-settings").addEventListener("click", openSettings);
  $("btn-settings-desk").addEventListener("click", openSettings);
  $("btn-settings-close").addEventListener("click", () => show($("settings"), false));

  $("size-row").addEventListener("click", (event) => {
    const size = event.target.dataset?.size;
    if (!size) return;
    display.size = size;
    saveDisplay(display);
    applyDisplay();
  });
  $("btn-fullscreen").addEventListener("click", () => {
    display.fullscreen = !display.fullscreen;
    saveDisplay(display);
    applyDisplay();
  });

  function paintReplay() {
    const on = loadIntro().replay;
    const button = $("btn-replay-intro");
    button.classList.toggle("lit", on);
    button.textContent = on ? "REPLAY INTRO: ON" : "REPLAY INTRO: OFF";
  }
  paintReplay();
  $("btn-replay-intro").addEventListener("click", () => {
    const prefs = loadIntro();
    saveIntro({ seen: prefs.seen, replay: !prefs.replay });
    paintReplay();
  });

  if (window.ResizeObserver) {
    const observer = new ResizeObserver(() => game.resize());
    observer.observe(stage);
  }

  boot.classList.add("hidden");
  applyDisplay();
} catch (err) {
  boot.classList.remove("hidden");
  boot.textContent = "FAILED TO START";
  console.error(err);
}
