import * as THREE from "three";

/** Shared materials. Neon props are unlit; the dino is the only lit mesh. */
export const MAT = {
  dino: new THREE.MeshLambertMaterial({ color: 0x535353 }),
  eye: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  fill: new THREE.MeshBasicMaterial({ color: 0x101014 }),
  edge: new THREE.LineBasicMaterial({ color: 0xffffff }),
};

MAT.fill.polygonOffset = true;
MAT.fill.polygonOffsetFactor = 1;
MAT.fill.polygonOffsetUnits = 1;

/** CCW when viewed from outside. */
const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

const cellKey = (x, y, z) => `${x},${y},${z}`;

function layoutOf(cells, { centerX, centerZ, floorY }) {
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;
  for (const c of cells) {
    minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x);
    minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y);
    minZ = Math.min(minZ, c.z); maxZ = Math.max(maxZ, c.z);
  }
  return {
    ox: centerX ? (minX + maxX + 1) / 2 : 0,
    oy: floorY ? minY : 0,
    oz: centerZ ? (minZ + maxZ + 1) / 2 : 0,
    minX, maxX, minY, maxY, minZ, maxZ,
  };
}

function toWorld(c, corner, size, lay) {
  return [
    (c.x + corner[0] - lay.ox) * size,
    (c.y + corner[1] - lay.oy) * size,
    (c.z + corner[2] - lay.oz) * size,
  ];
}

function solidGeometry(cells, occupancy, size, lay) {
  if (!cells.length) return null;
  const positions = [];
  const normals = [];
  const indices = [];
  let v = 0;
  for (const c of cells) {
    for (const face of FACES) {
      const nx = c.x + face.n[0];
      const ny = c.y + face.n[1];
      const nz = c.z + face.n[2];
      if (occupancy.has(cellKey(nx, ny, nz))) continue;
      for (const corner of face.corners) {
        positions.push(...toWorld(c, corner, size, lay));
        normals.push(face.n[0], face.n[1], face.n[2]);
      }
      indices.push(v, v + 1, v + 2, v, v + 2, v + 3);
      v += 4;
    }
  }
  if (!indices.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array(indices), 1));
  geo.computeBoundingSphere();
  geo.computeBoundingBox();
  return geo;
}

function edgeGeometry(cells, occupancy, size, lay) {
  const edges = new Map();
  const add = (ax, ay, az, bx, by, bz, normal) => {
    const ka = `${ax},${ay},${az}`;
    const kb = `${bx},${by},${bz}`;
    const k = ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
    let e = edges.get(k);
    if (!e) {
      const a = ka < kb ? [ax, ay, az] : [bx, by, bz];
      const b = ka < kb ? [bx, by, bz] : [ax, ay, az];
      e = { a, b, normals: [] };
      edges.set(k, e);
    }
    const ns = normal.join(",");
    if (!e.normals.includes(ns)) e.normals.push(ns);
  };

  for (const c of cells) {
    for (const face of FACES) {
      if (occupancy.has(cellKey(c.x + face.n[0], c.y + face.n[1], c.z + face.n[2]))) continue;
      const cs = face.corners.map((corner) => [c.x + corner[0], c.y + corner[1], c.z + corner[2]]);
      for (let i = 0; i < 4; i++) {
        const p = cs[i];
        const q = cs[(i + 1) % 4];
        add(p[0], p[1], p[2], q[0], q[1], q[2], face.n);
      }
    }
  }

  const positions = [];
  for (const e of edges.values()) {
    if (new Set(e.normals).size < 2 && e.normals.length > 1) continue;
    let nx = 0, ny = 0, nz = 0;
    for (const s of e.normals) {
      const [a, b, c] = s.split(",").map(Number);
      nx += a; ny += b; nz += c;
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    const push = 0.025;
    const ox = (nx / len) * push;
    const oy = (ny / len) * push;
    const oz = (nz / len) * push;
    const wa = toWorld({ x: e.a[0], y: e.a[1], z: e.a[2] }, [0, 0, 0], size, lay);
    const wb = toWorld({ x: e.b[0], y: e.b[1], z: e.b[2] }, [0, 0, 0], size, lay);
    positions.push(wa[0] + ox, wa[1] + oy, wa[2] + oz, wb[0] + ox, wb[1] + oy, wb[2] + oz);
  }
  if (!positions.length) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

function aabbOf(cells, size, lay) {
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (const c of cells) {
    minX = Math.min(minX, (c.x - lay.ox) * size);
    minY = Math.min(minY, (c.y - lay.oy) * size);
    minZ = Math.min(minZ, (c.z - lay.oz) * size);
    maxX = Math.max(maxX, (c.x + 1 - lay.ox) * size);
    maxY = Math.max(maxY, (c.y + 1 - lay.oy) * size);
    maxZ = Math.max(maxZ, (c.z + 1 - lay.oz) * size);
  }
  return [minX, minY, minZ, maxX, maxY, maxZ];
}

/**
 * @param {Array<{x:number,y:number,z:number,eye?:boolean}>} cells
 * @param {number} size
 * @param {{centerX?:boolean, centerZ?:boolean, floorY?:boolean}} opt
 */
export function buildParts(cells, size, opt = {}) {
  const lay = layoutOf(cells, {
    centerX: !!opt.centerX,
    centerZ: !!opt.centerZ,
    floorY: !!opt.floorY,
  });
  const occupancy = new Set(cells.map((c) => cellKey(c.x, c.y, c.z)));
  const bodyCells = cells.filter((c) => !c.eye);
  const eyeCells = cells.filter((c) => c.eye);
  return {
    body: solidGeometry(bodyCells, occupancy, size, lay),
    eyes: solidGeometry(eyeCells, occupancy, size, lay),
    edges: edgeGeometry(bodyCells, occupancy, size, lay),
    aabb: aabbOf(cells, size, lay),
  };
}

/** Expand a 2D sprite mask into a centered extrusion. y = 0 at the feet. */
export function cellsFromFrame(frame, depth) {
  const cells = [];
  const { w, h, rows, eyes } = frame;
  const eyeSet = new Set(eyes.map(([x, y]) => `${x},${y}`));
  for (let row = 0; row < h; row++) {
    const bits = BigInt(`0x${rows[row] || "0"}`);
    for (let x = 0; x < w; x++) {
      const on = ((bits >> BigInt(w - 1 - x)) & 1n) === 1n;
      if (!on && !eyeSet.has(`${x},${row}`)) continue;
      const eye = eyeSet.has(`${x},${row}`);
      for (let z = 0; z < depth; z++) {
        cells.push({ x, y: h - 1 - row, z, eye });
      }
    }
  }
  return cells;
}

export function noRaycast() {
  return () => {};
}
