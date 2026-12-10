import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { BUILD } from "./version.js?v=0e0cf5c";

/** Relative to the page so the site still works under /dino-runner-3d/. */
function asset(path) {
  return `${path}?v=${BUILD}`;
}

export const MODEL_URLS = {
  computer: asset("assets/models/vintage_computer.glb"),
  virus: asset("assets/models/virus.glb"),
};

export const modelStatus = {
  computer: "pending",
  virus: "pending",
};

const manager = new THREE.LoadingManager();
manager.onError = () => {};
const loader = new GLTFLoader(manager);
const cache = new Map();

export function loadGltf(url) {
  if (!cache.has(url)) {
    cache.set(url, new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    }));
  }
  return cache.get(url);
}

export function loadModel(name) {
  return loadGltf(MODEL_URLS[name]);
}

/** Clone a loaded scene so each actor can animate on its own. */
export function cloneModel(gltf) {
  return cloneSkinned(gltf.scene);
}

/**
 * Paint the CRT canvas onto the mesh and material both named Screen.
 * glTF UVs need flipY off.
 */
export function applyScreenTexture(root, texture) {
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  let applied = false;
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    mats.forEach((mat, index) => {
      if (!mat) return;
      const named = obj.name === "Screen" || mat.name === "Screen";
      if (!named) return;
      mat.map = texture;
      mat.emissiveMap = texture;
      if (mat.color) mat.color.set(0x000000);
      if (mat.emissive) mat.emissive.set(0xffffff);
      if ("emissiveIntensity" in mat) mat.emissiveIntensity = 1;
      mat.toneMapped = false;
      mat.needsUpdate = true;
      if (Array.isArray(obj.material)) obj.material[index] = mat;
      applied = true;
    });
  });
  return applied;
}
