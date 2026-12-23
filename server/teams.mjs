import { arenas, sites, radius } from '../shared/maps.mjs'
import { distance, overlap } from '../shared/world.mjs'
import { setupFlags, flagStep } from './flags.mjs'

export function prepareTeams(m, mode) {
  if (mode === 'solo') return
  m.team = {
    mode,
    points: [0, 0],
    round: 1,
    attack: 0,
    charge: [0, 0],
    contested: [false, false],
    last: null,
    restart: 0,
  }
  m.players.forEach((p, n) => {
    p.team = n % 2
    p.slot = Math.floor(n / 2)
  })
  m.end = (mode === 'relay' ? 60 : 180) * 60
  if (mode === 'ctf') setupFlags(m)
}
export function teamSpawn(m, p) {
  if (!m.team) return
  const side = p.team === m.team.attack ? -1 : 1
  const slot = (p.slot + (m.mode === 'relay' ? 0 : p.deaths)) % 5
  if (m.game === 'orbit') {
    p.x = side * (m.field.halfX - 2)
    p.z = [-4, 4, -8, 8, 0][slot]
    p.yaw = (-side * Math.PI) / 2
    return
  }
  const x = [0, -5, 5, -10, 10][slot]
  Object.assign(p, {
    x,
    bank: side,
    bankX: x,
    z: side * (m.mapId === 'gap' ? 36 : radius - 5),
    y: 0,
    yaw: side < 0 ? 0 : Math.PI,
    pitch: 0,
  })
}
export function resetRound(m, spawn) {
  const team = m.team
  team.round++
  team.attack = 1 - team.attack
  team.charge = [0, 0]
  team.contested = [false, false]
  team.last = null
  team.restart = 0
  m.end = Math.min(m.tick + 60 * 60, m.hardEnd ?? Infinity)
  m.history = []
  for (const p of m.players) {
    if (p.left) continue
    spawn(p, m.game, 0)
    teamSpawn(m, p)
    p.streak = 0
    m.events.push({ type: 'spawn', id: p.id, yaw: p.yaw })
  }
}
export function teamStep(m, inputs) {
  const team = m.team
  const active = m.players.filter((p) => !p.left)
  const emptySide = !active.some((p) => p.team === 0) || !active.some((p) => p.team === 1)
  if (m.mode === 'ctf') return flagStep(m, active) || emptySide
  if (emptySide) return true
  if (m.mode === 'teams') return m.tick >= m.end || Math.max(...team.points) >= 35
  const live = active.filter((p) => !p.dead)
  const defend = 1 - team.attack
  let won = null,
    reason = ''
  if (!live.some((p) => p.team === team.attack)) won = defend
  else if (!live.some((p) => p.team === defend)) won = team.attack
  if (won !== null) reason = 'Team eliminated'
  for (const [n, site] of (arenas[m.mapId].sites || sites).entries()) {
    if (won !== null) break
    const present = live.filter((p) => distance(p, site) <= 4.5 && p.y < 1)
    const uploading = present.filter((p) => p.team === team.attack && (p.bot || inputs.get(p.id)?.use))
    const contested = present.some((p) => p.team === defend)
    team.contested[n] = contested && uploading.length > 0
    if (!uploading.length) team.charge[n] = Math.max(0, team.charge[n] - 2)
    else if (!contested && ++team.charge[n] >= 180) {
      won = team.attack
      reason = 'Relay ' + site.name + ' uploaded'
      for (const p of uploading) p.score += 3
    }
  }
  if (won === null && m.tick >= m.end) {
    won = defend
    reason = 'Sites defended'
  }
  if (won === null) return false
  team.points[won]++
  team.last = { won, reason }
  if (team.points[won] >= 3 || (m.hardEnd && m.tick >= m.hardEnd)) return true
  team.restart = m.tick + 240
  return false
}

// Ground routes are computed once per objective. Keep bots off launch pads
// while navigating the aisles between elevated structures.
const routes = new Map()
const width = radius * 2 - 1
const index = (x, z) => (z + radius - 1) * width + x + radius - 1
function paths(mapId, site) {
  const key = mapId + site.name
  if (routes.has(key)) return routes.get(key)
  const map = arenas[mapId],
    cost = new Int16Array(width * width).fill(-1)
  const queue = [site]
  cost[index(site.x, site.z)] = 0
  for (let n = 0; n < queue.length; n++) {
    const { x, z } = queue[n]
    for (const [a, b] of [
      [x - 1, z],
      [x + 1, z],
      [x, z - 1],
      [x, z + 1],
    ]) {
      if (Math.abs(a) >= radius || Math.abs(b) >= radius || cost[index(a, b)] !== -1) continue
      if (
        map.pads.some(([j, k]) => Math.hypot(j - a, k - b) < 3) ||
        map.blocks.some((block) => (block[5] ?? 0) < 2 && overlap(a, b, 0.78, block))
      ) {
        cost[index(a, b)] = -2
        continue
      }
      cost[index(a, b)] = cost[index(x, z)] + 1
      queue.push({ x: a, z: b })
    }
  }
  routes.set(key, cost)
  return cost
}
export function relayGoal(m, p, botNumber) {
  const t = m.team
  let k = ((p.slot ?? botNumber) + Math.floor(m.tick / 600)) % 2
  if (m.mode === 'relay') {
    const defending = p.team !== t.attack
    k = (p.slot + t.round) % 2
    if (defending && t.charge[1 - k] > 0) k = 1 - k
  }
  const site = (arenas[m.mapId].sites || sites)[k]
  if (distance(site, p) < 3) return p
  const cost = paths(m.mapId, site)
  let goal = site,
    best = Infinity
  for (let x = Math.round(p.x) - 1; x <= Math.round(p.x) + 1; x++)
    for (let z = Math.round(p.z) - 1; z <= Math.round(p.z) + 1; z++) {
      const c = cost[index(x, z)]
      if (Math.abs(x) >= radius || Math.abs(z) >= radius || !(c >= 0)) continue
      const score = c + 0.35 * Math.hypot(x - p.x, z - p.z)
      if (score < best) {
        best = score
        goal = { x, z }
      }
    }
  return goal
}
