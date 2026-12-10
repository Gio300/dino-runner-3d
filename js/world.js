import * as THREE from "three";
import { MAT } from "./voxels.js";

const gridVertex = /* glsl */ `
  varying vec3 vW;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vW = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const gridFragment = /* glsl */ `
  varying vec3 vW;
  uniform float uFocusX;
  void main() {
    vec2 p = vW.xz;
    vec2 f = abs(fract(p - 0.5) - 0.5);
    vec2 fw = max(fwidth(p), vec2(0.0001));
    float minor = 1.0 - min(min(f.x / fw.x, f.y / fw.y), 1.0);

    vec2 m = p / 4.0;
    vec2 mf = abs(fract(m - 0.5) - 0.5);
    vec2 mfw = max(fwidth(m), vec2(0.0001));
    float major = 1.0 - min(min(mf.x / mfw.x, mf.y / mfw.y), 1.0);

    float lane = 1.0 - smoothstep(0.0, 0.04, abs(abs(p.y) - 1.12));
    float dist = length(vec2(p.x - uFocusX, p.y));
    float fade = smoothstep(68.0, 12.0, dist);
    vec3 col = vec3(minor * 0.28 + major * 0.9 + lane * 0.65) * fade;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function makePillar(height) {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.45, height, 0.45));
  const lines = new THREE.LineSegments(geo, MAT.edge);
  lines.position.y = height / 2;
  return lines;
}

function makeRing() {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.4, 1.4, 1.4));
  const lines = new THREE.LineSegments(geo, MAT.edge);
  return lines;
}

/**
 * Streaming neon stage: grid floor, wireframe pylons, dust at the dino's feet.
 * Scenery is world-locked and wraps around the runner so the stage never ends.
 */
export function createWorld(scene) {
  const root = new THREE.Group();
  root.name = "stage";
  scene.add(root);

  const uniforms = { uFocusX: { value: 0 } };
  const floorMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: gridVertex,
    fragmentShader: gridFragment,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 160), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.raycast = () => {};
  root.add(floor);

  const pillars = [];
  for (let i = 0; i < 16; i++) {
    const h = 2.5 + (i % 5) * 1.3;
    const p = makePillar(h);
    p.userData.z = (i % 2 === 0 ? -1 : 1) * (4.5 + (i % 4) * 2.4);
    p.userData.span = 96;
    p.userData.offset = i * 6;
    root.add(p);
    pillars.push(p);
  }

  const rings = [];
  for (let i = 0; i < 6; i++) {
    const r = makeRing();
    r.userData.z = (i % 2 === 0 ? -1 : 1) * (8 + i);
    r.userData.y = 3.2 + (i % 3) * 1.4;
    r.userData.span = 120;
    r.userData.offset = 20 + i * 18;
    r.userData.spin = 0.3 + i * 0.1;
    root.add(r);
    rings.push(r);
  }

  const dustCount = 28;
  const dustPos = new Float32Array(dustCount * 3);
  const dust = new THREE.Points(
    new THREE.BufferGeometry(),
    new THREE.PointsMaterial({ color: 0xffffff, size: 0.07, sizeAttenuation: true }),
  );
  dust.geometry.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  dust.frustumCulled = false;
  root.add(dust);
  const motes = Array.from({ length: dustCount }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 }));

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.42, 0.55, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.8 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  ring.raycast = () => {};
  root.add(ring);

  function wrapX(offset, span, focus) {
    const rel = (((offset - focus) % span) + span) % span;
    return focus - span * 0.35 + rel;
  }

  return {
    root,
    /** @param {{x:number,y:number,onGround:boolean,speed:number,alive:boolean}} dino */
    update(dino, dt) {
      uniforms.uFocusX.value = dino.x;
      floor.position.x = dino.x;
      for (const p of pillars) {
        p.position.x = wrapX(p.userData.offset, p.userData.span, dino.x);
        p.position.z = p.userData.z;
      }
      for (const r of rings) {
        r.position.x = wrapX(r.userData.offset, r.userData.span, dino.x);
        r.position.y = r.userData.y;
        r.position.z = r.userData.z;
        r.rotation.y += dt * r.userData.spin;
        r.rotation.x += dt * r.userData.spin * 0.35;
      }
      ring.position.x = dino.x + 1.55;
      ring.position.z = 0;
      ring.visible = dino.onGround && dino.alive;
      const scale = 1 + Math.min(dino.speed, 18) * 0.012;
      ring.scale.set(scale, scale, 1);

      for (const m of motes) {
        m.life -= dt;
        if (m.life <= 0) {
          if (dino.onGround && dino.alive && dino.speed > 1 && Math.random() < 0.55) {
            m.life = 0.25 + Math.random() * 0.25;
            m.x = dino.x + 0.4 + Math.random() * 0.6;
            m.y = 0.08 + Math.random() * 0.2;
            m.z = (Math.random() - 0.5) * 0.5;
            m.vx = -dino.speed * 0.15 - Math.random();
            m.vy = 0.4 + Math.random() * 0.8;
            m.vz = (Math.random() - 0.5) * 0.4;
          }
          continue;
        }
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.z += m.vz * dt;
        m.vy -= 3 * dt;
      }
      for (let i = 0; i < dustCount; i++) {
        const m = motes[i];
        const o = i * 3;
        if (m.life > 0) {
          dustPos[o] = m.x;
          dustPos[o + 1] = m.y;
          dustPos[o + 2] = m.z;
        } else {
          dustPos[o + 1] = -10;
        }
      }
      dust.geometry.attributes.position.needsUpdate = true;
    },
  };
}
