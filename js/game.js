import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { createRunMusic, RUN_PATTERN } from "./audio/music.js?v=4995211";
import { CAMERA, HEALTH, LEVEL_NAMES, PHYSICS, PROPS, STAMINA } from "./config.js?v=4995211";
import { createAudio } from "./audio.js?v=4995211";
import { forward } from "./heading.js?v=4995211";
import { createBuild } from "./build.js?v=4995211";
import { createDino } from "./dino.js?v=4995211";
import { createRunner } from "./runner.js?v=4995211";
import { cactusHitReport } from "./props.js?v=4995211";
import { modelStatus } from "./assets.js?v=4995211";
import { loadHi, loadIntro, saveHi, saveIntro } from "./storage.js?v=4995211";
import { createCutscene } from "./cutscene/stage.js?v=4995211";
import { MAT } from "./voxels.js?v=4995211";
import { createTrailLog } from "./trail.js?v=4995211";
import { createTrailView } from "./trailView.js?v=4995211";
import { createWorld } from "./world.js?v=4995211";

function angDiff(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a, b, t) {
  return a + angDiff(a, b) * t;
}

function dampAngle(current, target, lambda, dt) {
  return lerpAngle(current, target, 1 - Math.exp(-lambda * dt));
}

function rotYaw(x, z, yaw) {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return [x * c - z * s, x * s + z * c];
}

function rotateAroundAxis(vx, vy, vz, ax, ay, az, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const t = 1 - c;
  return [
    (t * ax * ax + c) * vx + (t * ax * ay - s * az) * vy + (t * ax * az + s * ay) * vz,
    (t * ax * ay + s * az) * vx + (t * ay * ay + c) * vy + (t * ay * az - s * ax) * vz,
    (t * ax * az - s * ay) * vx + (t * ay * az + s * ax) * vy + (t * az * az + c) * vz,
  ];
}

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
  const music = createRunMusic(RUN_PATTERN, {
    context: () => audio.context(),
    isMuted: () => audio.muted,
    isUnlocked: () => audio.unlocked,
  });
  const trail = createTrailLog();
  const trailView = createTrailView();
  scene.add(trailView.mesh);
  let hiddenTab = false;
  let tutorialOn = false;
  let introBusy = false;
  const cutscene = createCutscene({
    renderer,
    isMuted: () => audio.muted,
    onCaption: (text, phase) => hooks.onCaption?.(text, phase),
    onPrompt: (text) => hooks.onPrompt?.(text),
    onDone: () => finishIntro(),
  });
  const dino = createDino();
  scene.add(dino.group);
  const world = createWorld(scene);

  const keys = new Set();
  const pointer = { jump: false, duck: false, boost: false, left: false, right: false };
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
    steer() {
      let v = 0;
      if (pointer.left || keys.has("ArrowLeft") || keys.has("KeyA")) v += 1;
      if (pointer.right || keys.has("ArrowRight") || keys.has("KeyD")) v -= 1;
      return Math.max(-1, Math.min(1, v));
    },
    queueTurn(dir) {
      if (!dir) return;
      turnQueue.push(dir > 0 ? 1 : -1);
      if (turnQueue.length > 2) turnQueue.shift();
      turnPulse = 0.45;
    },
    consumeTurn() {
      return turnQueue.shift() || 0;
    },
    turnPulse() {
      return turnPulse;
    },
  };
  let queued = false;
  const turnQueue = [];
  let turnPulse = 0;

  let hi = loadHi();
  let mode = "menu";
  let course = "endless";
  let shake = 0;
  let menuAnim = 0;
  let bootedBuild = false;
  const anchor = {
    x: 0, y: 0, z: 0, yaw: 0,
    onGround: true, speed: PHYSICS.menuSpeed, alive: true,
  };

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
    getPose: () => ({
      x: dino.group.position.x,
      z: dino.group.position.z,
      yaw: dino.group.rotation.y,
    }),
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
  let followYaw = 0;
  const orbit = {
    yaw: 0,
    pitch: 0,
    dragging: false,
    idle: 0,
    armed: false,
    markYaw: 0,
  };
  const drag = { id: null, x: 0, y: 0, moved: false, jumped: false };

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
    cutscene.resize(w, h);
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

  function resetOrbit(yaw) {
    followYaw = yaw || 0;
    orbit.yaw = 0;
    orbit.pitch = 0;
    orbit.dragging = false;
    orbit.idle = 0;
    orbit.armed = false;
    orbit.markYaw = followYaw;
  }

  function wantsIntro() {
    const prefs = loadIntro();
    return prefs.replay || !prefs.seen;
  }

  function beginIntro() {
    introBusy = false;
    tutorialOn = false;
    mode = "intro";
    hooks.onMode("intro", { hi, course: "endless" });
    cutscene.start();
  }

  function finishIntro() {
    if (introBusy) return;
    introBusy = true;
    const prefs = loadIntro();
    saveIntro({ seen: true, replay: prefs.replay });
    cutscene.stop();
    startEndless(false);
    cutscene.beginTutorial();
    tutorialOn = true;
  }

  function startEndless(fromMenu) {
    if (fromMenu && wantsIntro()) {
      beginIntro();
      return;
    }
    build.setActive(false);
    const startX = fromMenu ? anchor.x : 0;
    runner.resetEndless(startX, fromMenu);
    trail.clear();
    anchor.x = startX;
    anchor.y = 0;
    anchor.z = 0;
    anchor.yaw = 0;
    resetOrbit(0);
    if (fromMenu && jumpKeysDown()) suppressJump = true;
    enterPlay("endless");
  }

  function startCustom() {
    build.saveIfDirty();
    const cells = build.snapshot();
    build.setActive(false);
    const pose = {
      x: 0,
      z: 0,
      yaw: dino.group.rotation.y || 0,
    };
    runner.resetCustom(cells, pose);
    anchor.x = pose.x;
    anchor.y = 0;
    anchor.z = pose.z;
    anchor.yaw = pose.yaw;
    resetOrbit(pose.yaw);
    enterPlay("custom");
  }

  function openMenu(resetX) {
    if (mode === "build") build.saveIfDirty();
    runner.clear();
    build.setActive(false);
    if (resetX) anchor.x = 8;
    anchor.y = 0;
    anchor.z = 0;
    anchor.yaw = 0;
    anchor.onGround = true;
    anchor.alive = true;
    anchor.speed = PHYSICS.menuSpeed;
    resetOrbit(0);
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
    dino.group.rotation.y = 0;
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
      const c = audio.unlock();
      if (c) music.arm(c);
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
    if (mode === "play" && !event.repeat) {
      if (event.code === "ArrowLeft" || event.code === "KeyA") input.queueTurn(1);
      if (event.code === "ArrowRight" || event.code === "KeyD") input.queueTurn(-1);
    }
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

  let dragTimer = 0;

  function endDrag(event) {
    if (drag.id == null || (event && event.pointerId !== drag.id)) return;
    const tapped = !drag.moved && mode === "play";
    const alreadyJumped = drag.jumped;
    clearTimeout(dragTimer);
    drag.id = null;
    orbit.dragging = false;
    pointer.jump = false;
    drag.jumped = false;
    if (tapped && !alreadyJumped) {
      pointer.jump = true;
      input.queueJump();
      dragTimer = setTimeout(() => {
        pointer.jump = false;
      }, 80);
    }
  }

  function finishGesture(event) {
    if (drag.id != null && event && event.pointerId === drag.id && mode === "play") {
      const dx = event.clientX - drag.x0;
      const dy = event.clientY - drag.y0;
      const age = performance.now() - drag.t0;
      const swipe = Math.abs(dx) >= 46
        && Math.abs(dx) > Math.abs(dy) * 1.2
        && age < 420;
      if (swipe) {
        orbit.dragging = false;
        drag.moved = true;
        input.queueTurn(dx < 0 ? 1 : -1);
      }
    }
    endDrag(event);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (event.button != null && event.button !== 0) return;
    audio.unlock();
    if (mode === "build") return;
    drag.id = event.pointerId;
    drag.x = event.clientX;
    drag.y = event.clientY;
    drag.x0 = event.clientX;
    drag.y0 = event.clientY;
    drag.t0 = performance.now();
    drag.moved = false;
    drag.jumped = false;
    clearTimeout(dragTimer);
    if (mode === "play") {
      dragTimer = setTimeout(() => {
        if (drag.moved || drag.id == null || mode !== "play") return;
        pointer.jump = true;
        input.queueJump();
        drag.jumped = true;
      }, 45);
    }
  });
  canvas.addEventListener("pointermove", (event) => {
    if (drag.id == null || event.pointerId !== drag.id || mode === "build") return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(event.clientX - drag.x0, event.clientY - drag.y0) < 8) return;
    if (!drag.moved) {
      drag.moved = true;
      clearTimeout(dragTimer);
      if (drag.jumped) {
        runner.cancelHop();
        pointer.jump = false;
        drag.jumped = false;
      }
      try { canvas.setPointerCapture(event.pointerId); } catch { /* already gone */ }
    }
    event.preventDefault();
    const totalX = event.clientX - drag.x0;
    const totalY = event.clientY - drag.y0;
    const age = performance.now() - drag.t0;
    const swipeLike = Math.abs(totalX) > Math.abs(totalY) * 1.15 && age < 280;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (swipeLike) return;
    orbit.dragging = true;
    orbit.idle = 0;
    orbit.armed = false;
    orbit.markYaw = anchor.yaw;
    const manual = CAMERA.manual;
    orbit.yaw -= dx * manual.yawSpeed;
    orbit.pitch = THREE.MathUtils.clamp(
      orbit.pitch - dy * manual.pitchSpeed,
      manual.pitchMin,
      manual.pitchMax,
    );
    orbit.yaw = Math.atan2(Math.sin(orbit.yaw), Math.cos(orbit.yaw));
  });
  canvas.addEventListener("pointerup", finishGesture);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("lostpointercapture", endDrag);
  canvas.addEventListener("pointerleave", (event) => {
    if (!orbit.dragging) pointer.jump = false;
    if (drag.id != null && event.pointerId === drag.id && !orbit.dragging) finishGesture(event);
  });

  const clock = new THREE.Clock();
  let acc = 0;
  let shownHi = false;
  let powered = true;

  function updateOrbit(dt) {
    if (mode === "build") return;
    if (orbit.dragging) {
      orbit.idle = 0;
      orbit.armed = false;
      orbit.markYaw = anchor.yaw;
      return;
    }
    const turned = Math.abs(angDiff(anchor.yaw, orbit.markYaw)) > CAMERA.manual.arm;
    const offset = Math.abs(orbit.yaw) > 0.01 || Math.abs(orbit.pitch) > 0.01;
    if (turned && offset) {
      if (!orbit.armed) {
        orbit.armed = true;
        orbit.idle = 0;
      }
      orbit.idle += dt;
      if (orbit.idle >= CAMERA.manual.idle) {
        const e = 1 - Math.exp(-CAMERA.manual.ease * dt);
        orbit.yaw += (0 - orbit.yaw) * e;
        orbit.pitch += (0 - orbit.pitch) * e;
      }
    } else {
      orbit.armed = false;
      orbit.idle = 0;
      if (!offset) orbit.markYaw = anchor.yaw;
    }
  }

  function pitchCamera(cx, cy, cz, lx, ly, lz, pitch) {
    const vx = cx - lx;
    const vy = cy - ly;
    const vz = cz - lz;
    const hlen = Math.hypot(vx, vz) || 1;
    const [rx, ry, rz] = rotateAroundAxis(vx, vy, vz, -vz / hlen, 0, vx / hlen, pitch);
    return [lx + rx, Math.max(0.7, ly + ry), lz + rz];
  }

  function frameCamera(dt) {
    updateOrbit(dt);
    const chasing = mode === "play" || mode === "pause" || mode === "over";
    if (chasing) followYaw = runner.state.yaw;
    else if (mode !== "build") followYaw = dampAngle(followYaw, anchor.yaw, CAMERA.follow, dt);
    const yaw = followYaw + orbit.yaw;
    if (mode === "build") {
      const wish = build.cameraWish();
      desiredPos.copy(wish.pos);
      desiredLook.copy(wish.look);
    } else if (chasing) {
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      const rig = CAMERA.chase;
      let camX = anchor.x - fx * rig.back + fz * rig.side;
      let camY = anchor.y + rig.height;
      let camZ = anchor.z - fz * rig.back - fx * rig.side;
      const lookX = anchor.x + fx * rig.lookAhead;
      const lookY = anchor.y + rig.lookHeight;
      const lookZ = anchor.z + fz * rig.lookAhead;
      if (orbit.pitch !== 0) {
        const pitched = pitchCamera(camX, camY, camZ, lookX, lookY, lookZ, orbit.pitch);
        camX = pitched[0];
        camY = pitched[1];
        camZ = pitched[2];
      }
      desiredPos.set(camX, camY, camZ);
      desiredLook.set(lookX, lookY, lookZ);
    } else {
      const [chestX, chestZ] = rotYaw(1.55, 0, yaw);
      const rig = CAMERA.menu;
      const baseX = anchor.x + chestX;
      const baseZ = anchor.z + chestZ;
      const [px, pz] = rotYaw(rig.x, rig.z, yaw);
      const [lx, lz] = rotYaw(rig.lookX, rig.lookZ, yaw);
      desiredPos.set(baseX + px, anchor.y + rig.y, baseZ + pz);
      desiredLook.set(baseX + lx, anchor.y + rig.lookY, baseZ + lz);
    }
    const k = mode === "build"
      ? Math.min(1, (1 - Math.pow(0.0008, dt)) * 1.4)
      : chasing ? 1 : 1 - Math.exp(-12 * dt);
    camera.position.lerp(desiredPos, k);
    look.lerp(desiredLook, k);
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

    if (mode === "intro") {
      cutscene.update(dt);
      cutscene.render();
      requestAnimationFrame(tick);
      return;
    }

    if (mode === "menu") {
      anchor.x += PHYSICS.menuSpeed * dt;
      anchor.y = 0;
      anchor.onGround = true;
      anchor.speed = PHYSICS.menuSpeed;
      anchor.alive = true;
      menuAnim += dt * 12;
      dino.setFrame(Math.floor(menuAnim) % 2 ? "runB" : "runA");
      dino.group.position.set(anchor.x, 0, anchor.z);
      dino.group.rotation.y = anchor.yaw;
      world.update({ ...anchor, distance: 0, showThreat: false }, dt);
    } else if (mode === "play") {
      acc += dt;
      if (acc > 0.075) acc = 0.075;
      const step = 1 / 120;
      while (acc >= step) {
        const s = runner.update(step);
        anchor.x = s.x;
        anchor.y = s.y;
        anchor.z = s.z;
        anchor.yaw = s.heading;
        anchor.onGround = s.onGround;
        anchor.speed = s.speed;
        anchor.alive = s.alive;
        acc -= step;
      }
      world.update({
        ...anchor,
        distance: runner.state.distance,
        showThreat: true,
      }, dt);
      if (anchor.alive) {
        const [fx, fz] = forward(runner.state.facing);
        const hot = input.boosting() || runner.state.power > 0;
        trail.sample(anchor.x - fx * 0.85, anchor.y + 0.62, anchor.z - fz * 0.85, hot);
      }
      trail.fade(dt);
      hooks.onVitals?.({
        health: runner.state.health / HEALTH.max,
        stamina: runner.state.stamina / STAMINA.max,
        power: runner.state.power > 0,
      });
    } else if (mode === "pause" || mode === "over") {
      anchor.speed = 0;
      world.update({
        ...anchor,
        distance: runner.state.distance,
        showThreat: true,
      }, dt);
    } else if (mode === "build") {
      dino.setFrame("idle");
      dino.group.position.set(1.2, 0, 0);
      dino.group.rotation.y = 0;
      world.update({
        x: build.focusX,
        y: 0,
        onGround: false,
        speed: 0,
        alive: false,
        showThreat: false,
      }, dt);
      build.refreshHover(camera);
    }

    if (turnPulse > 0) turnPulse = Math.max(0, turnPulse - dt);
    audio.setThreat(mode === "play" || mode === "pause");
    music.setBoost(mode === "play" && (input.boosting() || runner.state.power > 0));
    music.setPlaying(mode === "play" && !hiddenTab);
    music.update();
    trailView.sync(trail.points);

    if (tutorialOn && mode === "play") {
      cutscene.updateTutorial(dt, {
        steer: () => input.steer() !== 0 || input.turnPulse() > 0,
        jump: () => anchor.y > 0.5,
        duck: () => input.ducking(),
        boost: () => input.boosting(),
        camera: () => orbit.dragging || Math.abs(orbit.yaw) > 0.08 || Math.abs(orbit.pitch) > 0.05,
      });
    }

    frameCamera(dt);
    if (mode === "build") build.refreshHover(camera);
    if (composer) composer.render();
    else renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }

  document.addEventListener("visibilitychange", () => {
    hiddenTab = document.hidden;
  });

  resize();
  window.addEventListener("resize", resize);
  camera.position.set(4, 4, 10);
  look.set(2, 1, 0);

  canvas.userData.modelStatus = modelStatus;
  canvas.userData.cutscene = {
    seek: (t) => cutscene.seek(t),
    skip: () => cutscene.skip(),
    snapshot: () => cutscene.snapshot(),
  };
  canvas.userData.hitReport = cactusHitReport();
  canvas.userData.getState = () => {
    const s = runner.state;
    return {
      mode,
      x: anchor.x,
      y: anchor.y,
      z: anchor.z,
      yaw: s.yaw,
      heading: s.heading,
      facing: s.facing,
      turning: s.turnAge < s.turnDur,
      yawRate: s.yawRate,
      followYaw,
      orbitYaw: orbit.yaw,
      orbitPitch: orbit.pitch,
      orbitArmed: orbit.armed,
      orbitIdle: orbit.idle,
      dragging: orbit.dragging,
      speed: anchor.speed,
      vx: s.vx,
      vz: s.vz,
      meshYaw: dino.group.rotation.y,
      flip: s.flip,
      health: s.health,
      stamina: s.stamina,
      power: s.power,
      doubleUsed: s.doubleUsed,
      invuln: s.invuln,
      music: music.audible(),
      audioState: audio.state(),
      trail: trail.points.map((p) => [p.x, p.z]),
      score: s.score,
      alive: s.alive && mode !== "over",
      onGround: anchor.onGround,
      frame: dino.frame,
      camX: camera.position.x,
      camY: camera.position.y,
      camZ: camera.position.z,
      lookX: look.x,
      lookY: look.y,
      lookZ: look.z,
      obstacles: s.entries.map((e) => ({
        id: e.id,
        kind: e.kind,
        x: e.mesh.position.x,
        y: e.mesh.position.y,
        z: e.mesh.position.z,
        yaw: e.mesh.rotation.y,
        boxes: e.aabbs?.length || 1,
      })),
    };
  };
  canvas.userData.debug = {
    clearObstacles() { runner.clear(); },
    spawn(id, ahead, lateral) { runner.spawnRelative(id, ahead, lateral ?? 0); },
    lockSpeed(v) { runner.lockSpeed(v); },
    setHealth(v) { runner.setHealth(v); },
    setStamina(v) { runner.setStamina(v); },
    lockHeading(on) { runner.lockHeading(on); },
    setSpawning(on) { runner.setSpawning(on); },
    setJump(down) {
      pointer.jump = !!down;
      if (down) input.queueJump();
    },
    setDuck(down) { pointer.duck = !!down; },
    setSteer(dir, down) {
      if (dir < 0) pointer.left = !!down;
      else pointer.right = !!down;
    },
  };

  tick();

  return {
    startEndless: () => startEndless(mode === "menu"),
    skipIntro() {
      if (mode === "intro") cutscene.skip();
    },
    replayIntro() {
      const prefs = loadIntro();
      const replay = !prefs.replay;
      saveIntro({ seen: prefs.seen, replay });
      return replay;
    },
    startCustom,
    openMenu: () => openMenu(mode === "build"),
    openBuild,
    retry,
    queueTurn(dir) {
      if (mode === "play") input.queueTurn(dir);
    },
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
    setSteer(dir, down) {
      if (dir < 0) pointer.left = !!down;
      else pointer.right = !!down;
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
      const c = audio.unlock();
      if (c) music.arm(c);
    },
    get hi() {
      return hi;
    },
    levelName: () => LEVEL_NAMES[build.level],
  };
}
