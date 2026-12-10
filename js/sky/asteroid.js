import * as THREE from "three";

/**
 * A distant digital asteroid. It stays far from the platform: large in the
 * sky, slow to approach, and cheap (one displaced mesh, a wireframe, a
 * handful of sprites, a few debris chunks).
 */
export function createSkyThreat(opts = {}) {
  const vivid = !!opts.vivid;
  const group = new THREE.Group();
  group.name = "sky-threat";
  group.visible = false;

  const shape = craggyGeometry(1, 2, 0.34);
  const fissure = new THREE.ShaderMaterial({
    fog: false,
    toneMapped: false,
    uniforms: { uTime: { value: 0 } },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vP;
      void main() {
        vN = normalize(normalMatrix * normal);
        vP = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vN;
      varying vec3 vP;
      uniform float uTime;
      void main() {
        float n = sin(vP.x * 8.5) * sin(vP.y * 6.5 + uTime * 0.35) * sin(vP.z * 7.5);
        float crack = smoothstep(0.38, 0.8, n * 0.5 + 0.5);
        float flick = 0.82 + 0.18 * sin(uTime * 16.0 + vP.y * 10.0);
        vec3 rock = vec3(0.07, 0.012, 0.018);
        vec3 hot = vec3(${vivid ? "0.95, 0.28, 0.05" : "0.28, 0.07, 0.02"}) * flick;
        vec3 col = mix(rock, hot, crack);
        float rim = pow(1.0 - clamp(abs(dot(normalize(vN), vec3(0.0, 0.15, 1.0))), 0.0, 1.0), 2.2);
        col += vec3(${vivid ? "0.55, 0.1, 0.04" : "0.1, 0.02, 0.01"}) * rim * 0.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const body = new THREE.Mesh(shape, fissure);
  body.scale.setScalar(48);
  body.frustumCulled = false;
  const wire = new THREE.LineSegments(
    new THREE.EdgesGeometry(shape, 18),
    new THREE.LineBasicMaterial({
      color: vivid ? 0xff4a22 : 0x5a2014,
      transparent: true,
      opacity: vivid ? 0.55 : 0.85,
      fog: false,
    }),
  );
  wire.scale.setScalar(48.4);
  wire.frustumCulled = false;

  const glowTex = radialTexture(["rgba(255,70,20,0.55)", "rgba(255,20,10,0)"]);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: glowTex,
    color: 0xff3a18,
    transparent: true,
    opacity: vivid ? 0.42 : 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }));
  glow.scale.set(vivid ? 150 : 70, vivid ? 150 : 70, 1);
  glow.visible = vivid;
  glow.frustumCulled = false;

  const hazeTex = radialTexture(["rgba(255,40,20,0.28)", "rgba(80,0,20,0)"]);
  const haze = new THREE.Sprite(new THREE.SpriteMaterial({
    map: hazeTex,
    color: 0xff2a22,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  }));
  haze.scale.set(vivid ? 220 : 90, vivid ? 140 : 60, 1);
  haze.visible = vivid;
  haze.frustumCulled = false;

  const debris = new THREE.Group();
  const chunkMat = new THREE.MeshBasicMaterial({ color: 0x4a100c, fog: false });
  const chunkWire = new THREE.LineBasicMaterial({ color: 0xff6a32, transparent: true, opacity: 0.7, fog: false });
  for (let i = 0; i < 8; i++) {
    const geo = craggyGeometry(1, 0, 0.45);
    const chunk = new THREE.Mesh(geo, chunkMat);
    const shell = new THREE.LineSegments(new THREE.EdgesGeometry(geo), chunkWire);
    const pivot = new THREE.Group();
    const radius = 62 + (i % 4) * 8;
    const tilt = (i / 8) * Math.PI;
    pivot.rotation.z = tilt;
    pivot.rotation.x = (i % 3) * 0.4;
    chunk.position.set(radius, (i - 4) * 3.2, (i % 2 ? 8 : -6));
    chunk.scale.setScalar(3.2 + (i % 3));
    shell.position.copy(chunk.position);
    shell.scale.copy(chunk.scale);
    pivot.add(chunk, shell);
    debris.add(pivot);
  }

  const trailTex = radialTexture(["rgba(255,150,40,0.9)", "rgba(255,40,10,0)"]);
  const glitchTex = radialTexture(["rgba(120,255,220,0.8)", "rgba(0,0,0,0)"]);
  const trail = [];
  for (let i = 0; i < 16; i++) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: i % 5 === 0 ? glitchTex : trailTex,
      color: i % 5 === 0 ? 0x9dffee : 0xff5a20,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      fog: false,
    }));
    const s = 28 - i * 1.1;
    sprite.scale.set(s, s * 0.7, 1);
    sprite.userData.along = 58 + i * 11;
    sprite.userData.side = (i % 2 ? 1 : -1) * (4 + (i % 4) * 2);
    sprite.userData.glitch = i % 5 === 0;
    sprite.visible = vivid;
    sprite.frustumCulled = false;
    group.add(sprite);
    trail.push(sprite);
  }

  group.add(haze, glow, body, wire, debris);

  const away = new THREE.Vector3();
  let spin = 0;

  function layoutTrail() {
    away.set(-group.position.x, 0, -group.position.z);
    if (away.lengthSq() < 1) away.set(-1, 0, 0.2);
    away.normalize();
    const side = new THREE.Vector3(-away.z, 0, away.x);
    for (const sprite of trail) {
      sprite.position.copy(away).multiplyScalar(sprite.userData.along);
      sprite.position.addScaledVector(side, sprite.userData.side);
      sprite.position.y += sprite.userData.side * 0.35;
    }
  }

  function animate(dt) {
    spin += dt;
    fissure.uniforms.uTime.value = spin;
    body.rotation.y += dt * 0.12;
    body.rotation.x += dt * 0.04;
    wire.rotation.copy(body.rotation);
    debris.rotation.y -= dt * 0.28;
    debris.rotation.x = Math.sin(spin * 0.3) * 0.25;
    const pulse = 0.92 + 0.08 * Math.sin(spin * 1.4);
    const glowSize = (vivid ? 150 : 70) * pulse;
    glow.scale.set(glowSize, glowSize, 1);
    haze.scale.set(vivid ? 220 : 90, (vivid ? 140 : 60) + Math.sin(spin * 0.7) * 8, 1);
    haze.material.opacity = 0.08 + 0.04 * Math.sin(spin * 2.2);
    for (const sprite of trail) {
      const flick = sprite.userData.glitch
        ? (Math.sin(spin * 28 + sprite.userData.along) > 0.2 ? 0.85 : 0.15)
        : 0.35 + 0.4 * (0.5 + 0.5 * Math.sin(spin * 9 + sprite.userData.along));
      sprite.material.opacity = flick;
    }
    layoutTrail();
  }

  return {
    group,
    /**
     * Keep the mass far from the runner. `distance` is how far the dino has
     * run; the asteroid only creeps in across a long game.
     */
    follow(x, z, distance, dt, show, yaw = 0) {
      group.visible = !!show;
      if (!show) return;
      const dist = 175 - Math.min(20, (distance || 0) * 0.0025);
      const ahead = dist * 0.82;
      const lateral = dist * 0.42;
      const fx = Math.cos(yaw);
      const fz = Math.sin(yaw);
      group.position.set(x + fx * ahead + fz * lateral, 30, z + fz * ahead - fx * lateral);
      animate(dt);
    },
    /** Absolute placement for the intro, still far from the platform. */
    park(x, y, z, dt) {
      group.visible = true;
      group.position.set(x, y, z);
      animate(dt);
    },
    hide() {
      group.visible = false;
    },
  };
}

function craggyGeometry(radius, detail, rough) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * 12.1) * Math.sin(v.y * 9.3) * Math.sin(v.z * 10.7);
    v.multiplyScalar(1 + n * rough);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function radialTexture(stops) {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 32);
  stops.forEach((color, i) => g.addColorStop(i / (stops.length - 1), color));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
