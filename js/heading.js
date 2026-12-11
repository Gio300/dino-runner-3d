/**
 * Grid heading, with no renderer.
 * Facing 0 runs toward world +X. Each step up is a left turn.
 * Three.js positive yaw aims local +X toward -Z, so the mesh yaw is the
 * negation of this logical yaw. Using the same sign for both made odd
 * turns run backwards.
 */

export function wrapFacing(n) {
  return ((n % 4) + 4) % 4;
}

/** Exact unit XZ. Index 0 is +X, then +Z, -X, -Z. */
export function forward(facing) {
  switch (wrapFacing(facing)) {
    case 0: return [1, 0];
    case 1: return [0, 1];
    case 2: return [-1, 0];
    default: return [0, -1];
  }
}

export function logicalYaw(facing) {
  return wrapFacing(facing) * (Math.PI / 2);
}

/** rotation.y that points the nose (local +X) along forward(facing). */
export function meshYawFromLogical(logical) {
  return -logical;
}

export function facingFromLogical(yaw) {
  const n = Math.round(yaw / (Math.PI / 2));
  return wrapFacing(n);
}
