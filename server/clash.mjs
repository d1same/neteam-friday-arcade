import { circuits } from '../shared/maps.mjs'
import { clamp, dt, mod } from '../shared/world.mjs'

function boost(p, seconds) {
  p.boost = Math.max(p.boost, seconds)
}

export function clashInput(m, p, i, active) {
  if (p.finish) return
  for (const k of ['guard', 'immune', 'spin', 'gunCool']) p[k] = Math.max(0, (p[k] || 0) - 1)
  if (p.damage > 0 && !p.bump && m.tick % 45 === 0) p.damage = Math.max(0, p.damage - 1)
  const ahead = active.filter((q) => !q.finish && q.s > p.s)
  const drafting = p.speed > 20 && ahead.some((q) =>
    q.s - p.s > 4 && q.s - p.s < 21 && Math.abs(q.lane - p.lane) < 2.3)
  p.draft = drafting ? (p.draft || 0) + 1 : 0
  if (p.draft >= 42) {
    boost(p, 0.64)
    p.draft = 0
    m.events.push({ type: 'draft', id: p.id })
  }
  if (i.jump && p.speed > 19 && !p.flight) {
    if (Math.abs(i.x) > 0.25) p.skid = Math.min(65, (p.skid || 0) + 1)
  } else {
    if (!i.jump && p.skid >= 28) {
      boost(p, p.skid >= 60 ? 1.1 : 0.57)
      m.events.push({ type: 'drift', id: p.id })
    }
    p.skid = 0
  }
  const use = i.use || i.fire
  const tap = i.tap || i.useTap || (use && !p.useHeld)
  i.tap = i.useTap = false
  p.useHeld = !!use
  if (!i.fire) p.usedItem = false
  if (tap && p.item) {
    if (i.fire && !i.use) p.usedItem = true
    let kind = p.item
    p.item = ''
    if (kind === 'seeker') {
      const q = ahead.sort((a, b) => a.s - b.s)[0]
      if (q && q.s - p.s < 175)
        m.bolts.push({ kind, id: p.id, target: q.id, s: p.s + 2, lane: p.lane, ticks: 78 })
      else kind = 'surge'
    }
    if (kind === 'surge') {
      boost(p, ahead.some((q) => q.s - p.s > 80) ? 2.3 : 1.45)
      p.fuel = Math.min(1, p.fuel + 0.45)
    } else if (kind === 'leap') {
      p.flight = 35
      boost(p, 0.9)
    } else if (kind === 'shield') {
      p.guard = 300
      p.ice = 0
    } else if (kind === 'trap') {
      m.bolts.push({ kind, id: p.id, s: p.s - 3, lane: p.lane, ticks: 480 })
    }
    m.events.push({ type: 'deploy', id: p.id, kind })
    return
  }
  // Twin hood blasters: Right-Click anytime, or Left-Click when no item is held.
  const shoot = !p.gunCool && (i.hook || (i.fire && !p.item && !p.usedItem))
  if (shoot) {
    p.gunCool = 15
    p.shots = (p.shots || 0) + 1
    m.bolts.push({ kind: 'shot', id: p.id, s: p.s + 3, lane: p.lane, speed: Math.max(58, p.speed + 85), ticks: 36 })
    m.events.push({ type: 'car_shot', id: p.id, s: p.s + 2.5, lane: p.lane })
  }
}

export function collect(m, p, prev) {
  if (p.item || p.finish) return
  const { drops, length } = circuits[m.mapId]
  const start = mod(prev, length)
  for (const row of drops) {
    if (start >= row.s || start + p.s - prev < row.s) continue
    const lane = clamp(Math.round(p.lane / 5), -1, 1)
    if (Math.abs(p.lane - lane * 5) > 2.25) return
    p.item = row.items[lane + 1]
    p.collected = m.tick
    m.events.push({ type: 'item', id: p.id, kind: p.item })
    return
  }
}

export function damageCar(m, q, amount, attacker = null, hardSpin = false) {
  if (q.finish || q.immune) return false
  if (q.guard) {
    q.guard = 0
    q.immune = 50
    m.events.push({ type: 'block', id: q.id })
    return false
  }
  q.damage = Math.min(100, (q.damage || 0) + amount)
  if (q.damage >= 100) {
    q.damage = 0
    q.speed *= 0.36
    q.boost = 0
    q.spin = 48
    q.bump = 0.65
    q.immune = 135
    q.deaths = (q.deaths || 0) + 1
    if (attacker) {
      attacker.fuel = Math.min(1, (attacker.fuel || 0) + 0.35)
      attacker.boost = Math.max(attacker.boost || 0, 0.85)
    }
    m.events.push({ type: 'wreck', id: attacker?.id || q.id, target: q.id, s: q.s, lane: q.lane })
    return true
  }
  if (hardSpin) {
    q.speed *= 0.52
    q.boost = 0
    q.spin = 36
    q.immune = 120
    m.events.push({ type: 'spin', id: q.id, attacker: attacker?.id })
  } else {
    q.speed *= 0.93
    q.bump = Math.max(q.bump || 0, 0.26)
    m.events.push({ type: 'car_hit', id: attacker?.id || q.id, target: q.id, s: q.s, lane: q.lane })
  }
  return true
}

function impact(m, q, b) {
  const shooter = m.players.find((u) => u.id === b.id)
  if (q.immune) return
  if (q.guard) {
    q.guard = 0
    q.immune = 65
    m.events.push({ type: 'block', id: q.id })
    return
  }
  q.damage = Math.min(100, (q.damage || 0) + 34)
  q.speed *= 0.52
  q.boost = 0
  q.spin = 36
  q.immune = 120
  if (q.damage >= 100) {
    q.damage = 0
    q.deaths = (q.deaths || 0) + 1
    if (shooter) shooter.fuel = Math.min(1, (shooter.fuel || 0) + 0.35)
  }
  m.events.push({ type: 'spin', id: q.id, attacker: b.id })
}

export function clashTick(m, active) {
  const { length } = circuits[m.mapId]
  m.bolts = m.bolts.filter((b) => {
    b.ticks--
    if (b.kind === 'shot') {
      const prevS = b.s
      b.s += b.speed * dt
      const q = active.find((p) => !p.finish && p.id !== b.id && p.y < 1.8 &&
        p.s >= prevS - 2.5 && p.s <= b.s + 2.5 && Math.abs(b.lane - p.lane) < 2.2)
      if (!q) return b.ticks > 0
      const shooter = active.find((u) => u.id === b.id)
      if (shooter) shooter.hits = (shooter.hits || 0) + 1
      damageCar(m, q, 22, shooter, false)
      return false
    }
    if (b.kind === 'seeker') {
      const q = active.find((q) => q.id === b.target && !q.finish)
      if (!q) return false
      // Match the target's speed then close the remaining gap uniformly.
      b.s += q.speed * dt + (q.s - b.s - q.speed * dt) / (b.ticks + 1)
      if (b.ticks >= 30) b.lane += (q.lane - b.lane) * 0.3
      if (b.ticks > 0) return true
      if (q.y < 1 && Math.abs(b.lane - q.lane) < 2.1) impact(m, q, b)
      else m.events.push({ type: 'dodge', id: q.id })
      return false
    }
    if (b.ticks > 469) return true
    const q = active.find((p) => !p.finish && p.id !== b.id && p.y < 1 &&
      Math.abs(mod(p.s - b.s + length / 2, length) - length / 2) < 2 && Math.abs(b.lane - p.lane) < 1.95)
    if (!q) return b.ticks > 0
    impact(m, q, b)
    return false
  })
}
