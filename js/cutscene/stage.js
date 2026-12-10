import * as THREE from "three";
import { applyScreenTexture, cloneModel, loadModel, modelStatus } from "../assets.js";
import { createDino } from "../dino.js";
import { makeProp } from "../props.js";
import { introStory } from "../story/intro.js";
import { createSequencer, createTutorial, snapshotAt } from "../story/sequencer.js";
import { createScore } from "./music.js";

const REX = [
  "..######",
  "..#######",
  "..##..###",
  "######..",
  ".####...",
  "..##.#..",
  "..#..#..",
];

/**
 * Three.js adapter. It only displays snapshots from the sequencer.
 */
export function createCutscene({ renderer, isMuted, onCaption, onPrompt, onDone }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x14110e);
  scene.fog = new THREE.FogExp2(0x14110e, 0.08);
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 200);

  const room = buildRoom();
  const digital = buildDigital();
  scene.add(room.group, digital.group);

  const score = createScore(introStory.audio, { isMuted });
  const sequencer = createSequencer(introStory, {
    onDone() {
      score.stop();
      onDone?.();
    },
  });
  const tutorial = createTutorial(introStory.tutorial, {
    onPrompt(text) {
      onPrompt?.(text || "");
    },
  });

  let playing = false;
  let tutoring = false;
  const bubbleCache = new Map();

  function resize(w, h) {
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
  }

  function showBubble(bubble, anchor) {
    let sprite = bubbleCache.get(bubble.id);
    if (!sprite) {
      sprite = makeBubble();
      bubbleCache.set(bubble.id, sprite);
      scene.add(sprite);
    }
    paintBubble(sprite, bubble);
    const p = anchor || new THREE.Vector3();
    sprite.position.set(p.x, p.y + 3.3, p.z);
    sprite.visible = true;
  }

  function apply(snap) {
    const digitalOn = snap.t >= 12.6;
    room.group.visible = !digitalOn;
    digital.group.visible = digitalOn;
    scene.background.set(digitalOn ? 0x000000 : 0x14110e);
    scene.fog.color.copy(scene.background);
    scene.fog.density = digitalOn ? 0.028 : 0.08;

    const cam = snap.camera;
    camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);

    room.tick(snap.t);
    digital.tick(snap.t, camera);

    const live = new Set(snap.bubbles.map((b) => b.id));
    for (const [id, sprite] of bubbleCache) {
      if (!live.has(id)) sprite.visible = false;
    }
    for (const bubble of snap.bubbles) {
      const anchor = bubble.speaker === "virus" ? digital.virusPoint() : digital.actorPoint(bubble.speaker);
      showBubble(bubble, anchor);
    }
    onCaption?.(snap.caption || "", snap.phase);
  }

  function render() {
    renderer.render(scene, camera);
  }

  return {
    resize,
    start() {
      playing = true;
      tutoring = false;
      sequencer.start();
      score.start();
      apply(snapshotAt(introStory, 0));
    },
    update(dt) {
      if (!playing) return null;
      score.update();
      const snap = sequencer.update(dt);
      apply(snap);
      return snap;
    },
    seek(t) {
      const snap = sequencer.seek(t);
      apply(snap);
      return snap;
    },
    skip() {
      if (!playing) return;
      playing = false;
      score.stop();
      sequencer.skip();
    },
    stop() {
      playing = false;
      score.stop();
      for (const sprite of bubbleCache.values()) sprite.visible = false;
    },
    render,
    beginTutorial() {
      tutoring = true;
      tutorial.start();
    },
    updateTutorial(dt, input) {
      if (!tutoring) return;
      tutorial.update(dt, input);
    },
    skipTutorial() {
      if (!tutoring) return;
      tutorial.skip();
      tutoring = false;
    },
    get playing() {
      return playing;
    },
    snapshot() {
      return snapshotAt(introStory, sequencer.time);
    },
  };
}

function buildRoom() {
  const group = new THREE.Group();
  group.name = "intro-room";
  group.add(new THREE.AmbientLight(0xffe2c4, 0.45));
  const fill = new THREE.DirectionalLight(0xfff0dd, 0.9);
  fill.position.set(3.2, 4.5, 2.4);
  group.add(fill);
  const lamp = new THREE.PointLight(0xffc48a, 6, 9, 2);
  lamp.position.set(-1.4, 2.3, 1.2);
  group.add(lamp);
  const screenLight = new THREE.PointLight(0xd7e4ff, 4, 4, 2);
  screenLight.position.set(0, 1.25, 0.55);
  group.add(screenLight);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshLambertMaterial({ color: 0x2a241e }),
  );
  wall.position.set(0, 2.2, -1.6);
  group.add(wall);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 10),
    new THREE.MeshLambertMaterial({ color: 0x3a322b }),
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const fallback = new THREE.Group();
  fallback.name = "procedural-desk";
  group.add(fallback);

  const deskMat = new THREE.MeshLambertMaterial({ color: 0x6d533f });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1.55), deskMat);
  desk.position.set(0, 0.78, 0.35);
  fallback.add(desk);
  const legGeo = new THREE.BoxGeometry(0.1, 0.72, 0.1);
  for (const [x, z] of [[-1.5, -0.3], [1.5, -0.3], [-1.5, 0.95], [1.5, 0.95]]) {
    const leg = new THREE.Mesh(legGeo, deskMat);
    leg.position.set(x, 0.36, z);
    fallback.add(leg);
  }
  const stain = new THREE.Mesh(
    new THREE.CircleGeometry(0.16, 18),
    new THREE.MeshLambertMaterial({ color: 0x4a3428 }),
  );
  stain.rotation.x = -Math.PI / 2;
  stain.position.set(1.15, 0.85, 0.55);
  fallback.add(stain);

  const beige = new THREE.MeshLambertMaterial({ color: 0xc8b79a });
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.02, 0.78), beige);
  bezel.position.set(0, 1.48, -0.05);
  fallback.add(bezel);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.28), beige);
  neck.position.set(0, 0.95, 0.05);
  fallback.add(neck);

  const crt = document.createElement("canvas");
  crt.width = 320;
  crt.height = 200;
  const crtCtx = crt.getContext("2d");
  const crtTex = new THREE.CanvasTexture(crt);
  crtTex.colorSpace = THREE.SRGBColorSpace;
  crtTex.magFilter = THREE.NearestFilter;
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.96, 0.7),
    new THREE.MeshBasicMaterial({ map: crtTex }),
  );
  screen.position.set(0, 1.52, 0.35);
  fallback.add(screen);

  const keys = new THREE.Group();
  const keyMat = new THREE.MeshLambertMaterial({ color: 0xddd4c6 });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 0.46), beige);
  base.position.set(0, 0.88, 0.72);
  keys.add(base);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 12; col++) {
      const key = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.035, 0.07), keyMat);
      key.position.set(-0.52 + col * 0.095, 0.93, 0.58 + row * 0.1);
      keys.add(key);
    }
  }
  fallback.add(keys);

  const mug = new THREE.Group();
  const cup = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.07, 0.16, 16),
    new THREE.MeshLambertMaterial({ color: 0xe7e1d6 }),
  );
  cup.position.y = 0.08;
  const coffee = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.02, 12),
    new THREE.MeshLambertMaterial({ color: 0x3b2416 }),
  );
  coffee.position.y = 0.15;
  const handle = new THREE.Mesh(
    new THREE.TorusGeometry(0.045, 0.012, 8, 14),
    new THREE.MeshLambertMaterial({ color: 0xe7e1d6 }),
  );
  handle.position.set(0.09, 0.08, 0);
  mug.add(cup, coffee, handle);
  mug.position.set(-1.25, 0.84, 0.45);
  fallback.add(mug);

  const webPts = [];
  const corner = new THREE.Vector3(1.7, 2.6, -1.5);
  for (let i = 0; i < 6; i++) {
    const end = new THREE.Vector3(1.15 + i * 0.12, 2.15 - i * 0.18, -1.45);
    webPts.push(corner.x, corner.y, corner.z, end.x, end.y, end.z);
  }
  const web = new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(webPts, 3)),
    new THREE.LineBasicMaterial({ color: 0xd9d3c8, transparent: true, opacity: 0.45 }),
  );
  fallback.add(web);

  loadModel("computer").then((gltf) => {
    const model = cloneModel(gltf);
    model.name = "vintage-computer";
    group.add(model);
    if (applyScreenTexture(model, crtTex)) {
      fallback.visible = false;
      modelStatus.computer = "ready";
    } else {
      modelStatus.computer = "no-screen";
    }
  }).catch((err) => {
    modelStatus.computer = "fallback";
    console.warn("Vintage computer unavailable, using the procedural desk.", err);
  });

  function drawCrt(t) {
    const ctx = crtCtx;
    ctx.fillStyle = "#071018";
    ctx.fillRect(0, 0, 320, 200);
    ctx.fillStyle = "#d5dde6";
    const herd = 3;
    for (let i = 0; i < herd; i++) {
      const x0 = ((t * 46 + i * 110) % 380) - 40;
      const y0 = 78 + i * 8;
      for (let row = 0; row < REX.length; row++) {
        const bits = REX[row];
        for (let col = 0; col < bits.length; col++) {
          if (bits[col] === "#") ctx.fillRect(x0 + col * 4, y0 + row * 4, 4, 4);
        }
      }
    }
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    for (let y = 0; y < 200; y += 3) ctx.fillRect(0, y, 320, 1);
    crtTex.needsUpdate = true;
  }

  return {
    group,
    tick(t) {
      drawCrt(t);
      mug.rotation.z = Math.sin(t * 0.6) * 0.01;
    },
  };
}

function buildDigital() {
  const group = new THREE.Group();
  group.name = "intro-digital";
  group.visible = false;
  group.add(new THREE.AmbientLight(0xffffff, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(-4, 10, 6);
  group.add(key);
  const virusLight = new THREE.PointLight(0xff2d8a, 0, 18, 2);
  virusLight.position.set(0, 8, 0);
  group.add(virusLight);

  const floorMat = new THREE.ShaderMaterial({
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      varying vec3 vW;
      void main() {
        vec2 p = vW.xz;
        vec2 f = abs(fract(p - 0.5) - 0.5);
        vec2 fw = max(fwidth(p), vec2(0.0001));
        float minor = 1.0 - min(min(f.x / fw.x, f.y / fw.y), 1.0);
        vec2 m = p / 4.0;
        vec2 mf = abs(fract(m - 0.5) - 0.5);
        vec2 mfw = max(fwidth(m), vec2(0.0001));
        float major = 1.0 - min(min(mf.x / mfw.x, mf.y / mfw.y), 1.0);
        float dist = length(p);
        float fade = smoothstep(70.0, 8.0, dist);
        gl_FragColor = vec4(vec3(minor * 0.28 + major * 0.9) * fade, 1.0);
      }
    `,
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.02;
  group.add(floor);

  const ceilMat = new THREE.MeshBasicMaterial({ color: 0x101018, side: THREE.DoubleSide });
  const ceilL = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 8), ceilMat);
  const ceilR = new THREE.Mesh(new THREE.BoxGeometry(6, 0.18, 8), ceilMat);
  ceilL.position.set(-3.2, 9.2, -1);
  ceilR.position.set(3.2, 9.2, -1);
  group.add(ceilL, ceilR);

  const actors = introStory.actors.map((spec) => {
    const dino = createDino();
    dino.group.position.set(spec.home[0], spec.home[1], spec.home[2]);
    const armMat = new THREE.MeshLambertMaterial({ color: 0x535353 });
    const arms = [-0.28, 0.28].map((z) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.12, 0.12), armMat);
      arm.position.set(1.55, 1.45, z);
      arm.geometry.translate(0.2, 0, 0);
      dino.group.add(arm);
      return arm;
    });
    group.add(dino.group);
    return { spec, dino, arms, frameT: Math.random() * 2 };
  });

  const virus = new THREE.Group();
  const virusMat = new THREE.MeshBasicMaterial({ color: 0xff2a86 });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 0), virusMat);
  virus.add(core);
  const shards = [];
  for (let i = 0; i < 8; i++) {
    const shard = new THREE.Mesh(
      new THREE.BoxGeometry(0.25 + (i % 3) * 0.12, 0.18 + (i % 2) * 0.2, 0.22),
      virusMat,
    );
    shard.userData.spin = 0.6 + i * 0.15;
    shard.position.set(Math.cos(i) * 0.9, Math.sin(i * 1.7) * 0.45, Math.sin(i) * 0.9);
    virus.add(shard);
    shards.push(shard);
  }
  virus.position.set(0, 14, -1);
  group.add(virus);
  const virusFallback = [core, ...shards];
  loadModel("virus").then((gltf) => {
    const model = cloneModel(gltf);
    model.name = "virus-model";
    model.scale.setScalar(1.7);
    virus.add(model);
    for (const piece of virusFallback) piece.visible = false;
    modelStatus.virus = "ready";
  }).catch((err) => {
    modelStatus.virus = "fallback";
    console.warn("Virus model unavailable, using the procedural virus.", err);
  });

  const placed = [];
  for (const spec of [
    ["cactus", 7, 0, 1.2],
    ["wide", 10, 0, -1.4],
    ["large", 8.5, 0, -0.2],
    ["rock", 6.2, 0, 2.2],
  ]) {
    const mesh = makeProp(spec[0]);
    if (!mesh) continue;
    mesh.position.set(spec[1], spec[2], spec[3]);
    mesh.visible = false;
    group.add(mesh);
    placed.push(mesh);
  }

  const asteroid = new THREE.Mesh(
    new THREE.DodecahedronGeometry(2.2, 0),
    new THREE.MeshLambertMaterial({ color: 0x6a5a55 }),
  );
  asteroid.visible = false;
  group.add(asteroid);

  function actorPoint(id) {
    const actor = actors.find((a) => a.spec.id === id);
    if (!actor) return new THREE.Vector3();
    return actor.dino.group.position.clone();
  }

  let lastT = 0;
  function tick(t, cam) {
    const dt = Math.max(0, Math.min(0.05, t - (lastT ?? t)));
    lastT = t;
    const panic = t >= 17;
    const running = t >= 23.2;
    virusLight.intensity = panic ? 18 : 0;
    const open = panic ? Math.min(3.2, (t - 17) * 1.6) : 0;
    ceilL.position.x = -3.2 - open;
    ceilR.position.x = 3.2 + open;
    if (panic) {
      const drop = Math.min(1, (t - 17) / 1.4);
      virus.position.y = 14 - drop * 8.5;
      virus.position.x = Math.sin(t * 3) * 0.35;
      core.rotation.y += 0.08;
      core.rotation.x += 0.05;
      shards.forEach((shard, i) => {
        shard.rotation.x += 0.04 * shard.userData.spin;
        shard.rotation.z += 0.03;
        shard.position.y = Math.sin(t * 6 + i) * 0.25;
      });
    } else {
      virus.position.y = 14;
    }

    for (const actor of actors) {
      const home = actor.spec.home;
      const local = Math.max(0, t - 17);
      actor.frameT += 0.16;
      actor.dino.update?.(dt);
      actor.dino.setFrame(running || panic ? "runA" : "idle");
      let x = home[0];
      let y = 0;
      let z = home[2];
      let yaw = 0;
      if (running) {
        x += (t - 23.2) * 7;
      } else if (panic) {
        if (actor.spec.style === "jump") y = Math.abs(Math.sin(local * 7)) * 1.35;
        if (actor.spec.style === "spin") yaw = local * 4.5;
        if (actor.spec.style === "flail") {
          yaw = Math.sin(local * 10) * 0.6;
          actor.dino.group.rotation.z = Math.sin(local * 16) * 0.35;
          const armL = actor.dino.group.getObjectByName("Arm_L");
          const armR = actor.dino.group.getObjectByName("Arm_R");
          if (armL && armR) {
            armL.rotation.x = Math.sin(local * 18) * 1.1;
            armR.rotation.x = Math.sin(local * 18 + 1.4) * 1.1;
          } else {
            actor.arms.forEach((arm, i) => {
              arm.rotation.z = Math.sin(local * 18 + i * 2) * 1.3;
            });
          }
        } else {
          actor.dino.group.rotation.z = 0;
          actor.arms.forEach((arm) => { arm.rotation.z = 0; });
        }
        if (actor.spec.style === "bump") x += Math.sin(local * 8) * 0.95;
        if (actor.spec.style === "circle") {
          x += Math.cos(local * 2.4) * 1.5;
          z += Math.sin(local * 2.4) * 1.5;
          yaw = -local * 2.4 + Math.PI / 2;
        }
      }
      actor.dino.group.position.set(x, y, z);
      if (actor.spec.style !== "flail" || !panic) actor.dino.group.rotation.z = 0;
      actor.dino.group.rotation.y = yaw;
    }

    const showProps = t >= 18.5;
    placed.forEach((mesh) => { mesh.visible = showProps; });

    if (t >= 22) {
      const u = Math.min(1, (t - 22) / 3.2);
      asteroid.visible = true;
      asteroid.position.set(
        10 - u * 14,
        16 - u * 15,
        -12 + u * 10,
      );
      asteroid.rotation.x += 0.04;
      asteroid.rotation.y += 0.03;
    } else {
      asteroid.visible = false;
    }
    void cam;
  }

  return {
    group,
    tick,
    actorPoint,
    virusPoint() {
      return virus.position.clone();
    },
  };
}

function makeBubble() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.6, 1.45, 1);
  sprite.userData.canvas = canvas;
  sprite.userData.tex = tex;
  return sprite;
}

function paintBubble(sprite, bubble) {
  const canvas = sprite.userData.canvas;
  const ctx = canvas.getContext("2d");
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = bubble.glitch ? "rgba(40,0,24,0.92)" : "rgba(0,0,0,0.82)";
  roundRect(ctx, 8, 18, 496, 112, 12);
  ctx.fill();
  ctx.strokeStyle = bubble.glitch ? "#ff4d9a" : "#ffffff";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = bubble.glitch ? "#ffd0e6" : "#ffffff";
  ctx.font = "28px 'Press Start 2P', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let text = bubble.text;
  if (bubble.glitch) {
    const glyphs = "█▓▒#@%&";
    const chars = text.split("");
    const flips = 1 + Math.floor(bubble.age * 7) % 3;
    for (let i = 0; i < flips; i++) {
      const at = Math.floor(Math.abs(Math.sin(bubble.age * 13 + i * 4)) * chars.length);
      if (chars[at] && chars[at] !== " ") chars[at] = glyphs[at % glyphs.length];
    }
    text = chars.join("");
  }
  wrapText(ctx, text, canvas.width / 2, canvas.height / 2, 460, 34);
  sprite.userData.tex.needsUpdate = true;
  sprite.scale.set(bubble.glitch ? 6.4 : 4.4, bubble.glitch ? 1.7 : 1.35, 1);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxW, lineH) {
  const words = text.split(" ");
  const lines = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxW && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  const start = y - ((lines.length - 1) * lineH) / 2;
  lines.forEach((row, i) => ctx.fillText(row, x, start + i * lineH));
}
