import { arenas } from './maps.mjs'

// Ray against a closed axis-aligned box. Intersect the three slab intervals.
function box(o, d, min, max) {
  let near = 0,
    far = Infinity
  for (let i = 0; i < 3; i++) {
    if (Math.abs(d[i]) < 1e-9) {
      if (o[i] < min[i] || o[i] > max[i]) return Infinity
      continue
    }
    const a = (min[i] - o[i]) / d[i],
      b = (max[i] - o[i]) / d[i]
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
    if (near > far) return Infinity
  }
  return near
}
export function trace(p, targets) {
  const o = [p.x, p.y + 1.57, p.z],
    c = Math.cos(p.pitch)
  const d = [Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c]
  let t = 100,
    hit = null
  for (const [x, z, w, l, h, bottom = 0] of [
    ...(arenas[p.mapId] || arenas.plaza).blocks,
    [0, 0, 100, 100, 0],
    [-29, 0, 2, 60, 20],
    [29, 0, 2, 60, 20],
    [0, -29, 60, 2, 20],
    [0, 29, 60, 2, 20],
  ]) {
    t = Math.min(t, box(o, d, [x - w / 2, h === 0 ? -2 : bottom, z - l / 2], [x + w / 2, h, z + l / 2]))
  }
  for (const q of targets) {
    if (q.id === p.id || q.dead || q.left) continue
    const b = box(o, d, [q.x - 0.39, q.y, q.z - 0.39], [q.x + 0.39, q.y + 1.93, q.z + 0.39])
    if (b < t) {
      t = b
      hit = q.id
    }
  }
  return { hit, from: o, to: o.map((v, i) => v + d[i] * t) }
}
