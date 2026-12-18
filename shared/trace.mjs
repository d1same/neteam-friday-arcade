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
  if (q.crouch || q.prop) {
    const h=q.prop?[1.1,1.25,1.4,.9,1.52][q.prop-1]:1.12
    const r=q.prop?.47:.34
    const t=box(o,d,[q.x-r,q.y,q.z-r],[q.x+r,q.y+h,q.z+r])
    if(t===Infinity)return null
    const height=o[1]+t*d[1]-q.y
    return {t,spot:q.prop?null:height>.88?'head':height<.42?'legs':'torso'}
  }
  const x = q.x - o[0],
    y = q.y + 1.69 - o[1],
    z = q.z - o[2]
  const s = x * d[0] + y * d[1] + z * d[2]
  const h = 0.253 ** 2 - (x * x + y * y + z * z - s * s)
  const helmet = h >= 0 && s + Math.sqrt(h) > 0 ? Math.max(0, s - Math.sqrt(h)) : Infinity
  // Intersect in the target's own frame. Shoulders turn with the runner.
  // Shoulder plates and trousers have different widths than chest and hips.
  const a = q.yaw || 0,
    c = Math.cos(a),
    sn = Math.sin(a)
  const local = [-x * c + z * sn, o[1] - q.y, -x * sn - z * c]
  const ray = [d[0] * c - d[2] * sn, d[1], d[0] * sn + d[2] * c]
  const shoulders = box(local, ray, [-0.364, 1.18, -0.17], [0.364, 1.464, 0.19])
  const torso = box(local, ray, [-0.268, 0.78, -0.227], [0.268, 1.4, 0.21])
  const legs = box(local, ray, [-0.244, 0, -0.178], [0.244, 0.81, 0.206])
  const t=Math.min(helmet, shoulders, torso, legs)
  if(t===Infinity)return null
  return {t,spot:t===helmet?'head':t===legs?'legs':'torso'}
}
// A rounded prism is the union of two rectangular strips and the four
// corner cylinders. Only refine rays that enter through a removed corner.
function rounded(o, d, x, z, w, l, bottom, top, r, near) {
  const a = w/2 - r, b = l/2 - r
  const dx = o[0] - x, dz = o[2] - z
  const u = Math.max(0, Math.abs(dx + near*d[0]) - a)
  const v = Math.max(0, Math.abs(dz + near*d[2]) - b)
  if (u*u + v*v <= r*r + 1e-10) return near
  const speed = d[0]**2 + d[2]**2
  if (speed < 1e-14) return Infinity
  let first = Infinity
  for (const i of a ? [-a,a] : [0]) for (const j of b ? [-b,b] : [0]) {
    const rx = dx - i, rz = dz - j
    const proj = -(rx*d[0] + rz*d[2])
    const disc = proj*proj - speed*(rx*rx + rz*rz - r*r)
    if (disc < 0) continue
    const t = (proj - Math.sqrt(disc))/speed
    const y = o[1] + d[1]*t
    if (t >= near && y >= bottom && y <= top) first = Math.min(first, t)
  }
  return first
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
export function trace(p, targets, grapple = false, shattered = null) {
  const o = [p.x, p.y + (p.crouch?.96:1.57), p.z],
    c = Math.cos(p.pitch)
  const d = [Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c]
  let t = 160,
    hit = null,
    spot = null
  for (const [x, z, w, l, h, bottom = 0, , curve = 0] of surfaces(arenas[p.mapId] || arenas.plaza, grapple)) {
    const near = box(o, d, [x - w / 2, bottom, z - l / 2], [x + w / 2, h, z + l / 2])
    if (near < t) t = Math.min(t, curve ? rounded(o,d,x,z,w,l,bottom,h,curve,near) : near)
  }
  if (grapple) return t < 2 || t > 90 ? null : o.map((v, i) => v + d[i] * t)
  for (const q of targets) {
    if (q.id === p.id || q.dead || q.left || (p.team != null && p.team === q.team)) continue
    const b = avatar(o, d, q)
    if (b && b.t < t) {
      t = b.t
      hit = q.id
      spot = b.spot
    }
  }
  if (shattered) {
    const panes=arenas[p.mapId]?.glass || []
    let pane=-1
    for(const [j,[x,z,w,l,top,bottom]] of panes.entries()) {
      if(shattered[j])continue
      const depth=box(o,d,[x-w/2,bottom,z-l/2],[x+w/2,top,z+l/2])
      if(depth<t){t=depth;pane=j}
    }
    if(pane>=0)return {pane,hit:null,from:o,to:o.map((v,i)=>v+d[i]*t)}
  }
  return { hit, spot, from: o, to: o.map((v, i) => v + d[i] * t) }
}
