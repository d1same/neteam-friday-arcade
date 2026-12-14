import { arenas, radius } from './maps.mjs'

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
// A rounded helmet and separate torso and leg volumes keep the empty
// space beside a player's head outside the hit area.
function avatar(o, d, q) {
  const x = q.x - o[0],
    y = q.y + 1.69 - o[1],
    z = q.z - o[2]
  const s = x * d[0] + y * d[1] + z * d[2]
  const h = 0.253 ** 2 - (x * x + y * y + z * z - s * s)
  const helmet = h >= 0 && s + Math.sqrt(h) > 0 ? Math.max(0, s - Math.sqrt(h)) : Infinity
  const torso = box(o, d, [q.x - 0.368, q.y + 0.73, q.z - 0.325], [q.x + 0.368, q.y + 1.48, q.z + 0.325])
  const legs = box(o, d, [q.x - 0.254, q.y, q.z - 0.243], [q.x + 0.254, q.y + 0.74, q.z + 0.243])
  return Math.min(helmet, torso, legs)
}
const collisionBoxes = new WeakMap()
function surfaces(map, grapple) {
  if (!collisionBoxes.has(map)) {
    const floor = map.gap
      ? [-1, 1].map((s) => [0, (s * (map.gap + radius)) / 2, 2 * radius, radius - map.gap, 0, -13])
      : [[0, 0, 100, 100, 0, -2]]
    const bounds = (h) => [
      [-radius - 1, 0, 2, 100, h],
      [radius + 1, 0, 2, 100, h],
      [0, -radius - 1, 100, 2, h],
      [0, radius + 1, 100, 2, h],
    ]
    const solid = [...map.blocks, ...floor]
    collisionBoxes.set(map, {
      laser: [...solid, ...bounds(40)],
      hook: map.gap ? solid : [...solid, ...bounds(2.68)],
    })
  }
  const boxes = collisionBoxes.get(map)
  return grapple ? boxes.hook : boxes.laser
}
export function trace(p, targets, grapple = false) {
  const o = [p.x, p.y + 1.57, p.z],
    c = Math.cos(p.pitch)
  const d = [Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c]
  let t = 160,
    hit = null
  for (const [x, z, w, l, h, bottom = 0] of surfaces(arenas[p.mapId] || arenas.plaza, grapple)) {
    t = Math.min(t, box(o, d, [x - w / 2, bottom, z - l / 2], [x + w / 2, h, z + l / 2]))
  }
  if (grapple) return t < 2 || t > 90 ? null : o.map((v, i) => v + d[i] * t)
  for (const q of targets) {
    if (q.id === p.id || q.dead || q.left || (p.team != null && p.team === q.team)) continue
    const b = avatar(o, d, q)
    if (b < t) {
      t = b
      hit = q.id
    }
  }
  return { hit, from: o, to: o.map((v, i) => v + d[i] * t) }
}
