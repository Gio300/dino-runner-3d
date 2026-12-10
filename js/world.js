import * as THREE from "three";
import { createSkyThreat } from "./sky/asteroid.js?v=0e0cf5c";
import { MAT } from "./voxels.js?v=0e0cf5c";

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
  uniform vec2 uFocus;
  void main() {
    vec2 p = vW.xz;
    vec2 f = abs(fract(p - 0.5) - 0.5);
    vec2 fw = max(fwidth(p), vec2(0.0001));
    float minor = 1.0 - min(min(f.x / fw.x, f.y / fw.y), 1.0);

    vec2 m = p / 4.0;
    vec2 mf = abs(fract(m - 0.5) - 0.5);
    vec2 mfw = max(fwidth(m), vec2(0.0001));
    float major = 1.0 - min(min(mf.x / mfw.x, mf.y / mfw.y), 1.0);

    float dist = length(p - uFocus);
    float fade = smoothstep(90.0, 14.0, dist);
    vec3 col = vec3(minor * 0.28 + major * 0.9) * fade;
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
  const threat = createSkyThreat();
  scene.add(threat.group);

  const root = new THREE.Group();
  root.name = "stage";
  scene.add(root);

  const uniforms = { uFocus: { value: new THREE.Vector2() } };
  const floorMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: gridVertex,
    fragmentShader: gridFragment,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  floor.raycast = () => {};
  root.add(floor);

  const pillars = [];
  const pillarCols = 5;
  const pillarRows = 4;
  const pillarSpanX = 26 * pillarCols;
  const pillarSpanZ = 24 * pillarRows;
  for (let i = 0; i < pillarCols * pillarRows; i++) {
    const h = 2.5 + (i % 5) * 1.3;
    const p = makePillar(h);
    const cx = i % pillarCols;
    const cz = Math.floor(i / pillarCols);
    p.userData.ox = cx * 26;
    p.userData.oz = cz * 24 - pillarSpanZ * 0.5;
    p.userData.spanX = pillarSpanX;
    p.userData.spanZ = pillarSpanZ;
    root.add(p);
    pillars.push(p);
  }

  const rings = [];
  const ringSpan = 108;
  for (let i = 0; i < 8; i++) {
    const r = makeRing();
    r.userData.ox = (i % 4) * 28;
    r.userData.oz = Math.floor(i / 4) * 36 - 18;
    r.userData.y = 3.2 + (i % 3) * 1.4;
    r.userData.span = ringSpan;
    r.userData.spin = 0.3 + i * 0.08;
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

  function wrap(offset, span, focus) {
    const rel = (((offset - focus) % span) + span) % span;
    return focus - span * 0.5 + rel;
  }

  return {
    root,
    /** @param {{x:number,y:number,z?:number,yaw?:number,onGround:boolean,speed:number,alive:boolean}} dino */
    update(dino, dt) {
      const z = dino.z || 0;
      const yaw = dino.yaw || 0;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      uniforms.uFocus.value.set(dino.x, z);
      floor.position.x = dino.x;
      floor.position.z = z;
      for (const p of pillars) {
        p.position.x = wrap(p.userData.ox, p.userData.spanX, dino.x);
        p.position.z = wrap(p.userData.oz, p.userData.spanZ, z);
      }
      for (const r of rings) {
        r.position.x = wrap(r.userData.ox, r.userData.span, dino.x);
        r.position.y = r.userData.y;
        r.position.z = wrap(r.userData.oz, r.userData.span, z);
        r.rotation.y += dt * r.userData.spin;
        r.rotation.x += dt * r.userData.spin * 0.35;
      }
      ring.position.x = dino.x + fx * 1.55;
      ring.position.z = z + fz * 1.55;
      ring.visible = dino.onGround && dino.alive;
      const scale = 1 + Math.min(dino.speed, 18) * 0.012;
      ring.scale.set(scale, scale, 1);

      for (const m of motes) {
        m.life -= dt;
        if (m.life <= 0) {
          if (dino.onGround && dino.alive && dino.speed > 1 && Math.random() < 0.55) {
            m.life = 0.25 + Math.random() * 0.25;
            const back = 0.35 + Math.random() * 0.55;
            const side = (Math.random() - 0.5) * 0.45;
            m.x = dino.x - fx * back - fz * side;
            m.y = 0.08 + Math.random() * 0.2;
            m.z = z - fz * back + fx * side;
            const kick = dino.speed * 0.15 + Math.random();
            m.vx = -fx * kick;
            m.vy = 0.4 + Math.random() * 0.8;
            m.vz = -fz * kick;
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
      threat.follow(dino.x, z, dino.distance || 0, dt, dino.showThreat !== false, dino.yaw || 0);
    },
  };
}
