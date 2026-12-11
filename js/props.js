import * as THREE from "three";
import { CACTUS_HIT_MARGIN, CELL, LEVEL_H, OBSTACLE_DEPTH, PIXEL, PTERO_PIXEL } from "./config.js?v=39e4784";
import { OBSTACLE_FRAMES } from "./sprites.js?v=39e4784";
import { MAT, buildParts, cellsFromFrame, noRaycast } from "./voxels.js?v=39e4784";

const cache = new Map();

function finish(group, kind, aabb, extra = {}) {
  const aabbs = extra.aabbs || [aabb];
  group.userData = { kind, aabb, aabbs, ...extra, aabbs };
  group.traverse((obj) => {
    if (obj.isLineSegments) obj.raycast = noRaycast();
  });
  return group;
}

/**
 * Tight boxes around a cactus sprite: each run of pixels is merged with the
 * runs above and below it when the columns match, so arms stay arms and the
 * trunk stays a trunk instead of one oversized rectangle.
 */
export function silhouetteBoxes(frame, pixel, depth, margin) {
  const { w, h, rows } = frame;
  const runs = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  for (let row = 0; row < h; row++) {
    const bits = BigInt(`0x${rows[row] || "0"}`);
    const cols = [];
    for (let x = 0; x < w; x++) {
      if ((bits >> BigInt(w - 1 - x)) & 1n) cols.push(x);
    }
    if (!cols.length) continue;
    const cellY = h - 1 - row;
    for (const x of cols) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (cellY < minY) minY = cellY;
    }
    let start = cols[0];
    let prev = cols[0];
    const segs = [];
    for (let i = 1; i < cols.length; i++) {
      const x = cols[i];
      if (x === prev + 1) prev = x;
      else {
        segs.push([start, prev]);
        start = prev = x;
      }
    }
    segs.push([start, prev]);
    for (const [a, b] of segs) runs.push([cellY, a, b]);
  }
  const ox = (minX + maxX + 1) / 2;
  const oy = minY;
  runs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  const merged = [];
  const slack = 1;
  for (const [y, x0, x1] of runs) {
    let joined = false;
    for (const b of merged) {
      const adjacent = y === b[1] + 1 || y === b[0] - 1;
      const overlaps = x0 >= b[2] - slack && x1 <= b[3] + slack && x1 >= b[2] && x0 <= b[3];
      const similar = Math.abs(x0 - b[2]) <= slack && Math.abs(x1 - b[3]) <= slack;
      if (adjacent && overlaps && similar) {
        b[0] = Math.min(b[0], y);
        b[1] = Math.max(b[1], y);
        b[2] = Math.min(b[2], x0);
        b[3] = Math.max(b[3], x1);
        joined = true;
        break;
      }
    }
    if (!joined) merged.push([y, y, x0, x1]);
  }
  const hz = (depth / 2) * pixel;
  return merged.map(([y0, y1, x0, x1]) => [
    (x0 - ox) * pixel - margin,
    (y0 - oy) * pixel,
    -hz - margin,
    (x1 + 1 - ox) * pixel + margin,
    (y1 + 1 - oy) * pixel + margin,
    hz + margin,
  ]);
}

function unionAabb(boxes) {
  const u = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const b of boxes) {
    u[0] = Math.min(u[0], b[0]);
    u[1] = Math.min(u[1], b[1]);
    u[2] = Math.min(u[2], b[2]);
    u[3] = Math.max(u[3], b[3]);
    u[4] = Math.max(u[4], b[4]);
    u[5] = Math.max(u[5], b[5]);
  }
  return u;
}

function legacyCactusBox(aabb) {
  const inset = 0.05;
  return [aabb[0] + inset, aabb[1], aabb[2], aabb[3] - inset, aabb[4] * 0.96, aabb[5]];
}

function sizeOf(box) {
  return [
    Math.round((box[3] - box[0]) * 1000) / 1000,
    Math.round((box[4] - box[1]) * 1000) / 1000,
    Math.round((box[5] - box[2]) * 1000) / 1000,
  ];
}

/** Before/after cactus collision sizes for the hitbox change. */
export function cactusHitReport() {
  const frames = {
    cactus: OBSTACLE_FRAMES.cactusSmall,
    wide: OBSTACLE_FRAMES.cactusWide,
    large: OBSTACLE_FRAMES.cactusLarge,
  };
  const report = {};
  for (const [id, frame] of Object.entries(frames)) {
    const cells = cellsFromFrame(frame, OBSTACLE_DEPTH);
    const parts = buildParts(cells, PIXEL, { centerX: true, centerZ: true, floorY: true });
    const before = legacyCactusBox(parts.aabb);
    const after = silhouetteBoxes(frame, PIXEL, OBSTACLE_DEPTH, CACTUS_HIT_MARGIN);
    report[id] = {
      before: { box: before.map((n) => Math.round(n * 1000) / 1000), size: sizeOf(before) },
      after: after.map((box) => ({
        box: box.map((n) => Math.round(n * 1000) / 1000),
        size: sizeOf(box),
      })),
    };
  }
  return report;
}

function spriteGroup(frame, pixel, depth, kind, hit, floorY = true) {
  const cells = cellsFromFrame(frame, depth);
  const parts = buildParts(cells, pixel, { centerX: true, centerZ: true, floorY });
  const group = new THREE.Group();
  if (parts.body) group.add(new THREE.Mesh(parts.body, MAT.fill));
  if (parts.edges) group.add(new THREE.LineSegments(parts.edges, MAT.edge));
  let aabb = parts.aabb;
  let aabbs = null;
  if (hit === "silhouette") {
    aabbs = silhouetteBoxes(frame, pixel, depth, CACTUS_HIT_MARGIN);
    aabb = unionAabb(aabbs);
  } else if (hit) {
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
  return finish(group, kind, aabb, aabbs ? { aabbs } : {});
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
      return spriteGroup(OBSTACLE_FRAMES.cactusSmall, PIXEL, OBSTACLE_DEPTH, "hazard", "silhouette");
    case "wide":
      return spriteGroup(OBSTACLE_FRAMES.cactusWide, PIXEL, OBSTACLE_DEPTH, "hazard", "silhouette");
    case "large":
      return spriteGroup(OBSTACLE_FRAMES.cactusLarge, PIXEL, OBSTACLE_DEPTH, "hazard", "silhouette");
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
  const proto = cache.get(id);
  const mesh = proto.clone(true);
  const src = proto.userData;
  mesh.userData = {
    ...src,
    aabb: src.aabb?.slice?.() || src.aabb,
    aabbs: (src.aabbs || [src.aabb]).map((box) => box.slice()),
  };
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
