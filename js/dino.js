import * as THREE from "three";
import { DINO_DEPTH, PIXEL } from "./config.js";
import { cloneModel, loadModel, modelStatus } from "./assets.js";
import { DINO_FRAMES } from "./sprites.js";
import { MAT, buildParts, cellsFromFrame } from "./voxels.js";

const FRAME_NAMES = ["idle", "jump", "runA", "runB", "duckA", "duckB", "crash"];

/**
 * Extruded Chrome T-rex. Origin is the tail-side foot corner;
 * the sprite faces +Z so an angled camera sees the pixel profile.
 */
export function createDino() {
  const built = {};
  for (const name of FRAME_NAMES) {
    const cells = cellsFromFrame(DINO_FRAMES[name], DINO_DEPTH);
    built[name] = buildParts(cells, PIXEL, { centerZ: true, floorY: true });
  }

  const group = new THREE.Group();
  group.name = "dino";
  const body = new THREE.Mesh(built.runA.body, MAT.dino);
  const eyes = new THREE.Mesh(built.runA.eyes || new THREE.BufferGeometry(), MAT.eye);
  body.raycast = () => {};
  eyes.raycast = () => {};
  group.add(body, eyes);

  let current = "runA";
  let gltfRoot = null;
  let mixer = null;
  let runAction = null;
  let idleAction = null;
  let clip = "";

  const POSED = new Set(["jump", "duckA", "duckB", "crash"]);

  function showModel(on) {
    if (!gltfRoot) return;
    gltfRoot.visible = on;
    body.visible = !on;
    if (!on) {
      eyes.visible = !!built[current]?.eyes;
    } else {
      eyes.visible = false;
    }
  }

  function useClip(next) {
    if (!mixer || clip === next) return;
    clip = next;
    if (runAction) runAction.stop();
    if (idleAction) idleAction.stop();
    const action = next === "idle" ? idleAction : runAction;
    if (action) action.reset().play();
  }

  function setFrame(name) {
    if (!built[name]) return;
    const changed = name !== current;
    current = name;
    if (changed) {
      body.geometry = built[name].body;
      if (built[name].eyes) {
        eyes.geometry = built[name].eyes;
        eyes.visible = true;
      } else {
        eyes.visible = false;
      }
    }
    if (gltfRoot) {
      const posed = POSED.has(name);
      showModel(!posed);
      if (!posed) useClip(name === "idle" ? "idle" : "run");
    }
  }

  loadModel("trex").then((gltf) => {
    const model = cloneModel(gltf);
    model.name = "trex-model";
    // The file faces +Z. The game dino's nose is local +X.
    model.rotation.y = Math.PI / 2;
    const fit = new THREE.Box3().setFromObject(model);
    const height = Math.max(0.001, fit.max.y - fit.min.y);
    const target = 2.95;
    model.scale.setScalar(target / height);
    model.position.set(1.55, 0, 0);
    model.traverse((obj) => {
      if (obj.isMesh) obj.raycast = () => {};
    });
    group.add(model);
    gltfRoot = model;
    modelStatus.trex = "ready";
    mixer = new THREE.AnimationMixer(model);
    const runClip = gltf.animations.find((clip) => clip.name === "Run");
    const idleClip = gltf.animations.find((clip) => clip.name === "Idle");
    if (runClip) runAction = mixer.clipAction(runClip);
    if (idleClip) idleAction = mixer.clipAction(idleClip);
    setFrame(current);
  }).catch((err) => {
    modelStatus.trex = "fallback";
    console.warn("T-rex model unavailable, using the procedural dino.", err);
  });

  function update(dt) {
    if (mixer && gltfRoot?.visible) mixer.update(dt);
  }

  return {
    group,
    setFrame,
    update,
    get frame() {
      return current;
    },
    get usingModel() {
      return !!(gltfRoot && gltfRoot.visible);
    },
    /** Local AABB of the current pose, slightly inset so near-misses feel fair. */
    hitbox() {
      const a = built[current].aabb;
      const insetX = 0.12;
      const insetY = 0.06;
      const z = Math.min(0.34, (a[5] - a[2]) * 0.55);
      return {
        minX: a[0] + insetX,
        minY: a[1],
        minZ: -z,
        maxX: a[3] - insetX * 0.4,
        maxY: a[4] - insetY,
        maxZ: z,
      };
    },
  };
}

/**
 * Oriented hitbox in world space. Local +X is the dino's nose; yaw 0 runs toward +X.
 * @returns {{cx:number,cz:number,yaw:number,hx:number,hz:number,minY:number,maxY:number}}
 */
export function dinoObb(dino, x, y, z, yaw) {
  const h = dino.hitbox();
  const lcx = (h.minX + h.maxX) / 2;
  const lcz = (h.minZ + h.maxZ) / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  return {
    cx: x + lcx * c - lcz * s,
    cz: z + lcx * s + lcz * c,
    yaw,
    hx: (h.maxX - h.minX) / 2,
    hz: (h.maxZ - h.minZ) / 2,
    minY: y + h.minY,
    maxY: y + h.maxY,
  };
}
