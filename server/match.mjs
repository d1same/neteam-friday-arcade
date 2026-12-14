import { trace } from '../shared/trace.mjs'
import {
  floorAt,
  dt,
  games,
  tau,
  clamp,
  distance,
  direction,
  empty,
  motion,
  compare,
  reduce,
  mod,
} from '../shared/world.mjs'

import { fields, arenas, circuits, legacyMap, nextGate } from '../shared/maps.mjs'
function spawn(p, game, index) {
  const [x, z, y] = (arenas[p.mapId] || arenas.plaza).spawns[index % 9]
  Object.assign(p, {
    x,
    z,
    y: game === 'pulse' ? (y ?? floorAt(x, z, 0.38, p.mapId)) : 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.atan2(-x, -z),
    pitch: 0,
    dead: 0,
    shield: 1.35,
    hp: 3,
    cool: 0,
    launch: 0,
    dash: 0,
  })
  if (game === 'orbit') {
    p.x = Math.cos((tau * index) / 9) * 29.4
    p.z = Math.sin((tau * index) / 9) * 17.4
    p.yaw = Math.atan2(-p.x, -p.z)
  }
  if (game === 'apex')
    Object.assign(p, {
      s: -4 - Math.floor(index / 3) * 6,
      lane: ((index % 3) - 1) * 4,
      side: 0,
      speed: 0,
      fuel: 1,
      turbo: 0,
      boost: 0,
      bump: 0,
      ice: 0,
      miss: 0,
      clean: 0,
      finish: 0,
      lapStart: 0,
      best: 0,
    })
}

function core(cores, rocks) {
  for (let i = 0; i < 100; i++) {
    const c = { x: Math.random() * 58 - 29, z: Math.random() * 34 - 17 }
    if (!rocks.some(([x, z, r]) => distance(c, { x, z }) < r + 1.8) && !cores.some((k) => distance(c, k) < 4))
      return c
  }
  return { x: 28, z: 0 }
}

export function createMatch(game, roster, mapId = legacyMap[game]) {
  const m = {
    game,
    mapId,
    tick: -180,
    players: [],
    events: [],
    history: [],
    cores: [],
    bolts: [],
    end: games[game].duration * 60,
  }
  for (const [n, user] of roster.entries()) {
    const p = { ...user, mapId, score: 0, deaths: 0, shots: 0, hits: 0, streak: 0, top: 0 }
    spawn(p, game, n)
    m.players.push(p)
  }
  if (game === 'orbit') for (let n = 0; n < 7; n++) m.cores.push(core(m.cores, fields[m.mapId].rocks))
  return m
}

function damage(m, p, q) {
  if (!q || q.shield || q.dead || q.left) return
  p.hits++
  if (m.game === 'orbit' && --q.hp > 0) {
    m.events.push({ type: 'hit', id: p.id, target: q.id })
    return
  }
  q.deaths++
  q.dead = 1.65
  q.streak = 0
  p.score += m.game === 'orbit' ? 3 : 1
  p.top = Math.max(p.top, ++p.streak)
  m.events.push({ type: 'tag', id: p.id, target: q.id, x: q.x, y: q.y, z: q.z, streak: p.streak })
}
function shot(m, p, i) {
  p.shots++
  p.shield = 0
  if (m.game === 'pulse') {
    p.cool = p.bot ? 1.06 : 0.57
    // Use the target positions displayed by the client, limited to the last 200 ms.
    const frame = m.history.find((f) => f.tick === i.view)
    const { hit, from, to } = trace(p, frame?.positions || m.players)
    m.events.push({ type: 'ray', from, to, id: p.id })
    damage(
      m,
      p,
      m.players.find((q) => q.id === hit),
    )
  } else {
    p.cool = p.bot ? 0.46 : 0.225
    m.bolts.push({ id: p.id, x: p.x, z: p.z, vx: Math.sin(p.yaw) * 41, vz: Math.cos(p.yaw) * 41, life: 1.45 })
  }
}
function botInput(m, p, k) {
  const i = empty(),
    t = m.tick / 60 + k * 5
  if (m.game === 'apex') {
    const track = circuits[m.mapId],
      { length: trackLength, strips, bend, slicks } = track
    const gate = nextGate(track, p.s),
      ice = slicks.find(([f]) => mod(f * trackLength - p.s, trackLength) < 43)
    const lane = clamp((-bend(p.s + 6) * p.speed ** 2 * 0.17) / 15, -1, 1)
    const pad = strips.find(([s]) => mod(s * trackLength - p.s, trackLength) < 40)
    const target =
      gate?.distance < 49 ? gate.lane : ice ? (ice[1] < 0 ? 4 : -4) : pad ? pad[1] : Math.sin(t * 0.72) * 3
    i.x = clamp(lane + (target - p.lane) * 0.29, -1, 1)
    i.z = p.speed > 40 + (k % 5) * 2 ? 0 : 1
    if (Math.abs(bend(p.s + 20)) > 0.043 && p.speed > 34 + (k % 4)) i.z = -1
    i.dash = i.z > 0 && Math.sin(t * 0.9) > 0.85
    return i
  }
  const rivals = m.players
    .filter((q) => q !== p && !q.dead && !q.left)
    .sort((a, b) => distance(p, a) - distance(p, b))
  const visible =
    m.game === 'pulse' &&
    rivals.find(
      (q) =>
        trace({ ...p, yaw: direction(p, q), pitch: Math.atan2(q.y - p.y - 0.4, distance(p, q)) }, [q]).hit,
    )
  const q = visible || rivals[0] || p,
    a = direction(p, q),
    d = distance(p, q)
  if (m.game === 'orbit') {
    const goal = [...m.cores].sort((a, b) => distance(p, a) - distance(p, b))[0]
    const angle = direction(p, goal) + Math.sin(t * 1.8) * 0.95
    i.x = 0.72 * Math.sin(angle)
    i.z = 0.72 * Math.cos(angle)
    i.yaw = direction(p, { x: q.x + q.vx * d * 0.018, z: q.z + q.vz * d * 0.018 }) + Math.sin(t * 5) * 0.135
    i.fire = q !== p && d < 26
    i.dash = Math.sin(t) > 0.989
  } else {
    const { pads } = arenas[m.mapId]
    const pad =
      m.mapId === 'bridge' && p.y >= 5.99 && k % 3
        ? [p.x > 0 ? -18 : 18, 0]
        : pads[(Math.floor(t / 6) + k) % 8]
    i.yaw = a + Math.sin(t * 2.64) * 0.072
    i.pitch = Math.atan2(q.y - p.y - 0.4, d || 1) + Math.cos(t * 2.1) * 0.055
    const go = direction(p, { x: pad[0], z: pad[1] })
    i.z = Math.cos(go - i.yaw)
    i.x = -Math.sin(go - i.yaw)
    i.jump = Math.sin(t * 3) > 0.6
    i.dash = Math.sin(t * 1.31) > 0.95
    i.fire = q !== p && Math.cos(t * 1.93) > 0.02
  }
  return i
}

function raceTick(m, p, prev) {
  if (p.finish) return
  const trackLength = circuits[m.mapId].length
  const elapsed = m.tick * dt
  if (prev < 0 && p.s >= 0) p.lapStart = elapsed
  if (p.score > 0 && Math.floor(prev / trackLength) < p.score) {
    const lap = elapsed - p.lapStart
    p.lapStart = elapsed
    p.best = Math.min(p.best || Infinity, lap)
    m.events.push({ type: 'lap', id: p.id, time: lap })
    if (p.score === 3) {
      p.finish = elapsed
      m.end = Math.min(m.end, m.tick + 60 * 25)
    }
  }
}
export function step(m, inputs) {
  m.tick++
  if (m.tick <= 0) return false
  const active = m.players.filter((p) => !p.left)
  for (const [n, p] of active.entries()) {
    if (p.dead) {
      reduce(p, 'dead')
      if (!p.dead) {
        spawn(p, m.game, (n + 4 * p.deaths) % 9)
        m.events.push({ type: 'spawn', id: p.id, yaw: p.yaw })
      }
      continue
    }
    const i = p.bot ? botInput(m, p, n) : inputs.get(p.id) || empty()
    reduce(p, 'shield')
    const prev = p.s
    motion[m.game](p, i)
    if (m.game === 'apex') raceTick(m, p, prev)
    else {
      if ((i.fire || i.tap) && !p.cool) shot(m, p, i)
      i.tap = false
      if (m.game === 'orbit')
        for (const [k, c] of m.cores.entries())
          if (distance(p, c) < 1.65) {
            m.cores[k] = core(m.cores, fields[m.mapId].rocks)
            p.score++
            m.events.push({ type: 'core', id: p.id, x: c.x, z: c.z })
          }
    }
  }
  if (m.game === 'pulse') {
    m.history.push({
      tick: m.tick,
      positions: active.map(({ id, x, y, z, dead }) => ({ id, x, y, z, dead })),
    })
    if (m.history.length > 12) m.history.shift()
  } else if (m.game === 'orbit') {
    m.bolts = m.bolts.filter((b) => {
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.life -= dt
      if (
        b.life <= 0 ||
        Math.abs(b.x) > 32 ||
        Math.abs(b.z) > 20 ||
        fields[m.mapId].rocks.some(([x, z, r]) => distance(b, { x, z }) < r)
      )
        return false
      const q = active.find((p) => p.id !== b.id && !p.dead && distance(p, b) < 1.1)
      if (!q) return true
      damage(
        m,
        m.players.find((p) => p.id === b.id),
        q,
      )
      return false
    })
  } else {
    for (const p of active)
      for (const q of active) {
        if (p.finish || q.finish || p.s >= q.s || q.s - p.s > 4.15 || Math.abs(q.lane - p.lane) > 2.05)
          continue
        if (p.speed > q.speed) {
          q.speed += 1
          p.speed *= 0.96
        }
        const push = p.lane > q.lane ? 0.11 : -0.11
        p.lane = clamp(p.lane + push, -7.6, 7.6)
        q.lane = clamp(q.lane - push, -7.6, 7.6)
      }
  }
  return (
    m.tick >= m.end ||
    (m.game === 'apex' ? active.every((p) => p.finish) : active.some((p) => p.score >= games[m.game].goal))
  )
}

export function standings(m) {
  return m.players
    .filter((p) => !p.left)
    .sort((a, b) => compare(m.game, a, b))
    .map((p, index, list) => {
      const place = list.findIndex((q) => !compare(m.game, p, q)) + 1
      const win = place === 1 && (m.game === 'apex' ? !!p.finish : p.score > 0) && list.length > 1
      const xp = 10 + (win ? 25 : 0) + (m.game === 'apex' ? p.score * 10 : p.score * 2)
      return {
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        bot: p.bot,
        place,
        win,
        xp,
        score: p.score,
        hits: p.hits,
        shots: p.shots,
        deaths: p.deaths,
        top: p.top,
        best: p.best,
        finish: p.finish,
      }
    })
}
