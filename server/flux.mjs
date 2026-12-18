import { distance, dt, tau } from '../shared/world.mjs'

// Sample open pockets around the centre once per match. Travel is a
// non-scoring window so a route may cross rock without blocking capture.
export function fluxRoute(field) {
  const { halfX, halfZ, rocks } = field
  return Array.from({ length: 6 }, (_, i) => {
    let best, clearance = -Infinity
    for (let j = -3; j <= 3; j++)
      for (let n = 4; n <= 7; n++) {
        const a = tau * i / 6 + j * 0.09
        const x = Math.cos(a) * halfX * n / 10
        const z = Math.sin(a) * halfZ * n / 10
        const room = Math.min(halfX - Math.abs(x), halfZ - Math.abs(z),
          ...rocks.map(([rx, rz, r]) => Math.hypot(x - rx, z - rz) - r))
        if (room > clearance) {
          best = { x, z }
          clearance = room
        }
      }
    return best
  })
}

export function fluxTick(m, active) {
  const phase = Math.max(0, m.tick) % 780
  const i = Math.floor(Math.max(0, m.tick) / 780) % m.route.length
  const a = m.route[i], b = m.route[(i + 1) % m.route.length]
  const t = Math.max(0, phase - 600) / 180
  const k = t * t * (3 - 2 * t)
  const prev = m.flux
  const f = m.flux = {
    x: a.x + k * (b.x - a.x), z: a.z + k * (b.z - a.z),
    r: 4 + m.field.halfX / 16, moving: t > 0,
    remaining: (t > 0 ? 780 - phase : 600 - phase) * dt,
    nx: b.x, nz: b.z, held: 0,
  }
  if (f.moving || m.tick <= 0) return
  const inside = active.filter((p) => !p.dead && !p.left && distance(p, f) <= f.r)
  f.contested = inside.length > 1
  if (inside.length !== 1) return
  const p = inside[0]
  f.owner = p.id
  f.held = (prev?.owner === p.id ? prev.held : 0) + 1
  if (f.held >= 60) {
    f.held = 0
    p.score++
    m.events.push({ type: 'flux', id: p.id })
  }
}

export function deflect(m, p, i) {
  p.reflect = Math.max(0, (p.reflect || 0) - 1)
  p.rearm = Math.max(0, (p.rearm || 0) - 1)
  if (!p.rearm && (i.useTap || (i.use && !p.useHeld))) {
    p.reflect = 27
    p.rearm = 300
    m.events.push({ type: 'parry', id: p.id })
  }
  p.useHeld = !!i.use
  i.useTap = false
}

export function returnBolt(m, b, p) {
  b.id = p.id
  b.vx *= -1
  b.vz *= -1
  b.life = 1.4
  b.returned = true
  p.shots++
  m.events.push({ type: 'return', id: p.id, x: b.x, z: b.z })
}
