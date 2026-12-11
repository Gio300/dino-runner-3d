import { FLIP, HEALTH, PHYSICS, STAMINA } from "./config.js?v=39e4784";

/** Health, jump stamina, and the one air flip. No rendering. */
export function freshVitals() {
  return {
    health: HEALTH.max,
    invuln: 0,
    regenWait: 0,
    regenAcc: 0,
    stamina: STAMINA.max,
    doubleUsed: false,
    flip: 0,
    power: 0,
  };
}

export function tickVitals(v, dt, onGround) {
  if (v.invuln > 0) v.invuln = Math.max(0, v.invuln - dt);
  if (v.power > 0) v.power = Math.max(0, v.power - dt);
  if (onGround) {
    v.stamina = Math.min(STAMINA.max, v.stamina + STAMINA.regen * dt);
    v.doubleUsed = false;
    v.regenWait += dt;
    if (v.health < HEALTH.max && v.regenWait >= HEALTH.regenDelay) {
      v.regenAcc += dt;
      if (v.regenAcc >= HEALTH.regenEvery) {
        v.health += 1;
        v.regenAcc = 0;
      }
    }
  }
  if (v.flip > 0) {
    v.flip += dt / FLIP.dur;
    if (v.flip >= 1) v.flip = 0;
  }
}

/** Grounded jump. A full bar leaves the ground harder. */
export function groundedJump(v) {
  if (v.stamina < STAMINA.min) return null;
  const power = v.stamina >= STAMINA.max - 0.001;
  v.stamina = Math.max(0, v.stamina - STAMINA.jumpCost);
  v.doubleUsed = false;
  v.power = power ? 0.42 : 0;
  return PHYSICS.jumpV * (power ? STAMINA.powerMul : 1);
}

/** One extra hop per airtime. Starts the forward flip. */
export function airJump(v) {
  if (v.doubleUsed || v.stamina < STAMINA.min) return null;
  v.stamina = Math.max(0, v.stamina - STAMINA.doubleCost);
  v.doubleUsed = true;
  v.flip = 0.0001;
  return PHYSICS.jumpV * 0.92;
}

/** Returns "immune", "hurt", or "dead". */
export function takeHit(v) {
  if (v.invuln > 0) return "immune";
  v.health -= 1;
  v.invuln = HEALTH.invuln;
  v.regenWait = 0;
  v.regenAcc = 0;
  return v.health <= 0 ? "dead" : "hurt";
}
