import * as THREE from "three";

/** A short additive ribbon. One mesh, a fixed vertex budget. */
export function createTrailView(max = 36) {
  const tris = Math.max(0, max - 1) * 6;
  const positions = new Float32Array(tris * 3);
  const colors = new Float32Array(tris * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setDrawRange(0, 0);
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    fog: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  mesh.name = "wind-trail";

  function push(o, x, y, z, r, g, b) {
    positions[o] = x;
    positions[o + 1] = y;
    positions[o + 2] = z;
    colors[o] = r;
    colors[o + 1] = g;
    colors[o + 2] = b;
    return o + 3;
  }

  function sync(points) {
    const n = points.length;
    if (n < 2) {
      geo.setDrawRange(0, 0);
      return;
    }
    let o = 0;
    const limit = Math.min(n, max);
    for (let i = 0; i < limit - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      let dx = b.x - a.x;
      let dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      dx /= len;
      dz /= len;
      const px = -dz;
      const pz = dx;
      const wa = (0.05 + 0.2 * a.life) * (a.hot ? 1.7 : 1);
      const wb = (0.05 + 0.2 * b.life) * (b.hot ? 1.7 : 1);
      const bright = (p) => 0.35 + 0.65 * p.life * (p.hot ? 1 : 0.75);
      const ca = bright(a);
      const cb = bright(b);
      const y0 = a.y;
      const y1 = b.y;
      const ax = a.x + px * wa;
      const az = a.z + pz * wa;
      const bx = a.x - px * wa;
      const bz = a.z - pz * wa;
      const cx = b.x + px * wb;
      const cz = b.z + pz * wb;
      const dx2 = b.x - px * wb;
      const dz2 = b.z - pz * wb;
      o = push(o, ax, y0, az, ca, ca, ca);
      o = push(o, bx, y0, bz, ca * 0.75, ca, ca);
      o = push(o, cx, y1, cz, cb, cb, cb);
      o = push(o, bx, y0, bz, ca * 0.75, ca, ca);
      o = push(o, dx2, y1, dz2, cb * 0.75, cb, cb);
      o = push(o, cx, y1, cz, cb, cb, cb);
    }
    geo.setDrawRange(0, o / 3);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  }

  return { mesh, sync };
}
