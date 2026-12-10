import * as THREE from "three";
import { applyScreenTexture, cloneModel, loadModel, modelStatus } from "../assets.js?v=0e0cf5c";
import { createDino } from "../dino.js?v=0e0cf5c";
import { makeProp } from "../props.js?v=0e0cf5c";
import { createSkyThreat } from "../sky/asteroid.js?v=0e0cf5c";
import { DINO_FRAMES } from "../sprites.js?v=0e0cf5c";
import { introStory } from "../story/intro.js?v=0e0cf5c";
import { createSequencer, createTutorial, snapshotAt } from "../story/sequencer.js?v=0e0cf5c";
import { createScore } from "./music.js?v=0e0cf5c";

/**
 * Three.js adapter. It only displays snapshots from the sequencer.
 */
export function createCutscene({ renderer, isMuted, onCaption, onPrompt, onDone }) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x100e0c);
  scene.fog = new THREE.FogExp2(0x100e0c, 0.045);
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
    const digitalOn = snap.t >= introStory.beats.enter;
    room.group.visible = !digitalOn;
    digital.group.visible = digitalOn;
    scene.background.set(digitalOn ? 0x000000 : 0x100e0c);
    scene.fog.color.copy(scene.background);
    scene.fog.density = digitalOn ? 0.012 : 0.045;

    const cam = snap.camera;
    camera.position.set(cam.pos[0], cam.pos[1], cam.pos[2]);
    camera.lookAt(cam.look[0], cam.look[1], cam.look[2]);

    room.tick(snap.t);
    digital.tick(snap.t, camera, snap.bubbles, snap.virus);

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
      const snap = sequencer.update(dt);
      score.setBed(snap.bed);
      score.sync(snap.cues);
      score.update();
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
  group.add(new THREE.AmbientLight(0xffe2c4, 0.16));
  const fill = new THREE.DirectionalLight(0xfff0dd, 0.28);
  fill.position.set(3.2, 4.5, 2.4);
  group.add(fill);
  const lamp = new THREE.PointLight(0xffc48a, 2.2, 7, 2);
  lamp.position.set(-1.4, 2.3, 1.2);
  group.add(lamp);
  const screenLight = new THREE.PointLight(0xd7e4ff, 4, 4, 2);
  screenLight.position.set(0, 1.25, 0.55);
  group.add(screenLight);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 8),
    new THREE.MeshLambertMaterial({ color: 0x1c1814 }),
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
  crt.width = 960;
  crt.height = 540;
  const crtCtx = crt.getContext("2d");
  const crtTex = new THREE.CanvasTexture(crt);
  crtTex.colorSpace = THREE.SRGBColorSpace;
  crtTex.magFilter = THREE.NearestFilter;
  crtTex.minFilter = THREE.NearestFilter;
  crtTex.generateMipmaps = false;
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
    paintChromeRun(crtCtx, t);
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
  const virusLight = new THREE.PointLight(0x39ff6a, 0, 18, 2);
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
    group.add(dino.group);
    return { spec, dino, frameT: Math.random() * 2 };
  });

  const virus = new THREE.Group();
  const bodyMat = new THREE.MeshBasicMaterial({ color: 0x1fbf55 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xb6ff5a });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.46, 0), bodyMat);
  virus.add(core);
  const spikeDirs = [
    [1, 0.15, 0.1], [-1, 0.1, 0.15], [0.15, 1, 0.05], [0.05, -1, 0.15],
    [0.2, 0.15, 1], [-0.15, 0.25, -1], [0.7, 0.7, 0.2], [-0.65, 0.55, -0.25],
    [0.25, -0.55, 0.75], [-0.35, -0.45, 0.7], [0.85, -0.2, 0.45], [-0.2, 0.85, 0.45],
  ];
  const spikes = spikeDirs.map((d) => {
    const dir = new THREE.Vector3(d[0], d[1], d[2]).normalize();
    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.62, 5), bodyMat);
    spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    spike.position.copy(dir).multiplyScalar(0.58);
    virus.add(spike);
    return spike;
  });
  function oEye(x) {
    const eye = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 18), glowMat);
    eye.position.set(x, 0.1, 0.42);
    eye.name = x < 0 ? "Eye_R" : "Eye_L";
    return eye;
  }
  const eyeL = oEye(0.16);
  const eyeR = oEye(-0.16);
  virus.add(eyeL, eyeR);
  virus.position.set(0, 14, -8);
  group.add(virus);
  const trackedEyes = [eyeL, eyeR];
  const tintTargets = [];
  watchTint(core, "body", tintTargets);
  for (const spike of spikes) watchTint(spike, "body", tintTargets);
  watchTint(eyeL, "eye", tintTargets);
  watchTint(eyeR, "eye", tintTargets);
  const virusFallback = [core, ...spikes, eyeL, eyeR];
  loadModel("virus").then((gltf) => {
    const model = cloneModel(gltf);
    model.name = "virus-model";
    model.scale.setScalar(2.5);
    virus.add(model);
    model.traverse((obj) => {
      if (!obj.isMesh) return;
      const eye = obj.name === "Eye_L" || obj.name === "Eye_R";
      if (obj.material) obj.material = obj.material.clone();
      watchTint(obj, eye ? "eye" : "body", tintTargets);
      if (eye) trackedEyes.push(obj);
    });
    for (const piece of virusFallback) piece.visible = false;
    modelStatus.virus = "ready";
  }).catch((err) => {
    modelStatus.virus = "fallback";
    console.warn("Virus model unavailable, using the procedural virus.", err);
  });

  const cracks = new THREE.Group();
  const crackMat = new THREE.LineBasicMaterial({ color: 0x7dff6a });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(angle) * 4.2, (i % 2 ? -0.15 : 0.1), Math.sin(angle) * 3.2),
    ]);
    cracks.add(new THREE.Line(geo, crackMat));
  }
  cracks.position.set(0, 13.4, -8);
  cracks.scale.setScalar(0.02);
  group.add(cracks);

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

  const sky = createSkyThreat({ vivid: true });
  group.add(sky.group);

  function actorPoint(id) {
    const actor = actors.find((a) => a.spec.id === id);
    if (!actor) return new THREE.Vector3();
    return actor.dino.group.position.clone();
  }

  let lastT = 0;

  function poseVirus(t, mood) {
    const rest = mood?.rest || [0, 14, -1];
    const seen = mood?.seen || [0, 5.4, -1];
    const shown = mood && mood.id !== "hidden";
    const drop = shown ? (mood.id === "ominous" ? mood.u * mood.u * (3 - 2 * mood.u) : 1) : 0;
    const shake = shown ? (mood.shake || 0) : 0;
    virus.position.set(
      rest[0] + (seen[0] - rest[0]) * drop + (Math.random() - 0.5) * shake,
      rest[1] + (seen[1] - rest[1]) * drop + (Math.random() - 0.5) * shake * 0.55,
      rest[2] + (seen[2] - rest[2]) * drop,
    );
    virus.rotation.y = shown ? Math.sin(t * 0.55) * (mood.spin || 0) : 0;
    const beat = shown ? Math.sin(t * (mood.id === "angry" ? 24 : 2.2)) : 0;
    virus.scale.setScalar(1 + beat * (mood?.scalePulse || 0));
    const spread = shown ? (mood.id === "ominous" ? mood.u : 1) * (mood.cracks || 0) : 0;
    cracks.scale.setScalar(0.02 + spread * 1.4);
    cracks.position.set(virus.position.x, virus.position.y + 1.2, virus.position.z);
    const eye = mood?.eye || { intensity: 0, pulse: 0, squash: 1, slant: 0, flicker: false };
    paintVirus(tintTargets, mood?.tint, eye, t, virusLight, crackMat);
    for (const mesh of trackedEyes) morphEye(mesh, eye.squash ?? 1, eye.slant || 0);
  }

  function tick(t, cam, bubbles = [], mood = null) {
    const dt = Math.max(0, Math.min(0.05, t - (lastT || 0)));
    lastT = t;
    const beats = introStory.beats;
    const hangout = t >= beats.hangout && t < beats.panic;
    const panic = t >= beats.panic && t < beats.run;
    const running = t >= beats.run;
    const omen = t >= beats.omen;
    virusLight.intensity = omen ? (panic ? 22 : 6) : 0;
    const open = omen ? Math.min(2.4, (t - beats.omen) * 0.7) : 0;
    const showCeil = t < beats.asteroid;
    ceilL.visible = showCeil;
    ceilR.visible = showCeil;
    ceilL.position.x = -3.2 - open;
    ceilR.position.x = 3.2 + open;
    poseVirus(t, mood);

    for (const actor of actors) {
      const home = actor.spec.home;
      const style = actor.spec.style;
      actor.frameT += running || style === "play" ? 0.18 : 0.08;
      const line = bubbles.find((b) => b.speaker === actor.spec.id);
      const age = line ? line.age : -1;
      const talking = age >= 0;
      const playing = hangout && style === "play";
      const gasp = panic && talking && age < 0.22;
      const blink = (talking && age >= 0.22 && age < 0.4)
        || (hangout && Math.sin(t * 0.7 + home[0] * 3) > 0.92);
      const bob = talking
        ? Math.sin(age * 7) * 0.05
        : Math.sin(t * (playing ? 2.4 : 1.15) + home[2]) * (playing ? 0.05 : 0.03);
      const tilt = gasp ? -0.16 : Math.sin(t * 0.8 + home[0]) * (playing ? 0.06 : 0.03);
      const shiver = panic ? Math.sin(t * 28 + home[0]) * 0.045 : 0;
      let hop = 0;
      if (playing) hop = Math.abs(Math.sin(t * 3.1 + home[2])) * 0.16;
      else if (hangout && style === "hop") hop = Math.abs(Math.sin(t * 2.2 + home[0])) * 0.1;
      else if (talking && panic) hop = Math.abs(Math.sin(age * 9)) * 0.16;
      actor.dino.setFrame((running || playing || panic) && Math.floor(actor.frameT) % 2 ? "runB" : (running || playing || panic ? "runA" : "idle"));
      actor.dino.express({
        blink,
        widen: gasp || (hangout && talking && age < 0.25),
        tilt: tilt + shiver,
        bob,
        gasp: gasp ? 0.12 : 0,
        shiver: shiver * 0.5,
      });
      let x = home[0];
      let z = home[2];
      if (playing) {
        x += Math.sin(t * 0.7 + home[2]) * 0.35;
        z += Math.cos(t * 0.7) * 0.22;
      }
      if (running) x += (t - beats.run) * 6.2;
      actor.dino.group.position.set(x, hop, z);
      actor.dino.group.rotation.set(0, running ? 0 : Math.sin(t * 0.4 + home[0]) * 0.08, 0);
    }

    const showProps = t >= beats.asteroid;
    placed.forEach((mesh, i) => {
      mesh.visible = showProps;
      if (showProps) mesh.position.x = 7 + i * 1.4 + (t - beats.run) * (running ? 6.2 : 0);
    });

    if (t >= beats.asteroid) {
      const u = Math.min(1, (t - beats.asteroid) / 10);
      sky.park(46 - u * 4, 58 - u * 1.5, -186 + u * 6, dt);
    } else {
      sky.hide();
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

function watchTint(mesh, role, list) {
  if (!mesh?.material) return;
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!mat || mat.userData.tintRole) return;
  mat.userData.tintRole = role;
  mat.toneMapped = false;
  list.push(mat);
}

function paintVirus(materials, tint, eye, t, light, crackMat) {
  const body = tint || [0.1, 0.6, 0.18];
  const angry = (eye.squash ?? 1) < 0.75;
  const hot = angry ? [1, 0.34, 0.16] : [0.7, 1, 0.78];
  const pulse = eye.pulse ? 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 1.5)) : 1;
  const flicker = eye.flicker && Math.sin(t * 46) > 0.55 ? 0.45 : 1;
  const level = Math.max(0.04, (eye.intensity || 0) * pulse * flicker);
  for (const mat of materials) {
    const rgb = mat.userData.tintRole === "eye" ? hot : body;
    if (mat.emissive) {
      mat.emissive.setRGB(rgb[0], rgb[1], rgb[2]);
      mat.emissiveIntensity = mat.userData.tintRole === "eye" ? level : 0.55 + level * 0.25;
      if (mat.color) mat.color.setRGB(rgb[0] * 0.22, rgb[1] * 0.22, rgb[2] * 0.22);
    } else if (mat.color) {
      const glow = mat.userData.tintRole === "eye" ? Math.max(0.25, Math.min(1, level)) : 1;
      mat.color.setRGB(rgb[0] * glow, rgb[1] * glow, rgb[2] * glow);
    }
  }
  if (light) light.color.setRGB(body[0], body[1], body[2]);
  if (crackMat?.color) crackMat.color.setRGB(body[0], Math.min(1, body[1] + 0.25), body[2]);
}

/** Squash each O in its own geometry so the eyes frown toward center. No lids. */
function morphEye(mesh, squash, slant) {
  if (!mesh?.geometry) return;
  if (!mesh.geometry.userData.basePos) {
    mesh.geometry = mesh.geometry.clone();
    mesh.geometry.userData.basePos = new Float32Array(mesh.geometry.attributes.position.array);
  }
  const geo = mesh.geometry;
  const base = geo.userData.basePos;
  const attr = geo.attributes.position;
  const side = Math.sign(mesh.position.x) || (mesh.name === "Eye_R" ? -1 : 1);
  const ang = -side * slant;
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let i = 0; i < base.length; i += 3) {
    const x = base[i];
    const y = base[i + 1] * squash;
    const z = base[i + 2];
    attr.setXYZ(i / 3, x * c - y * s, x * s + y * c, z);
  }
  attr.needsUpdate = true;
}

const CACTUS_PX = [
  "  # #  ",
  "  # #  ",
  "#####  ",
  "  # #  ",
  "  # #  ",
  "  ###  ",
  "  #    ",
];

const CLOUD_PX = [
  "  ####  ",
  " ###### ",
  "########",
  " ###### ",
];

function paintChromeRun(ctx, t) {
  const w = 960;
  const h = 540;
  ctx.fillStyle = "#e7e7e7";
  ctx.fillRect(0, 0, w, h);
  const scroll = t * 150;
  for (let i = 0; i < 4; i++) {
    const x = wrapScroll(i * 300 - scroll * 0.35, w + 180);
    blitRows(ctx, CLOUD_PX, x, 64 + (i % 2) * 36, 7, "#d0d0d0");
  }
  const ground = 438;
  ctx.fillStyle = "#535353";
  ctx.fillRect(0, ground, w, 4);
  for (let i = 0; i < 16; i++) {
    const x = wrapScroll(i * 78 - scroll, w + 40);
    ctx.fillRect(x, ground + 12, 22, 4);
  }
  for (let i = 0; i < 3; i++) {
    const x = wrapScroll(220 + i * 360 - scroll, w + 220);
    blitRows(ctx, CACTUS_PX, x, ground - CACTUS_PX.length * 8, 8, "#3a3a3a");
  }
  const frame = Math.floor(t * 10) % 2 ? DINO_FRAMES.runB : DINO_FRAMES.runA;
  const scale = 5;
  drawMask(ctx, frame, 70, ground - frame.h * scale + 8, scale, "#3a3a3a", "#f7f7f7");
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
  const flick = 0.025 + 0.02 * (0.5 + 0.5 * Math.sin(t * 19));
  ctx.fillStyle = `rgba(255,255,255,${flick})`;
  ctx.fillRect(0, 0, w, h);
}

function wrapScroll(x, span) {
  return ((x % span) + span) % span - 40;
}

function blitRows(ctx, rows, x, y, scale, color) {
  ctx.fillStyle = color;
  rows.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      if (row[c] === "#") ctx.fillRect(x + c * scale, y + r * scale, scale, scale);
    }
  });
}

function drawMask(ctx, frame, x, y, scale, color, eye) {
  ctx.fillStyle = color;
  frame.rows.forEach((hex, row) => {
    if (!hex || hex === "0") return;
    const bits = BigInt(`0x${hex}`).toString(2).padStart(hex.length * 4, "0");
    const n = Math.min(bits.length, frame.w);
    for (let col = 0; col < n; col++) {
      if (bits[col] === "1") ctx.fillRect(x + col * scale, y + row * scale, scale, scale);
    }
  });
  if (!eye || !frame.eyes) return;
  ctx.fillStyle = eye;
  for (const [ex, ey] of frame.eyes) ctx.fillRect(x + ex * scale, y + ey * scale, scale, scale);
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
  ctx.fillStyle = bubble.glitch ? "rgba(36,4,6,0.92)" : "rgba(0,0,0,0.82)";
  roundRect(ctx, 8, 18, 496, 112, 12);
  ctx.fill();
  ctx.strokeStyle = bubble.glitch ? "#ff5a3a" : "#ffffff";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = bubble.glitch ? "#ffe0d4" : "#ffffff";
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
