import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, joinLive, step, standings } from '../server/match.mjs'
import { eightMaps } from '../shared/eight-games.mjs'
import { empty } from '../shared/world.mjs'

function room(game, count = 3, bot = false) {
  const roster = Array.from({ length: count }, (_, n) => ({ id: 'u' + n, name: 'Agent ' + n, avatar: n, bot }))
  const match = createMatch(game, roster, eightMaps[game], game === 'hours' ? 'restoration' : 'packets')
  match.tick = 0
  return match
}

function hold(m, p, action, ticks = 1) {
  const inputs = new Map([[p.id, { ...empty(), ...action }]])
  for (let j = 0; j < ticks; j++) {
    m.events = []
    if (step(m, inputs)) return true
  }
  return false
}

test('After Hours tracks shared repairs, unlocks the core in sequence and awards the whole crew', () => {
  const m = room('hours')
  const p = m.players[0]
  for (const drone of m.event.drones) drone.jam = m.end
  const core = m.event.markers[6]
  Object.assign(p, { x: core.x, z: core.z })
  hold(m, p, { use: true }, 90)
  assert.equal(core.charge, 0)
  for (const relay of m.event.markers) {
    Object.assign(p, { x: relay.x, z: relay.z })
    assert.equal(hold(m, p, { use: true }, relay.need), relay === core)
    assert.equal(relay.charge, relay.need)
  }
  assert.equal(standings(m).filter(p => p.win).length, 3)
})

test('After Hours requires line of sight and a sustained scan, with EMP interrupting the alarm', () => {
  const m = room('hours', 1)
  const [p] = m.players
  const [sensor, ...others] = m.event.drones
  others.forEach(d => d.jam = m.end)
  Object.assign(p, { x: -15, z: 3, immune: 0 })
  // The security camera looks across the desk at (-15, 0). Its beam must end at the edge.
  Object.assign(sensor, { x: -15, z: -3, yaw: 0 })
  hold(m, p, {})
  assert.equal(p.scan, 0)
  Object.assign(sensor, { x: -15, z: 1.9, yaw: 0 })
  hold(m, p, {})
  assert.equal(p.scan, 1)
  p.scan = 47
  hold(m, p, { flare: true })
  assert.equal(m.event.alarms, 0)
  assert(sensor.jam > 0)
  assert(p.chargeLock > 0)
  m.event.fuses = 1
  Object.assign(sensor, { x: -15, z: 1.9, yaw: 0, jam: 0 })
  p.scan = 47
  assert(hold(m, p, {}))
  assert.equal(m.event.fuses, 0)
  assert(!standings(m).some(p => p.win))
})

test('Packet Panic splits nine seats evenly and preserves a substituted carrier without inheriting points', () => {
  const m = room('packet', 9, true)
  assert.deepEqual([0,1,2].map(t => m.players.filter(p => p.faction === t).length), [3,3,3])
  const bot = m.players[0]
  Object.assign(bot, { score: 22, payload: 2, carrying: true, chargeLock: 244 })
  const guest = joinLive(m, { id: 'replacement', name: 'New person', avatar: 7 })
  assert(guest.carrying)
  assert.equal(guest.faction, bot.faction)
  assert.equal(guest.chargeLock, 244)
  assert.equal(guest.score, 0)
  assert.equal(guest.payload, 2)
  assert.equal(m.players.length, 9)
})

test('Packet Panic only uploads at an unjammed home and gives double credit for gold', () => {
  const m = room('packet')
  const [p, q] = m.players
  const [base, enemy] = m.event.markers
  Object.assign(p, { x: enemy.x, z: enemy.z })
  hold(m, p, { use: true }, 59)
  assert(!p.carrying)
  hold(m, p, { use: true })
  assert.equal(p.payload, 1)
  Object.assign(q, { x: base.x, z: base.z })
  hold(m, q, { flare: true })
  assert(base.jam > 0)
  Object.assign(p, { x: base.x, z: base.z })
  hold(m, p, {})
  assert(p.carrying)
  hold(m, p, { flare: true })
  assert.equal(m.event.points[0], 1)
  assert(!p.carrying)
  Object.assign(p, { x: 0, z: 0 })
  m.tick = m.event.gold.ready
  hold(m, p, { use: true }, 60)
  assert.equal(p.payload, 2)
  assert(m.event.gold.ready > m.tick)
  m.event.points[0] = 3
  Object.assign(p, { x: base.x, z: base.z })
  assert(hold(m, p, {}))
  assert.equal(m.event.points[0], 5)
  assert.equal(m.winningSide, 0)
})

test('Packet Panic blocks fire behind racks and drops an exposed carrier’s packet for recovery', () => {
  const m = room('packet')
  const [p, q] = m.players
  // A rack spans x=8 at z=15. A shot through it cannot reach the carrier.
  Object.assign(p, { x: 4, z: 15 })
  Object.assign(q, { x: 12, z: 15, carrying: true, payload: 1, immune: 0 })
  hold(m, p, { fire: true, yaw: Math.PI / 2, pitch: -.035 })
  assert.equal(p.hits, 0)
  assert(q.carrying)
  p.z = q.z = 0
  p.x = -4
  q.x = 4
  p.cool = 0
  hold(m, p, { fire: true, yaw: Math.PI / 2, pitch: -.035 })
  assert.equal(p.hits, 1)
  assert(!q.carrying)
  assert.equal(m.event.drops.length, 1)
  p.x = q.x
  hold(m, p, { use: true })
  assert(p.carrying)
  assert.equal(m.event.drops.length, 0)
})

for (const game of Object.keys(eightMaps)) {
  test('Nine bots complete ' + game + ' with finite states and objective progress', () => {
    const m = room(game, 9, true)
    const inputs = new Map()
    let done = false
    while (!done && m.tick <= m.end) {
      done = step(m, inputs)
      m.events = []
      if (m.tick % 120 === 0) for (const p of m.players) {
        assert([p.x, p.y, p.z, p.pitch, p.yaw, p.score].every(Number.isFinite))
      }
    }
    assert(done)
    assert(standings(m).some(p => p.score > 0))
    if (game === 'packet') assert(Math.max(...m.event.points) > 0)
    else assert(m.event.stage > 0)
  })
}
