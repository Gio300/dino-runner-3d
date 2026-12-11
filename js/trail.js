/**
 * World-space streak samples. The renderer only draws this list.
 * Points stay where they were spawned, so a 90° turn bends the ribbon.
 */
export function createTrailLog(max = 36, spacing = 0.48) {
  const points = [];
  const min2 = spacing * spacing;

  return {
    points,
    sample(x, y, z, hot) {
      const last = points[points.length - 1];
      if (last) {
        const dx = x - last.x;
        const dz = z - last.z;
        if (dx * dx + dz * dz < min2) {
          last.hot = last.hot || hot;
          return;
        }
      }
      points.push({ x, y, z, hot: !!hot, life: 1 });
      if (points.length > max) points.shift();
    },
    fade(dt) {
      const drop = dt * 0.42;
      for (let i = points.length - 1; i >= 0; i--) {
        points[i].life -= drop;
        if (points[i].life <= 0) points.splice(i, 1);
      }
    },
    clear() {
      points.length = 0;
    },
  };
}
