import * as THREE from "three";
import { DINO_DEPTH, PIXEL } from "./config.js?v=4995211";
import { DINO_FRAMES } from "./sprites.js?v=4995211";
import { MAT, buildParts, cellsFromFrame } from "./voxels.js?v=4995211";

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
  // Pivot at the neck so a blink, tilt, or gasp moves the existing sprite
  // without changing its shape. Identity rotation leaves the dino where it was.
  const neck = new THREE.Group();
  neck.name = "expression";
  const pivotX = 1.7;
  const pivotY = 1.55;
  neck.position.set(pivotX, pivotY, 0);
  body.position.set(-pivotX, -pivotY, 0);
  eyes.position.set(-pivotX, -pivotY, 0);
  neck.add(body, eyes);
  const spin = new THREE.Group();
  spin.name = "flip";
  const glow = new THREE.Mesh(
    new THREE.SphereGeometry(1.15, 10, 8),
    new THREE.MeshBasicMaterial({
      color: 0xd8fbff,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  glow.position.set(1.55, 1.15, 0);
  glow.visible = false;
  glow.raycast = () => {};
  spin.add(neck, glow);
  group.add(spin);

  let current = "runA";

  function setFrame(name) {
    if (!built[name] || name === current) return;
    current = name;
    body.geometry = built[name].body;
    if (built[name].eyes) {
      eyes.geometry = built[name].eyes;
      eyes.visible = true;
    } else {
      eyes.visible = false;
    }
  }

  /** Subtle pose on the existing voxels. Omitted fields stay at rest. */
  function express(pose = {}) {
    const blink = pose.blink ? 0.08 : 1;
    const widen = pose.widen ? 1.35 : 1;
    eyes.scale.set(widen, blink * (pose.widen ? 1.45 : 1), 1);
    neck.rotation.z = pose.tilt || 0;
    neck.rotation.x = (pose.bob || 0) + (pose.gasp || 0);
    neck.rotation.y = pose.shiver || 0;
  }

  function setFlip(amount) {
    spin.rotation.z = -(amount || 0) * Math.PI * 2;
  }

  function setBlink(on) {
    group.visible = !on;
  }

  function setGlow(on) {
    glow.visible = !!on;
  }

  return {
    group,
    setFrame,
    express,
    setFlip,
    setBlink,
    setGlow,
    get frame() {
      return current;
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
