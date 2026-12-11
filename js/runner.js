import * as THREE from "three";
import {
  CELL,
  LEVEL_H,
  PHYSICS,
  PTERO_ALTITUDE,
  TRACK_LENGTH,
  TURN,
} from "./config.js?v=39e4784";
import { dinoObb } from "./dino.js?v=39e4784";
import { facingFromLogical, forward, logicalYaw, meshYawFromLogical, wrapFacing } from "./heading.js?v=39e4784";
import { makeProp, tickProp } from "./props.js?v=39e4784";
import { airJump, freshVitals, groundedJump, takeHit, tickVitals } from "./vitals.js?v=39e4784";

function overlapY(a, b) {
  return a.minY < b.maxY && a.maxY > b.minY;
}

function overlapXZ(a, b) {
  return a.minX < b.maxX && a.maxX > b.minX
    && a.minZ < b.maxZ && a.maxZ > b.minZ;
}

/** Separating-axis test for two yaw-rotated boxes, plus a vertical interval. */
function obbHit(a, b) {
  if (!overlapY(a, b)) return false;
  const dx = b.cx - a.cx;
  const dz = b.cz - a.cz;
  const axes = [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2];
  for (const ang of axes) {
    const ax = Math.cos(ang);
    const az = Math.sin(ang);
    const dist = Math.abs(dx * ax + dz * az);
    const rA = radiusOn(a, ax, az);
    const rB = radiusOn(b, ax, az);
    if (dist > rA + rB) return false;
  }
  return true;
}

function radiusOn(box, ax, az) {
  const lx = Math.cos(box.yaw);
  const lz = Math.sin(box.yaw);
  return box.hx * Math.abs(lx * ax + lz * az)
    + box.hz * Math.abs(-lz * ax + lx * az);
}

function obbAabb(o) {
  const c = Math.cos(o.yaw);
  const s = Math.sin(o.yaw);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const hx of [o.hx, -o.hx]) {
    for (const hz of [o.hz, -o.hz]) {
      const wx = o.cx + hx * c - hz * s;
      const wz = o.cz + hx * s + hz * c;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
  }
  return { minX, maxX, minZ, maxZ, minY: o.minY, maxY: o.maxY };
}

function worldAabb(entry) {
  const p = entry.mesh.position;
  const yaw = entry.mesh.rotation.y || 0;
  const a = entry.aabb;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const lx of [a[0], a[3]]) {
    for (const lz of [a[2], a[5]]) {
      const wx = p.x + lx * c - lz * s;
      const wz = p.z + lx * s + lz * c;
      if (wx < minX) minX = wx;
      if (wx > maxX) maxX = wx;
      if (wz < minZ) minZ = wz;
      if (wz > maxZ) maxZ = wz;
    }
  }
  return {
    minX, maxX,
    minY: p.y + a[1], maxY: p.y + a[4],
    minZ, maxZ,
  };
}

function entryObbs(entry) {
  const p = entry.mesh.position;
  const yaw = entry.mesh.rotation.y || 0;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const boxes = entry.aabbs?.length ? entry.aabbs : [entry.aabb];
  return boxes.map((a) => {
    const lcx = (a[0] + a[3]) / 2;
    const lcz = (a[2] + a[5]) / 2;
    return {
      cx: p.x + lcx * c - lcz * s,
      cz: p.z + lcx * s + lcz * c,
      yaw,
      hx: (a[3] - a[0]) / 2,
      hz: (a[5] - a[2]) / 2,
      minY: p.y + a[1],
      maxY: p.y + a[4],
    };
  });
}

function smoothstep(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * (3 - 2 * x);
}

/**
 * Endless running and saved tracks. The dino runs on a cardinal heading
 * (yaw 0 is +X) and turns in crisp 90 degree steps. Obstacles live in world
 * space; collision does not use lane indices.
 */
export function createRunner({ scene, dino, input, audio, onDie, onScore }) {
  const root = new THREE.Group();
  root.name = "course";
  scene.add(root);

  const state = {
    mode: "endless",
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    heading: 0,
    facing: 0,
    yawRate: 0,
    turnFrom: 0,
    turnTo: 0,
    turnAge: TURN.dur,
    turnDur: TURN.dur,
    turnPending: 0,
    steerHeld: 0,
    vx: 0,
    vz: 0,
    ...freshVitals(),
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
    entries: [],
    length: TRACK_LENGTH,
    milestone: 0,
    spawning: true,
    speedLock: null,
    headingLock: false,
    trackYaw: 0,
    originX: 0,
    originZ: 0,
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
      aabbs: mesh.userData.aabbs || [mesh.userData.aabb],
      rise: mesh.userData.rise || 0,
      baseX: x,
      baseZ: z,
      along: x,
    };
    state.entries.push(entry);
    return entry;
  }

  function basis(facing = state.facing) {
    const [fx, fz] = forward(facing);
    return { fx, fz, lx: -fz, lz: fx };
  }

  function snapFacing(yaw) {
    state.facing = facingFromLogical(yaw);
    state.heading = logicalYaw(state.facing);
    state.yaw = state.heading;
    state.turnFrom = state.heading;
    state.turnTo = state.heading;
    state.turnAge = TURN.dur;
    state.turnDur = TURN.dur;
    state.yawRate = 0;
  }

  function beginTurn(dir) {
    const d = dir > 0 ? 1 : -1;
    state.turnFrom = state.yaw;
    state.facing = wrapFacing(state.facing + d);
    state.turnTo = state.turnFrom + d * (Math.PI / 2);
    state.heading = logicalYaw(state.facing);
    state.turnAge = 0;
    state.turnDur = TURN.dur;
    state.turnPending = 0;
    state.yawRate = d * (Math.PI / 2) / TURN.dur;
  }

  function requestTurn(dir) {
    if (!dir) return;
    const d = dir > 0 ? 1 : -1;
    if (state.turnAge < state.turnDur) state.turnPending = d;
    else beginTurn(d);
  }

  function updateTurn(dt) {
    if (state.headingLock) {
      state.turnPending = 0;
      if (state.turnAge < state.turnDur) snapFacing(state.heading);
      return;
    }
    const held = typeof input.steer === "function" ? input.steer() : 0;
    const heldDir = held > 0.2 ? 1 : held < -0.2 ? -1 : 0;
    const queued = typeof input.consumeTurn === "function" ? input.consumeTurn() : 0;
    if (queued) requestTurn(queued);
    state.steerHeld = heldDir;

    if (state.turnAge < state.turnDur) {
      state.turnAge += dt;
      const u = smoothstep(Math.min(1, state.turnAge / state.turnDur));
      state.yaw = state.turnFrom + (state.turnTo - state.turnFrom) * u;
      if (state.turnAge >= state.turnDur) {
        const next = state.turnPending || heldDir;
        state.turnPending = 0;
        snapFacing(state.heading);
        if (next) beginTurn(next);
      }
    } else {
      state.yaw = state.heading;
      state.yawRate = 0;
    }
  }

  function relTo(x, z) {
    const { fx, fz, lx, lz } = basis();
    const dx = x - state.x;
    const dz = z - state.z;
    return { fwd: dx * fx + dz * fz, lat: dx * lx + dz * lz, dx, dz };
  }

  function pickId() {
    const roll = Math.random();
    const allowPtero = state.distance > 35;
    if (allowPtero && roll > 0.86) return { id: "ptero", y: PTERO_ALTITUDE[2] };
    if (allowPtero && roll > 0.7) return { id: "ptero", y: PTERO_ALTITUDE[0] };
    if (roll > 0.48) return { id: "large", y: 0 };
    if (roll > 0.28) return { id: "wide", y: 0 };
    if (roll > 0.16) return { id: "rock", y: 0 };
    return { id: "cactus", y: 0 };
  }

  function pickLateral() {
    if (Math.random() < 0.4) return (Math.random() - 0.5) * 1.3;
    const side = Math.random() < 0.5 ? -1 : 1;
    return side * (2.3 + Math.random() * 3.3);
  }

  function spawnAt(id, ahead, lateral, y) {
    const { fx, fz, lx, lz } = basis();
    const entry = addMesh(
      id,
      state.x + fx * ahead + lx * lateral,
      y,
      state.z + fz * ahead + lz * lateral,
    );
    if (entry) entry.mesh.rotation.y = state.heading;
    return entry;
  }

  function gap() {
    const base = THREE.MathUtils.clamp(24 - state.speed * 0.62, 11.5, 24);
    return base + Math.random() * 7;
  }

  function fillSpawns() {
    const ahead = [];
    for (const e of state.entries) {
      const r = relTo(e.mesh.position.x, e.mesh.position.z);
      if (r.fwd > -4 && r.fwd < 74 && Math.abs(r.lat) < 9) ahead.push(r.fwd);
    }
    ahead.sort((a, b) => a - b);
    let cursor = 20;
    let made = 0;
    let i = 0;
    while (cursor < 56 && made < 3) {
      if (i < ahead.length && ahead[i] < cursor + 9) {
        cursor = Math.max(cursor, ahead[i] + 6);
        i += 1;
        continue;
      }
      const choice = pickId();
      spawnAt(choice.id, cursor + Math.random() * 3, pickLateral(), choice.y);
      cursor += gap();
      made += 1;
    }
  }

  function resetMotion(x, z, yaw) {
    state.x = x;
    state.y = 0;
    state.z = z;
    snapFacing(yaw);
    state.turnPending = 0;
    state.steerHeld = 0;
    state.vy = 0;
    state.distance = 0;
    state.score = 0;
    state.alive = true;
    state.onGround = true;
    state.coyote = PHYSICS.coyote;
    state.buffer = 0;
    state.hopCut = false;
    state.anim = 0;
    state.armedRamp = false;
    state.milestone = 0;
    state.speedLock = null;
    state.headingLock = false;
    state.spawning = true;
    state.vx = 0;
    state.vz = 0;
    resetVitals();
  }

  function resetEndless(startX = 0, blend = false) {
    clear();
    state.mode = "endless";
    resetMotion(startX, 0, 0);
    state.speed = blend ? PHYSICS.baseSpeed : 0;
    state.intro = blend ? 0 : PHYSICS.intro;
    dino.setFrame("runA");
    dino.group.position.set(startX, 0, 0);
    dino.group.rotation.y = 0;
  }

  function resetCustom(cells, pose) {
    clear();
    const origin = pose || { x: 0, z: 0, yaw: 0 };
    state.mode = "custom";
    resetMotion(origin.x || 0, origin.z || 0, origin.yaw || 0);
    state.speed = 0;
    state.intro = PHYSICS.intro * 0.7;
    state.spawning = false;
    state.length = TRACK_LENGTH;
    state.trackYaw = origin.yaw || 0;
    state.originX = origin.x || 0;
    state.originZ = origin.z || 0;
    const cos = Math.cos(state.trackYaw);
    const sin = Math.sin(state.trackYaw);
    for (const c of cells) {
      const y = c.t === "ptero" ? PTERO_ALTITUDE[c.y] ?? PTERO_ALTITUDE[0] : c.y * LEVEL_H;
      const lx = (c.x + 0.5) * CELL;
      const lz = c.z * CELL;
      const entry = addMesh(
        c.t,
        state.originX + lx * cos - lz * sin,
        y,
        state.originZ + lx * sin + lz * cos,
      );
      if (!entry) continue;
      entry.mesh.rotation.y = state.trackYaw;
      entry.along = lx;
      entry.baseX = entry.mesh.position.x;
      entry.baseZ = entry.mesh.position.z;
    }
    dino.setFrame("runA");
    dino.group.position.set(state.x, 0, state.z);
    dino.group.rotation.y = state.yaw;
  }

  function pose(dt, ducking) {
    state.anim += dt * (10 + state.speed * 0.45);
    const step = Math.floor(state.anim) % 2;
    if (!state.alive) return "crash";
    if (ducking) return step ? "duckB" : "duckA";
    if (!state.onGround) return "jump";
    return step ? "runB" : "runA";
  }

  function resetVitals() {
    const next = freshVitals();
    for (const key of Object.keys(next)) state[key] = next[key];
  }

  function die() {
    if (!state.alive) return;
    state.alive = false;
    state.vy = 0;
    state.vx = 0;
    state.vz = 0;
    dino.setFrame("crash");
    dino.setFlip(0);
    dino.setBlink(false);
    audio.die();
    onDie(state.score);
  }

  function hurt() {
    const result = takeHit(state);
    if (result === "immune") return;
    if (result === "dead") die();
    else if (audio.hurt) audio.hurt();
  }

  function placeDino() {
    dino.group.position.set(state.x, state.y, state.z);
    dino.group.rotation.y = meshYawFromLogical(state.yaw);
    const blinking = state.alive && state.invuln > 0 && Math.floor(state.invuln * 14) % 2 === 0;
    dino.setBlink(blinking);
    dino.setFlip(state.flip > 0 && state.flip < 1 ? state.flip : 0);
    dino.setGlow(state.power > 0);
  }

  function update(dt) {
    if (!state.alive) {
      placeDino();
      return state;
    }

    const boosting = typeof input.boosting === "function" && input.boosting();
    if (state.speedLock != null) {
      state.speed = state.speedLock;
      state.intro = 0;
    } else if (state.intro > 0) {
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

    updateTurn(dt);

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
      if (state.spawning) fillSpawns();
    } else {
      const cos = Math.cos(state.trackYaw);
      const sin = Math.sin(state.trackYaw);
      const alongPlayer = (state.x - state.originX) * cos + (state.z - state.originZ) * sin;
      const spanStart = alongPlayer - 16;
      for (const e of state.entries) {
        const kk = Math.ceil((spanStart - e.along) / state.length);
        e.mesh.position.x = e.baseX + cos * kk * state.length;
        e.mesh.position.z = e.baseZ + sin * kk * state.length;
      }
    }

    let touchingRamp = false;
    const sample = () => dinoObb(dino, state.x, state.y, state.z, state.heading);

    for (const e of state.entries) {
      if (e.kind !== "platform" && e.kind !== "ramp") continue;
      const b = worldAabb(e);
      const d = obbAabb(sample());
      const near = Math.hypot(e.mesh.position.x - state.x, e.mesh.position.z - state.z);
      if (near > 12) continue;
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
    const grounded = state.onGround || state.coyote > 0;
    if (state.buffer > 0 && grounded) {
      const vy = groundedJump(state);
      if (vy != null) {
        state.vy = vy;
        state.y += 0.01;
        state.onGround = false;
        state.coyote = 0;
        state.buffer = 0;
        state.hopCut = false;
        state.armedRamp = false;
        audio.jump();
      }
    } else if (state.buffer > 0 && !state.onGround && state.coyote <= 0) {
      const vy = airJump(state);
      if (vy != null) {
        state.vy = Math.max(state.vy, 0) * 0.35 + vy;
        state.buffer = 0;
        state.hopCut = true;
        audio.jump();
      }
    } else if (!held && state.vy > 0 && !state.hopCut) {
      state.vy *= PHYSICS.shortHop;
      state.hopCut = true;
    }

    if (state.onGround) state.coyote = PHYSICS.coyote;
    else state.coyote -= dt;

    tickVitals(state, dt, state.onGround);

    const [fx, fz] = forward(state.facing);
    state.vx = fx * state.speed;
    state.vz = fz * state.speed;
    state.x += state.vx * dt;
    state.z += state.vz * dt;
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
    const box = sample();
    for (const e of state.entries) {
      tickProp(e.mesh, dt);
      if (e.kind !== "hazard" && e.kind !== "ptero") continue;
      const dx = e.mesh.position.x - state.x;
      const dz = e.mesh.position.z - state.z;
      if (dx * dx + dz * dz > 144) continue;
      for (const hit of entryObbs(e)) {
        if (obbHit(box, hit)) {
          hurt();
          break;
        }
      }
      if (!state.alive) break;
    }
    if (state.mode === "endless") {
      for (let i = state.entries.length - 1; i >= 0; i--) {
        const e = state.entries[i];
        const r = relTo(e.mesh.position.x, e.mesh.position.z);
        if (r.fwd < -18 || r.dx * r.dx + r.dz * r.dz > 78 * 78) {
          root.remove(e.mesh);
          state.entries.splice(i, 1);
        }
      }
    }

    placeDino();
    return state;
  }

  function cancelHop() {
    // A camera drag can begin a few frames after the press. Drop a jump that
    // has barely left the ground so the drag does not also hop.
    if (state.vy > 0 && state.y < 1.25) {
      state.y = 0;
      state.vy = 0;
      state.onGround = true;
      state.buffer = 0;
      state.hopCut = false;
    }
  }

  return {
    root,
    state,
    resetEndless,
    resetCustom,
    update,
    clear,
    cancelHop,
    spawnRelative(id, ahead, lateral) {
      const y = id === "ptero" ? PTERO_ALTITUDE[0] : 0;
      return spawnAt(id, ahead, lateral, y);
    },
    lockSpeed(v) {
      state.speedLock = v;
    },
    setStamina(v) {
      state.stamina = v;
    },
    setHealth(v) {
      state.health = v;
    },
    lockHeading(on) {
      state.headingLock = !!on;
      if (on) snapFacing(state.heading);
    },
    setSpawning(on) {
      state.spawning = !!on;
    },
  };
}
