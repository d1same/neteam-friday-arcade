import { arenas, radius } from '../shared/maps.mjs'
import { distance, floorAt } from '../shared/world.mjs'

const atHome = (flag) => flag.carrier === null && flag.returnAt === 0

export function setupFlags(m) {
  m.end = 240 * 60
  m.team.flags = [-1, 1].map((side) => {
    const x = m.field ? side * (m.field.halfX - 5) : 0
    const z = m.field ? 0 : side * (m.mapId === 'gap' ? 31 : 33)
    return { homeX: x, homeZ: z, x, y: 0, z, carrier: null, returnAt: 0 }
  })
  // Navigation data belongs to the server, never to the replicated team state.
  m.routes = new Map()
}

function reset(flag) {
  Object.assign(flag, { x: flag.homeX, y: 0, z: flag.homeZ, carrier: null, returnAt: 0 })
}

function dropHeight(m, p) {
  if (!p || !Number.isFinite(p.x + p.y + p.z) || p.y < 0) return null
  if (m.field) {
    if (Math.abs(p.x) > m.field.halfX - 1 || Math.abs(p.z) > m.field.halfZ - 1) return null
    if (m.field.rocks.some(([x, z, r]) => Math.hypot(x - p.x, z - p.z) < r + 0.999)) return null
    return 0
  }
  const level = arenas[m.mapId]
  if (Math.max(Math.abs(p.x), Math.abs(p.z)) >= radius || Math.abs(p.z) < (level.gap || 0)) return null
  if (level.pads.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 2.15)) return null
  return floorAt(p.x, p.z, 0, m.mapId, p.y)
}

export function flagStep(m, active) {
  const { flags, points } = m.team
  const touching = (p, f) => !p.dead && Math.abs(p.y - f.y) <= 2 && distance(p, f) <= (m.field ? 2.4 : 2.25)
  const emit = (team, action, id) => m.events.push({ type: 'flag', team, action, id })
  // Resolve both carriers before scoring so the team order cannot decide a
  // simultaneous steal, recovery or delivery. A teammate wins tied recoveries.
  for (const [n, f] of flags.entries()) {
    if (f.carrier !== null) {
      const p = active.find((q) => q.id === f.carrier)
      if (p && !p.dead && p.y >= 0) {
        Object.assign(f, { x: p.x, y: p.y, z: p.z })
        continue
      }
      const y = dropHeight(m, p)
      if (y === null) {
        reset(f)
        emit(n, 'return')
        continue
      }
      Object.assign(f, { x: p.x, y, z: p.z, carrier: null, returnAt: m.tick + 12 * 60 })
      emit(n, 'drop', p.id)
    }
    if (f.returnAt) {
      const owner = active.find((p) => p.team === n && touching(p, f))
      if (owner || m.tick >= f.returnAt) {
        reset(f)
        if (owner) owner.score++
        emit(n, 'return', owner?.id)
        continue
      }
    }
    const thief = active.find((p) => p.team !== n && touching(p, f))
    if (thief) {
      Object.assign(f, { carrier: thief.id, returnAt: 0, x: thief.x, y: thief.y, z: thief.z })
      emit(n, 'take', thief.id)
    }
  }
  for (const [n, f] of flags.entries()) {
    if (f.carrier === null || !atHome(flags[1 - n])) continue
    const p = active.find((q) => q.id === f.carrier)
    if (!touching(p, flags[p.team])) continue
    points[p.team]++
    p.score += 5
    reset(f)
    emit(n, 'capture', p.id)
  }
  return m.tick >= m.end || points[0] >= 3 || points[1] >= 3
}

// A metre grid with an impassable border, shared across matches on the
// same field. Expand rocks and boxes by the avatar radius and a turn margin.
const boards = new WeakMap()
function board(m) {
  const level = m.field || arenas[m.mapId]
  if (boards.has(level)) return boards.get(level)
  const w = level.halfX || radius,
    h = level.halfZ || radius
  const stride = 2 * w + 1
  const index = (x, z) => (z + h) * stride + x + w
  const open = new Uint8Array(stride * (h * 2 + 1))
  for (let x = 1 - w; x < w; x++)
    for (let z = 1 - h; z < h; z++) {
      if (m.field) {
        if (level.rocks.some(([a, b, r]) => Math.hypot(a - x, b - z) < r + 1.8)) continue
      } else {
        if (level.gap && Math.abs(z) < level.gap + 1) continue
        if (!level.gap && level.pads.some(([a, b]) => Math.hypot(a - x, b - z) < 2.9)) continue
        if (
          level.blocks.some(
            ([a, b, c, d, , base = 0]) =>
              base < 2 && Math.abs(x - a) < c / 2 + 0.79 && Math.abs(z - b) < d / 2 + 0.79,
          )
        )
          continue
      }
      open[index(x, z)] = 1
    }
  const grid = { open, index, w, h, stride, queue: new Uint16Array(open.length) }
  boards.set(level, grid)
  return grid
}

function route(m, key, target) {
  const { open, index, w, h, stride, queue } = board(m)
  const old = m.routes.get(key)
  // A moving flag can change its destination each frame. Reuse the shared
  // direction field for half a second before tracking its next position.
  if (old && (m.tick < old.until || distance(old, target) < 1)) return old.cost
  const cost = old?.cost || new Int16Array(open.length)
  cost.fill(-1)
  m.routes.set(key, { cost, x: target.x, z: target.z, until: m.tick + 30 })
  let closest = Infinity
  for (let x = Math.round(target.x) - 4; x <= Math.round(target.x) + 4; x++) {
    for (let z = Math.round(target.z) - 4; z <= Math.round(target.z) + 4; z++) {
      if (Math.abs(x) >= w || Math.abs(z) >= h || !open[index(x, z)]) continue
      const d = (x - target.x) ** 2 + (z - target.z) ** 2
      if (d < closest) {
        queue[0] = index(x, z)
        closest = d
      }
    }
  }
  if (closest === Infinity) return cost
  cost[queue[0]] = 0
  let tail = 1
  const offsets = [-1, 1, -stride, stride]
  for (let i = 0; i < tail; i++) {
    const cell = queue[i]
    for (const offset of offsets) {
      const next = cell + offset
      if (!open[next] || cost[next] !== -1) continue
      cost[next] = cost[cell] + 1
      queue[tail++] = next
    }
  }
  return cost
}

export function flagGoal(m, p) {
  const own = m.team.flags[p.team],
    enemy = m.team.flags[1 - p.team]
  const carrying = enemy.carrier === p.id
  // Split up for interceptions, and break a stalemate by hunting the thief.
  const recover = !atHome(own) && (carrying || p.slot % 2 === 1 || enemy.carrier !== null)
  const defend = carrying || enemy.carrier !== null
  const team = recover || defend ? p.team : 1 - p.team
  const flag = m.team.flags[team]
  let goal = recover || !defend ? flag : { x: own.homeX, z: own.homeZ }
  let key = recover || !defend ? 'flag' + team : 'base' + team
  if (m.mapId === 'gap') {
    if (p.y > 0 || Math.abs(p.z) < 14) return p
    if (goal.z * p.z < 0) {
      // Each lane links two disconnected navigation grids. Commit to a pad
      // until airborne, then coast through the exact shared launch motion.
      const x = [0, -28, 28][p.slot % 3]
      goal = { x, z: Math.sign(p.z) * 18 }
      key = 'pad' + x + ':' + goal.z
    }
  }
  if (distance(p, goal) < 0.65) return p
  const { index, w, h } = board(m)
  const cost = route(m, key, goal)
  let best = Infinity,
    waypoint = goal
  for (let x = Math.round(p.x) - 1; x <= Math.round(p.x) + 1; x++) {
    for (let z = Math.round(p.z) - 1; z <= Math.round(p.z) + 1; z++) {
      if (Math.abs(x) >= w || Math.abs(z) >= h) continue
      const value = cost[index(x, z)]
      if (value < 0) continue
      if (value === 0) return goal
      const score = value + 0.35 * Math.hypot(x - p.x, z - p.z)
      if (score < best) {
        best = score
        waypoint = { x, z }
      }
    }
  }
  return waypoint
}
