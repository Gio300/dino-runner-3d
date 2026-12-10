import * as THREE from "three";
import {
  CELL,
  LEVEL_H,
  PHYSICS,
  PTERO_ALTITUDE,
  TRACK_LENGTH,
} from "./config.js";
import { dinoBox } from "./dino.js";
import { makeProp, tickProp } from "./props.js";

function overlap(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX
    && a.minY < b.maxY && a.maxY > b.minY
    && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function overlapXZ(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX
    && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

function worldBox(entry) {
  const p = entry.mesh.position;
  const a = entry.aabb;
  return {
    minX: p.x + a[0], maxX: p.x + a[3],
    minY: p.y + a[1], maxY: p.y + a[4],
    minZ: p.z + a[2], maxZ: p.z + a[5],
  };
}

/**
 * Side-runner physics shared by endless mode and a saved track.
 * The dino runs +X. This module only moves obstacles that belong to the course.
 */
export function createRunner({ scene, dino, input, audio, onDie, onScore }) {
  const root = new THREE.Group();
  root.name = "course";
  scene.add(root);

  const state = {
    mode: "endless",
    x: 0,
    y: 0,
    vy: 0,
    speed: PHYSICS.baseSpeed,
    distance: 0,
    score: 0,
    alive: true,
    onGround: true,
    intro: 0,
    coyote: PHYSICS.coyote,
    buffer: 0,
    hopCut: false,
    anim: 0,
    armedRamp: false,
    nextX: 26,
    pteroUnlocked: false,
    entries: [],
    length: TRACK_LENGTH,
    milestone: 0,
  };

  function clear() {
    for (const e of state.entries) root.remove(e.mesh);
    state.entries.length = 0;
  }

  function addMesh(id, x, y, z) {
    const mesh = makeProp(id);
    if (!mesh) return null;
    mesh.position.set(x, y, z);
    root.add(mesh);
    const entry = {
      id,
      mesh,
      kind: mesh.userData.kind,
      aabb: mesh.userData.aabb,
      rise: mesh.userData.rise || 0,
      baseX: x,
    };
    state.entries.push(entry);
    return entry;
  }

  function spawnEndless(x) {
    const roll = Math.random();
    const allowPtero = state.distance > 35;
    if (allowPtero && roll > 0.86) {
      addMesh("ptero", x, PTERO_ALTITUDE[2], 0);
    } else if (allowPtero && roll > 0.7) {
      addMesh("ptero", x, PTERO_ALTITUDE[0], 0);
    } else if (roll > 0.48) {
      addMesh("large", x, 0, 0);
    } else if (roll > 0.28) {
      addMesh("wide", x, 0, 0);
    } else if (roll > 0.16) {
      addMesh("rock", x, 0, 0);
    } else {
      addMesh("cactus", x, 0, 0);
    }
  }

  function gap() {
    const base = THREE.MathUtils.clamp(24 - state.speed * 0.62, 11.5, 24);
    return base + Math.random() * 7;
  }

  function resetEndless(startX = 0, blend = false) {
    clear();
    state.mode = "endless";
    state.x = startX;
    state.y = 0;
    state.vy = 0;
    state.speed = blend ? PHYSICS.baseSpeed : 0;
    state.distance = 0;
    state.score = 0;
    state.alive = true;
    state.onGround = true;
    state.intro = blend ? 0 : PHYSICS.intro;
    state.coyote = PHYSICS.coyote;
    state.buffer = 0;
    state.hopCut = false;
    state.anim = 0;
    state.armedRamp = false;
    state.nextX = startX + 26;
    state.milestone = 0;
    dino.setFrame("runA");
    dino.group.position.set(startX, 0, 0);
  }

  function resetCustom(cells) {
    clear();
    state.mode = "custom";
    state.x = 0;
    state.y = 0;
    state.vy = 0;
    state.speed = 0;
    state.distance = 0;
    state.score = 0;
    state.alive = true;
    state.onGround = true;
    state.intro = PHYSICS.intro * 0.7;
    state.coyote = PHYSICS.coyote;
    state.buffer = 0;
    state.hopCut = false;
    state.anim = 0;
    state.armedRamp = false;
    state.milestone = 0;
    state.length = TRACK_LENGTH;
    for (const c of cells) {
      const y = c.t === "ptero" ? PTERO_ALTITUDE[c.y] ?? PTERO_ALTITUDE[0] : c.y * LEVEL_H;
      addMesh(c.t, (c.x + 0.5) * CELL, y, c.z * CELL);
    }
    dino.setFrame("runA");
    dino.group.position.set(0, 0, 0);
  }

  function pose(dt, ducking) {
    state.anim += dt * (10 + state.speed * 0.45);
    const step = Math.floor(state.anim) % 2;
    if (!state.alive) return "crash";
    if (ducking) return step ? "duckB" : "duckA";
    if (!state.onGround) return "jump";
    return step ? "runB" : "runA";
  }

  function die() {
    if (!state.alive) return;
    state.alive = false;
    state.vy = 0;
    dino.setFrame("crash");
    audio.die();
    onDie(state.score);
  }

  function update(dt) {
    if (!state.alive) {
      dino.group.position.set(state.x, state.y, 0);
      return state;
    }

    const boosting = typeof input.boosting === "function" && input.boosting();
    if (state.intro > 0) {
      state.intro -= dt;
      const t = 1 - Math.max(state.intro, 0) / PHYSICS.intro;
      state.speed = PHYSICS.baseSpeed * Math.max(0.15, t);
      if (boosting) state.speed = Math.max(state.speed, PHYSICS.baseSpeed * 1.15);
    } else if (boosting) {
      state.speed = Math.min(PHYSICS.boostSpeed, state.speed + PHYSICS.accel * 5 * dt);
    } else if (state.speed > PHYSICS.maxSpeed) {
      state.speed = Math.max(PHYSICS.maxSpeed, state.speed - dt * 8);
    } else {
      state.speed = Math.min(PHYSICS.maxSpeed, state.speed + PHYSICS.accel * dt);
    }

    if (input.consumeJump()) state.buffer = PHYSICS.jumpBuffer;
    else state.buffer = Math.max(0, state.buffer - dt);

    const ducking = input.ducking();
    const frame = pose(dt, ducking);
    dino.setFrame(frame);

    const prevY = state.y;
    const gravity = !state.onGround && ducking ? PHYSICS.gravity * PHYSICS.fastFall : PHYSICS.gravity;
    state.vy -= gravity * dt;
    state.y += state.vy * dt;
    state.onGround = false;

    if (state.y <= 0) {
      state.y = 0;
      state.vy = 0;
      state.onGround = true;
    }

    if (state.mode === "endless") {
      while (state.nextX < state.x + 58) {
        spawnEndless(state.nextX);
        state.nextX += gap();
      }
    } else {
      const spanStart = state.x - 16;
      for (const e of state.entries) {
        const kk = Math.ceil((spanStart - e.baseX) / state.length);
        e.mesh.position.x = e.baseX + kk * state.length;
      }
    }

    let touchingRamp = false;
    const sample = () => dinoBox(dino, state.x, state.y);

    for (const e of state.entries) {
      if (e.kind !== "platform" && e.kind !== "ramp") continue;
      const b = worldBox(e);
      if (e.mesh.position.x < state.x - 8 || e.mesh.position.x > state.x + 10) continue;
      const d = sample();
      if (e.kind === "platform") {
        if (b.maxY < 0.4) continue;
        if (overlapXZ(d, b) && state.vy <= 0 && prevY + 0.02 >= b.maxY - 0.05 && state.y <= b.maxY) {
          state.y = b.maxY;
          state.vy = 0;
          state.onGround = true;
        }
      } else if (overlapXZ(d, b)) {
        const foot = (d.minX + d.maxX) * 0.5;
        const span = Math.max(0.001, b.maxX - b.minX);
        const t = THREE.MathUtils.clamp((foot - b.minX) / span, 0, 1);
        const slope = (e.mesh.position.y + e.aabb[1]) + t * e.rise;
        if (state.y <= slope + 0.2 && state.y >= slope - 1.4) {
          state.y = slope;
          if (state.vy < 0) state.vy = 0;
          state.onGround = true;
          touchingRamp = true;
          if (t > 0.84) state.armedRamp = true;
        }
      }
    }
    if (state.armedRamp && !touchingRamp) {
      state.vy = Math.max(state.vy, 6.8 + state.speed * 0.22);
      state.armedRamp = false;
      state.onGround = false;
    }

    const held = input.jumpHeld();
    if (state.buffer > 0 && (state.onGround || state.coyote > 0)) {
      state.vy = PHYSICS.jumpV;
      state.y += 0.01;
      state.onGround = false;
      state.coyote = 0;
      state.buffer = 0;
      state.hopCut = false;
      state.armedRamp = false;
      audio.jump();
    } else if (!held && state.vy > 0 && !state.hopCut) {
      state.vy *= PHYSICS.shortHop;
      state.hopCut = true;
    }

    if (state.onGround) state.coyote = PHYSICS.coyote;
    else state.coyote -= dt;

    state.x += state.speed * dt;
    state.distance += state.speed * dt;
    const score = Math.floor(state.distance * PHYSICS.scoreRate);
    if (score !== state.score) {
      if (Math.floor(score / 100) > state.milestone) {
        state.milestone = Math.floor(score / 100);
        if (state.milestone > 0) audio.score();
      }
      state.score = score;
      onScore(score);
    }

    dino.setFrame(pose(0, ducking));
    const box = dinoBox(dino, state.x, state.y);
    for (const e of state.entries) {
      tickProp(e.mesh, dt);
      if (e.kind !== "hazard" && e.kind !== "ptero") continue;
      if (e.mesh.position.x < state.x - 6 || e.mesh.position.x > state.x + 8) continue;
      if (overlap(box, worldBox(e))) {
        die();
        break;
      }
    }
    if (state.mode === "endless") {
      for (let i = state.entries.length - 1; i >= 0; i--) {
        const e = state.entries[i];
        if (e.mesh.position.x < state.x - 18) {
          root.remove(e.mesh);
          state.entries.splice(i, 1);
        }
      }
    }

    dino.group.position.set(state.x, state.y, 0);
    return state;
  }

  return { root, state, resetEndless, resetCustom, update, clear };
}
