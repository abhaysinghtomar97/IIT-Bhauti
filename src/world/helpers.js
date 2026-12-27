export function addCollider(world, minX, maxX, minZ, maxZ, opts = {}) {
  const c = {
    minX,
    maxX,
    minZ,
    maxZ,
    enabled: true,
    occlude: false,
    tag: '',
    ...opts,
  };
  world.colliders.push(c);
  return c;
}

export function boxCollider(world, cx, cz, w, d, opts = {}) {
  return addCollider(world, cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, opts);
}

/** Register mesh as a line-of-sight blocker for guards and camera. */
export function markOccluder(world, mesh, camera = true) {
  if (!mesh) return mesh;
  world.occluders.push(mesh);
  if (camera) world.camBlockers.push(mesh);
  return mesh;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolve a circle (x,z,r) against all enabled AABB colliders. Mutates pos. */
export function resolveCircle(pos, radius, colliders) {
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (!c.enabled) continue;
    if (Number.isFinite(c.floorY) && Math.abs(pos.y - c.floorY) > 0.9) continue;
    const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    let dx = pos.x - nx;
    let dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= radius * radius) continue;

    if (d2 > 1e-9) {
      const d = Math.sqrt(d2);
      const push = radius - d;
      pos.x += (dx / d) * push;
      pos.z += (dz / d) * push;
    } else {
      // Center is inside the box: push out through the nearest face.
      const left = pos.x - c.minX;
      const right = c.maxX - pos.x;
      const top = pos.z - c.minZ;
      const bottom = c.maxZ - pos.z;
      const m = Math.min(left, right, top, bottom);
      if (m === left) pos.x = c.minX - radius;
      else if (m === right) pos.x = c.maxX + radius;
      else if (m === top) pos.z = c.minZ - radius;
      else pos.z = c.maxZ + radius;
    }
  }
}
