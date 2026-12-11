import * as THREE from "three";
import {
  CELL,
  DEMO_CELLS,
  LEVEL_H,
  LEVEL_NAMES,
  LEVELS,
  PROP_IDS,
  PTERO_ALTITUDE,
  TRACK_CELLS_X,
  TRACK_LENGTH,
  TRACK_Z,
} from "./config.js?v=4995211";
import { makeProp } from "./props.js?v=4995211";
import { loadWorld, saveWorld } from "./storage.js?v=4995211";

const Z_MIN = TRACK_Z[0];
const Z_MAX = TRACK_Z[TRACK_Z.length - 1];

function cellKey(x, y, z) {
  return `${x},${y},${z}`;
}

/**
 * Grid editor. Cells are the saved world; Play hands them to the runner.
 * Props stay one-per-cell so the format is easy to extend.
 */
export function createBuild({ scene, canvas, audio, onToast, onChange, getPose }) {
  const root = new THREE.Group();
  root.name = "editor";
  root.visible = false;
  scene.add(root);

  const grid = buildGrid();
  root.add(grid);

  const planeMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    colorWrite: false,
    depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(TRACK_LENGTH + 4, CELL * 6), planeMat);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(TRACK_LENGTH / 2, 0, 0);
  plane.name = "pick-floor";
  root.add(plane);

  const ghost = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(CELL * 0.92, 0.9, CELL * 0.92)),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }),
  );
  ghost.visible = false;
  ghost.raycast = () => {};
  root.add(ghost);

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const cells = new Map();
  let dirty = false;

  let active = false;
  let tool = "cactus";
  let level = 0;
  let focusX = 18;
  let zoom = 0;
  let dragging = false;
  let moved = false;
  let px = 0;
  let py = 0;
  let hover = null;

  function emit() {
    onChange?.({
      count: cells.size,
      level,
      levelName: LEVEL_NAMES[level],
      tool,
      focusX,
    });
  }

  function clearMeshes() {
    for (const entry of cells.values()) root.remove(entry.mesh);
    cells.clear();
  }

  function addCell(c, quiet) {
    if (!validCell(c)) return;
    const k = cellKey(c.x, c.y, c.z);
    if (cells.has(k)) root.remove(cells.get(k).mesh);
    const mesh = makeProp(c.t);
    if (!mesh) return;
    const y = c.t === "ptero" ? (PTERO_ALTITUDE[c.y] ?? PTERO_ALTITUDE[0]) : c.y * LEVEL_H;
    mesh.position.set((c.x + 0.5) * CELL, y, c.z * CELL);
    mesh.userData.cell = { x: c.x, y: c.y, z: c.z, t: c.t };
    root.add(mesh);
    cells.set(k, { ...c, mesh });
    if (!quiet) {
      dirty = true;
      audio.place();
      emit();
    }
  }

  function removeAt(x, y, z, quiet) {
    const k = cellKey(x, y, z);
    const entry = cells.get(k);
    if (!entry) return false;
    root.remove(entry.mesh);
    cells.delete(k);
    if (!quiet) {
      dirty = true;
      audio.remove();
      emit();
    }
    return true;
  }

  function setWorld(list, quiet) {
    clearMeshes();
    for (const c of list) addCell(c, true);
    if (!quiet) emit();
  }

  function loadSavedOrDemo() {
    const saved = loadWorld(validCell);
    if (saved) {
      setWorld(saved, true);
      onToast?.(saved.length ? "TRACK LOADED" : "EMPTY TRACK");
    } else {
      setWorld(DEMO_CELLS, true);
      onToast?.("DEMO TRACK");
    }
    dirty = false;
    emit();
  }

  function save() {
    const list = snapshot();
    const ok = saveWorld(list);
    if (ok) dirty = false;
    onToast?.(ok ? "SAVED" : "SAVE FAILED");
    return ok;
  }

  function saveIfDirty() {
    if (!dirty) return true;
    return save();
  }

  function snapshot() {
    return [...cells.values()].map(({ x, y, z, t }) => ({ x, y, z, t }));
  }

  function pick(event) {
    const rect = canvas.getBoundingClientRect();
    pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, event.camera);
    const hits = raycaster.intersectObjects(root.children, true);
    let floorPoint = null;
    let prop = null;
    for (const hit of hits) {
      if (hit.object === ghost) continue;
      let node = hit.object;
      let cell = null;
      while (node) {
        if (node.userData?.cell) cell = node.userData.cell;
        node = node.parent;
      }
      if (cell && !prop) prop = { cell, point: hit.point };
      if (hit.object === plane || hit.object.parent === plane) floorPoint = hit.point;
      if (hit.object.name === "pick-floor") floorPoint = hit.point;
    }
    return { prop, floorPoint };
  }

  function cellFromPoint(point) {
    const ix = Math.floor(point.x / CELL);
    const iz = Math.round(point.z / CELL);
    if (ix < 0 || ix >= TRACK_CELLS_X || iz < Z_MIN || iz > Z_MAX) return null;
    return { x: ix, z: iz };
  }

  function updateGhost() {
    if (!active || !hover) {
      ghost.visible = false;
      return;
    }
    ghost.visible = true;
    ghost.position.set((hover.x + 0.5) * CELL, level * LEVEL_H + 0.45, hover.z * CELL);
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (!active || event.button > 2) return;
    dragging = true;
    moved = false;
    px = event.clientX;
    py = event.clientY;
    event.pickButton = event.button;
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!active) return;
    if (dragging) {
      const dx = event.clientX - px;
      const dy = event.clientY - py;
      if (Math.hypot(dx, dy) > 5) moved = true;
      if (moved) {
        focusX = THREE.MathUtils.clamp(focusX - dx * 0.035 * (1 + zoom * 0.04), 6, TRACK_LENGTH - 6);
        zoom = THREE.MathUtils.clamp(zoom + dy * 0.01, -3, 16);
        px = event.clientX;
        py = event.clientY;
      }
    }
    event.camera = event.camera || null;
  });

  // The game loop supplies the camera and calls hoverFromEvent / click.
  let lastEvent = null;
  canvas.addEventListener("pointermove", (event) => {
    lastEvent = event;
  });
  canvas.addEventListener("pointerdown", (event) => {
    lastEvent = event;
  });

  let clickButton = 0;
  canvas.addEventListener("pointerup", (event) => {
    if (!active || !dragging) return;
    dragging = false;
    if (moved) return;
    clickButton = event.button;
    const cam = canvas.userData.camera;
    if (!cam) return;
    const found = pick({ clientX: event.clientX, clientY: event.clientY, camera: cam });
    applyClick(found, clickButton);
  });

  function applyClick(found, button) {
    if (button === 2 || tool === "erase") {
      if (found.prop) removeAt(found.prop.cell.x, found.prop.cell.y, found.prop.cell.z);
      else if (found.floorPoint) {
        const c = cellFromPoint(found.floorPoint);
        if (c) removeAt(c.x, level, c.z);
      }
      return;
    }
    if (found.prop) {
      const aboveY = found.prop.cell.y + 1;
      if (aboveY < LEVELS && !cells.has(cellKey(found.prop.cell.x, aboveY, found.prop.cell.z))) {
        addCell({ x: found.prop.cell.x, y: aboveY, z: found.prop.cell.z, t: tool });
      } else {
        addCell({ x: found.prop.cell.x, y: found.prop.cell.y, z: found.prop.cell.z, t: tool });
      }
      return;
    }
    if (found.floorPoint) {
      const c = cellFromPoint(found.floorPoint);
      if (c) addCell({ x: c.x, y: level, z: c.z, t: tool });
    }
  }

  canvas.addEventListener("contextmenu", (event) => {
    if (active) event.preventDefault();
  });

  canvas.addEventListener("wheel", (event) => {
    if (!active) return;
    event.preventDefault();
    zoom = THREE.MathUtils.clamp(zoom + Math.sign(event.deltaY) * 0.8, -3, 16);
  }, { passive: false });

  function refreshHover(camera) {
    if (!active || !lastEvent || dragging) {
      if (!active) ghost.visible = false;
      return;
    }
    const found = pick({ clientX: lastEvent.clientX, clientY: lastEvent.clientY, camera });
    if (found.prop) hover = { x: found.prop.cell.x, z: found.prop.cell.z };
    else if (found.floorPoint) hover = cellFromPoint(found.floorPoint);
    else hover = null;
    updateGhost();
  }

  function cameraWish() {
    return {
      pos: new THREE.Vector3(focusX - 7.5, 7.4 + zoom * 0.35, 13.5 + zoom),
      look: new THREE.Vector3(focusX + 3.2, 0.4, 0),
    };
  }

  function setTool(id) {
    if (id !== "erase" && !PROP_IDS.has(id)) return;
    tool = id;
    emit();
  }

  function nudgeHeight(dir) {
    level = THREE.MathUtils.clamp(level + dir, 0, LEVELS - 1);
    updateGhost();
    emit();
  }

  function nudgeFocus(dir) {
    focusX = THREE.MathUtils.clamp(focusX + dir * 4, 6, TRACK_LENGTH - 6);
  }

  /** Grid cell in front of the dino, along its heading, at the editor focus distance. */
  function cellAheadOfDino() {
    const pose = getPose?.() || { x: 0, z: 0, yaw: 0 };
    const along = Math.max(CELL, focusX);
    const wx = pose.x + Math.cos(pose.yaw) * along;
    const wz = pose.z + Math.sin(pose.yaw) * along;
    return {
      x: Math.max(0, Math.min(TRACK_CELLS_X - 1, Math.floor(wx / CELL))),
      z: Math.max(Z_MIN, Math.min(Z_MAX, Math.round(wz / CELL))),
    };
  }

  function setActive(on) {
    active = on;
    root.visible = on;
    ghost.visible = false;
    if (on) emit();
  }

  return {
    setActive,
    setTool,
    nudgeHeight,
    nudgeFocus,
    loadSavedOrDemo,
    save,
    snapshot,
    placeHere() {
      const spot = hover || cellAheadOfDino();
      hover = spot;
      updateGhost();
      const type = tool === "erase" ? "cactus" : tool;
      addCell({ x: spot.x, y: level, z: spot.z, t: type });
    },
    eraseHere() {
      const spot = hover || cellAheadOfDino();
      hover = spot;
      updateGhost();
      removeAt(spot.x, level, spot.z);
    },
    clearWorld() {
    clearMeshes();
    dirty = true;
    emit();
    onToast?.("CLEARED");
  },
    saveIfDirty,
    refreshHover,
    cameraWish,
    get tool() { return tool; },
    get level() { return level; },
    get focusX() { return focusX; },
    get zoom() { return zoom; },
  };
}

export function validCell(c) {
  return !!c
    && PROP_IDS.has(c.t)
    && Number.isInteger(c.x) && c.x >= 0 && c.x < TRACK_CELLS_X
    && Number.isInteger(c.y) && c.y >= 0 && c.y < LEVELS
    && Number.isInteger(c.z) && TRACK_Z.includes(c.z);
}

function buildGrid() {
  const y = 0.03;
  const x1 = TRACK_LENGTH;
  const zLines = [];
  for (let i = -2; i <= 3; i++) zLines.push((i - 0.5) * CELL);
  const pts = [];
  for (let i = 0; i <= TRACK_CELLS_X; i++) {
    const x = i * CELL;
    pts.push(x, y, zLines[0], x, y, zLines[zLines.length - 1]);
  }
  for (const z of zLines) pts.push(0, y, z, x1, y, z);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
  const lines = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 }),
  );
  lines.raycast = () => {};
  return lines;
}
