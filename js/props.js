import * as THREE from "three";
import { CELL, LEVEL_H, OBSTACLE_DEPTH, PIXEL, PTERO_PIXEL } from "./config.js";
import { OBSTACLE_FRAMES } from "./sprites.js";
import { MAT, buildParts, cellsFromFrame, noRaycast } from "./voxels.js";

const cache = new Map();

function finish(group, kind, aabb, extra = {}) {
  group.userData = { kind, aabb, ...extra };
  group.traverse((obj) => {
    if (obj.isLineSegments) obj.raycast = noRaycast();
  });
  return group;
}

function spriteGroup(frame, pixel, depth, kind, hit, floorY = true) {
  const cells = cellsFromFrame(frame, depth);
  const parts = buildParts(cells, pixel, { centerX: true, centerZ: true, floorY });
  const group = new THREE.Group();
  if (parts.body) group.add(new THREE.Mesh(parts.body, MAT.fill));
  if (parts.edges) group.add(new THREE.LineSegments(parts.edges, MAT.edge));
  let aabb = parts.aabb;
  if (hit) {
    const cx = (aabb[0] + aabb[3]) / 2;
    const cy = (aabb[1] + aabb[4]) / 2 + (hit.yBias || 0);
    const cz = (aabb[2] + aabb[5]) / 2;
    const hx = ((aabb[3] - aabb[0]) * hit.x) / 2;
    const hy = ((aabb[4] - aabb[1]) * hit.y) / 2;
    const hz = ((aabb[5] - aabb[2]) * hit.z) / 2;
    aabb = [cx - hx, cy - hy, cz - hz, cx + hx, cy + hy, cz + hz];
  } else {
    const inset = 0.05;
    aabb = [aabb[0] + inset, aabb[1], aabb[2], aabb[3] - inset, aabb[4] * 0.96, aabb[5]];
  }
  return finish(group, kind, aabb);
}

function blockGroup(cells, size, kind, aabbOverride) {
  const parts = buildParts(cells, size, { centerX: true, centerZ: true, floorY: true });
  const group = new THREE.Group();
  if (parts.body) group.add(new THREE.Mesh(parts.body, MAT.fill));
  if (parts.edges) group.add(new THREE.LineSegments(parts.edges, MAT.edge));
  return finish(group, kind, aabbOverride || parts.aabb);
}

function rampGroup() {
  const steps = 6;
  const cells = [];
  for (let i = 0; i < steps; i++) {
    const h = i + 1;
    for (let y = 0; y < h; y++) {
      for (let z = 0; z < 3; z++) cells.push({ x: i, y, z });
    }
  }
  const size = CELL / steps;
  const group = blockGroup(cells, size, "ramp");
  group.userData.rise = LEVEL_H;
  group.userData.aabb = [-CELL / 2, 0, -0.7, CELL / 2, LEVEL_H, 0.7];
  group.scale.set(1, LEVEL_H / (steps * size), 1.15 / (3 * size));
  return group;
}

function platformGroup() {
  const geo = new THREE.BoxGeometry(CELL * 0.94, 0.22, 1.25);
  const edges = new THREE.EdgesGeometry(geo);
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(geo, MAT.fill);
  const lines = new THREE.LineSegments(edges, MAT.edge);
  mesh.position.y = 0.11;
  lines.position.y = 0.11;
  group.add(mesh, lines);
  return finish(group, "platform", [-CELL * 0.47, 0, -0.62, CELL * 0.47, 0.22, 0.62]);
}

function rockGroup() {
  const cells = [
    [0, 0, 0], [1, 0, 0], [2, 0, 0], [0, 0, 1], [1, 0, 1], [2, 0, 1], [1, 0, 2],
    [0, 1, 0], [1, 1, 0], [2, 1, 1], [1, 1, 1], [0, 1, 1],
    [1, 2, 0], [1, 2, 1],
    [1, 3, 1],
  ].map(([x, y, z]) => ({ x, y, z }));
  return blockGroup(cells, 0.42, "hazard");
}

function treeGroup() {
  const cells = [];
  for (let y = 0; y < 6; y++) cells.push({ x: 0, y, z: 0 });
  const canopy = [
    [0, 6, 0], [1, 6, 0], [-1, 6, 0], [0, 6, 1], [0, 6, -1],
    [0, 7, 0], [1, 7, 0], [-1, 7, 0], [0, 7, 1], [0, 7, -1], [1, 7, 1], [-1, 7, -1],
    [0, 8, 0], [0, 9, 0],
  ];
  for (const [x, y, z] of canopy) cells.push({ x, y, z });
  const parts = buildParts(
    cells.map((c) => ({ ...c, x: c.x + 2, z: c.z + 2 })),
    0.36,
    { centerX: true, centerZ: true, floorY: true },
  );
  const group = new THREE.Group();
  if (parts.body) group.add(new THREE.Mesh(parts.body, MAT.fill));
  if (parts.edges) group.add(new THREE.LineSegments(parts.edges, MAT.edge));
  const trunk = 0.28;
  return finish(group, "hazard", [-trunk, 0, -trunk, trunk, 6 * 0.36, trunk]);
}

function pteroGroup() {
  const group = new THREE.Group();
  const frames = ["pteroA", "pteroB"].map((name) => {
    const g = spriteGroup(OBSTACLE_FRAMES[name], PTERO_PIXEL, OBSTACLE_DEPTH, "ptero", {
      x: 0.46,
      y: 0.36,
      z: 1,
      yBias: 0.08,
    }, false);
    g.name = name;
    return g;
  });
  const aabb = frames[0].userData.aabb.slice();
  frames[1].visible = false;
  group.add(frames[0], frames[1]);
  return finish(group, "ptero", aabb, { flaps: true });
}

function prototype(id) {
  switch (id) {
    case "cactus":
      return spriteGroup(OBSTACLE_FRAMES.cactusSmall, PIXEL, OBSTACLE_DEPTH, "hazard");
    case "wide":
      return spriteGroup(OBSTACLE_FRAMES.cactusWide, PIXEL, OBSTACLE_DEPTH, "hazard");
    case "large":
      return spriteGroup(OBSTACLE_FRAMES.cactusLarge, PIXEL, OBSTACLE_DEPTH, "hazard");
    case "ptero":
      return pteroGroup();
    case "rock":
      return rockGroup();
    case "tree":
      return treeGroup();
    case "ramp":
      return rampGroup();
    case "platform":
      return platformGroup();
    default:
      return null;
  }
}

/** Clone a cached prop. userData is plain data, so clones stay independent. */
export function makeProp(id) {
  if (!cache.has(id)) {
    const proto = prototype(id);
    if (!proto) return null;
    cache.set(id, proto);
  }
  const mesh = cache.get(id).clone(true);
  mesh.traverse((obj) => {
    if (obj.isLineSegments || obj.isLine) obj.raycast = noRaycast();
  });
  return mesh;
}

export function tickProp(mesh, dt) {
  if (!mesh.userData.flaps) return;
  mesh.userData.flapT = (mesh.userData.flapT || 0) + dt;
  const showB = Math.floor(mesh.userData.flapT / 0.16) % 2 === 1;
  const a = mesh.children[0];
  const b = mesh.children[1];
  if (a && b) {
    a.visible = !showB;
    b.visible = showB;
  }
}
