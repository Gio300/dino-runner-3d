import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { CAMERA, LEVEL_NAMES, PHYSICS, PROPS } from "./config.js";
import { createAudio } from "./audio.js";
import { createBuild } from "./build.js";
import { createDino } from "./dino.js";
import { createRunner } from "./runner.js";
import { loadHi, saveHi } from "./storage.js";
import { MAT } from "./voxels.js";
import { createWorld } from "./world.js";

/**
 * Modes: menu, play, pause, over, build.
 * Endless running and a built track share createRunner; the editor is createBuild.
 */
export function createGame(canvas, hooks) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.setClearColor(0x000000, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.FogExp2(0x000000, 0.03);

  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, 0.1, 180);
  if (!canvas.userData) canvas.userData = {};
  canvas.userData.camera = camera;

  scene.add(new THREE.AmbientLight(0xffffff, 0.72));
  const key = new THREE.DirectionalLight(0xffffff, 1.15);
  key.position.set(-6, 12, 8);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.4);
  fill.position.set(4, 6, 10);
  scene.add(fill);

  MAT.edge.toneMapped = false;
  MAT.eye.toneMapped = false;

  const audio = createAudio();
  const dino = createDino();
  scene.add(dino.group);
  const world = createWorld(scene);

  const keys = new Set();
  const pointer = { jump: false, duck: false, boost: false };
  let suppressJump = false;

  const input = {
    consumeJump() {
      const jump = queued;
      queued = false;
      return jump;
    },
    queueJump() {
      if (!suppressJump) queued = true;
    },
    jumpHeld() {
      return pointer.jump || keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW");
    },
    ducking() {
      return pointer.duck || keys.has("ArrowDown") || keys.has("KeyS");
    },
    boosting() {
      return pointer.boost || keys.has("ShiftLeft") || keys.has("ShiftRight");
    },
  };
  let queued = false;

  let hi = loadHi();
  let mode = "menu";
  let course = "endless";
  let shake = 0;
  let menuAnim = 0;
  let bootedBuild = false;
  const anchor = { x: 0, y: 0, onGround: true, speed: PHYSICS.menuSpeed, alive: true };

  const runner = createRunner({
    scene,
    dino,
    input,
    audio,
    onDie(score) {
      const best = score > hi;
      if (best) {
        hi = score;
        saveHi(hi);
      }
      shake = 0.55;
      mode = "over";
      hooks.onMode("over", { course, score, hi, best });
      hooks.onFlash();
    },
    onScore(score) {
      hooks.onScore(score, hi);
    },
  });

  const build = createBuild({
    scene,
    canvas,
    audio,
    onToast: (text) => hooks.onToast(text),
    onChange: (info) => hooks.onBuild(info),
  });

  let composer = null;
  let bloom = null;
  try {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.45, 0.42);
    composer.addPass(bloom);
  } catch (err) {
    console.error(err);
    composer = null;
  }

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const look = new THREE.Vector3();

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    const pr = Math.min(window.devicePixelRatio || 1, w < 900 ? 1.25 : 1.6);
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    }
  }

  function jumpKeysDown() {
    return keys.has("Space") || keys.has("ArrowUp") || keys.has("KeyW");
  }

  function enterPlay(kind) {
    course = kind;
    mode = "play";
    shake = 0;
    hooks.onMode("play", { course, hi });
    hooks.onScore(0, hi);
  }

  function startEndless(fromMenu) {
    build.setActive(false);
    const startX = fromMenu ? anchor.x : 0;
    runner.resetEndless(startX, fromMenu);
    anchor.x = startX;
    anchor.y = 0;
    if (fromMenu && jumpKeysDown()) suppressJump = true;
    enterPlay("endless");
  }

  function startCustom() {
    build.saveIfDirty();
    const cells = build.snapshot();
    build.setActive(false);
    runner.resetCustom(cells);
    anchor.x = 0;
    anchor.y = 0;
    enterPlay("custom");
  }

  function openMenu(resetX) {
    if (mode === "build") build.saveIfDirty();
    runner.clear();
    build.setActive(false);
    if (resetX) anchor.x = 8;
    anchor.y = 0;
    anchor.onGround = true;
    anchor.alive = true;
    anchor.speed = PHYSICS.menuSpeed;
    mode = "menu";
    hooks.onMode("menu", { hi });
  }

  function openBuild() {
    runner.clear();
    if (!bootedBuild) {
      build.loadSavedOrDemo();
      bootedBuild = true;
    }
    build.setActive(true);
    mode = "build";
    dino.setFrame("idle");
    dino.group.position.set(1.2, 0, 0);
    hooks.onMode("build", { hi });
  }

  function retry() {
    if (course === "custom") startCustom();
    else startEndless(false);
  }

  window.addEventListener("keydown", (event) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) {
      keys.add(event.code);
      return;
    }
    keys.add(event.code);
    const jump = event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW";
    if (jump && mode === "menu") {
      startEndless(true);
      return;
    }
    if (jump && mode === "over") {
      retry();
      return;
    }
    if ((event.code === "Escape" || event.code === "KeyP") && mode === "play") {
      mode = "pause";
      hooks.onMode("pause", { course, hi });
      return;
    }
    if ((event.code === "Escape" || event.code === "KeyP" || jump) && mode === "pause") {
      mode = "play";
      hooks.onMode("play", { course, hi });
      return;
    }
    if (event.code === "Escape" && mode === "help") {
      hooks.onCloseHelp?.();
      return;
    }
    if (mode === "play" && jump) input.queueJump();
    if (mode !== "build") return;
    const prop = PROPS.find((p) => p.key === event.key);
    if (prop) build.setTool(prop.id);
    if (event.code === "KeyQ" || event.code === "BracketLeft") build.nudgeHeight(-1);
    if (event.code === "KeyE" || event.code === "BracketRight") build.nudgeHeight(1);
    if (event.code === "ArrowLeft") build.nudgeFocus(-1);
    if (event.code === "ArrowRight") build.nudgeFocus(1);
  });

  window.addEventListener("keyup", (event) => {
    keys.delete(event.code);
    if (!jumpKeysDown()) suppressJump = false;
  });
  window.addEventListener("blur", () => {
    keys.clear();
    pointer.jump = false;
    pointer.duck = false;
    pointer.boost = false;
    suppressJump = false;
  });

  canvas.addEventListener("pointerdown", () => {
    audio.unlock();
    if (mode === "play") {
      pointer.jump = true;
      input.queueJump();
    }
  });
  canvas.addEventListener("pointerup", () => {
    pointer.jump = false;
  });
  canvas.addEventListener("pointerleave", () => {
    pointer.jump = false;
  });

  const clock = new THREE.Clock();
  let acc = 0;
  let shownHi = false;
  let powered = true;

  function frameCamera(dt) {
    const chest = (mode === "build" ? build.focusX : anchor.x) + (mode === "build" ? 0 : 1.55);
    if (mode === "build") {
      const wish = build.cameraWish();
      desiredPos.copy(wish.pos);
      desiredLook.copy(wish.look);
    } else {
      const rig = mode === "menu" ? CAMERA.menu : CAMERA.play;
      desiredPos.set(chest + rig.x, anchor.y + rig.y, rig.z);
      desiredLook.set(chest + rig.lookX, anchor.y + rig.lookY, rig.lookZ);
    }
    const k = 1 - Math.pow(0.0008, dt);
    camera.position.lerp(desiredPos, mode === "build" ? Math.min(1, k * 1.4) : k);
    look.lerp(desiredLook, mode === "build" ? Math.min(1, k * 1.4) : k);
    if (shake > 0) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake * 0.6;
      shake *= Math.pow(0.04, dt);
      if (shake < 0.012) shake = 0;
    }
    camera.lookAt(look);
  }

  function tick() {
    const dt = Math.min(0.05, clock.getDelta());
    if (!powered) {
      if (composer) composer.render();
      else renderer.render(scene, camera);
      requestAnimationFrame(tick);
      return;
    }
    if (!shownHi) {
      shownHi = true;
      hooks.onScore(0, hi);
      hooks.onMode("menu", { hi });
    }

    if (mode === "menu") {
      anchor.x += PHYSICS.menuSpeed * dt;
      anchor.y = 0;
      anchor.onGround = true;
      anchor.speed = PHYSICS.menuSpeed;
      anchor.alive = true;
      menuAnim += dt * 12;
      dino.setFrame(Math.floor(menuAnim) % 2 ? "runB" : "runA");
      dino.group.position.set(anchor.x, 0, 0);
      world.update(anchor, dt);
    } else if (mode === "play") {
      acc += dt;
      if (acc > 0.075) acc = 0.075;
      const step = 1 / 120;
      while (acc >= step) {
        const s = runner.update(step);
        anchor.x = s.x;
        anchor.y = s.y;
        anchor.onGround = s.onGround;
        anchor.speed = s.speed;
        anchor.alive = s.alive;
        acc -= step;
      }
      world.update(anchor, dt);
    } else if (mode === "pause" || mode === "over") {
      anchor.speed = 0;
      world.update(anchor, dt);
    } else if (mode === "build") {
      dino.setFrame("idle");
      dino.group.position.set(1.2, 0, 0);
      world.update({
        x: build.focusX,
        y: 0,
        onGround: false,
        speed: 0,
        alive: false,
      }, dt);
      build.refreshHover(camera);
    }

    frameCamera(dt);
    if (mode === "build") build.refreshHover(camera);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener("resize", resize);
  camera.position.set(4, 4, 10);
  look.set(2, 1, 0);
  tick();

  return {
    startEndless: () => startEndless(mode === "menu"),
    startCustom,
    openMenu: () => openMenu(mode === "build"),
    openBuild,
    retry,
    resume() {
      if (mode === "pause") {
        mode = "play";
        hooks.onMode("play", { course, hi });
      }
    },
    pause() {
      if (mode === "play") {
        mode = "pause";
        hooks.onMode("pause", { course, hi });
      }
    },
    clearBuild() {
      build.clearWorld();
    },
    saveBuild() {
      build.save();
    },
    loadBuild() {
      build.loadSavedOrDemo();
    },
    setTool(id) {
      build.setTool(id);
    },
    nudgeHeight(dir) {
      build.nudgeHeight(dir);
    },
    nudgeFocus(dir) {
      build.nudgeFocus(dir);
    },
    placeHere() {
      build.placeHere();
    },
    eraseHere() {
      build.eraseHere();
    },
    setDuck(down) {
      pointer.duck = down;
    },
    setBoost(down) {
      pointer.boost = down;
    },
    resize,
    setPowered(on) {
      powered = !!on;
      if (on) clock.getDelta();
    },
    pressJump(down) {
      pointer.jump = down;
      if (down && mode === "play") input.queueJump();
      if (down && mode === "menu") startEndless(true);
      if (down && mode === "over") retry();
    },
    toggleMute() {
      const muted = audio.toggle();
      return muted;
    },
    unlockAudio() {
      audio.unlock();
    },
    get hi() {
      return hi;
    },
    levelName: () => LEVEL_NAMES[build.level],
  };
}
