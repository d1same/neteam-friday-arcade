import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, step, standings, joinLive } from '../server/match.mjs'
import { chargeTicks, empty } from '../shared/world.mjs'
import { circuits } from '../shared/maps.mjs'

const person = (n) => ({ id: 'P' + n, avatar: n, name: 'Player ' + n })
const full = [person(0), ...Array.from({ length: 8 }, (_, i) => ({ ...person(i + 1), bot: true }))]
test('live join keeps a nine-slot match running, replaces bots and admits the original id only once', () => {
  for (const [game, map] of [
    ['pulse', 'gap'],
    ['apex', 'coast'],
    ['orbit', 'belt'],
  ]) {
    const m = createMatch(game, full, map)
    m.tick = 100
    const first = m.players[0],
      field = m.field
    for (let i = 0; i < 8; i++) {
      const p = joinLive(m, person(i + 10))
      assert.ok(p && !p.bot)
      assert.ok(Number.isFinite(p.x))
      assert.equal(m.players.length, 9)
      assert.equal(m.tick, 100)
      assert.equal(m.players[0], first)
      assert.equal(m.field, field)
    }
    assert.equal(joinLive(m, person(55)), null)
    first.left = true
    assert.equal(joinLive(m, person(0)), first)
    assert.equal(new Set(m.players.map((p) => p.id)).size, 9)
  }
})
test('an added player in relay waits for the next round and a substituted one inherits the slot life', () => {
  const m = createMatch('pulse', full.slice(0, 2), 'gap', 'relay')
  m.tick = 200
  m.players[1].shield = 0
  const live = joinLive(m, person(21))
  assert.equal(live.team, 1)
  assert.equal(live.shield, 0)
  const wait = joinLive(m, person(22))
  assert.ok(wait.dead)
  live.dead = 1
  step(m, new Map())
  for (let i = 0; i < 240; i++) step(m, new Map())
  assert.equal(wait.dead, 0)
  assert.equal(m.team.round, 2)
})
test('late driver does not inherit bot lap records or XP for earlier laps', () => {
  const m = createMatch('apex', full.slice(0, 2), 'coast')
  const car = m.players[1]
  m.tick = 4700
  car.s = circuits.coast.length * 2 - 0.1
  car.speed = 42
  car.score = 1
  car.best = 16
  const p = joinLive(m, person(12))
  assert.equal(p.s, car.s)
  assert.equal(p.score, 1)
  step(m, new Map())
  assert.equal(p.score, 2)
  assert.equal(p.best, 0)
  assert.equal(standings(m).find((r) => r.id === p.id).score, 1)
})
function flight(ticks) {
  const m = createMatch('orbit', [person(0), person(1)], 'belt')
  const [p, q] = m.players
  m.tick = 1
  m.cores = []
  // Keep the normal charging baseline outside any pickup effects.
  m.respawns.fill(Infinity)
  Object.assign(p, { x: 7, z: -6, shield: 0 })
  Object.assign(q, { x: 7, z: 5, shield: 0 })
  const inputs = new Map([[p.id, { ...empty(), charge: true, fire: true }]])
  for (let i = 0; i < ticks; i++) step(m, inputs)
  assert.equal(p.shots, 0)
  assert.equal(p.charge, Math.min(chargeTicks, ticks))
  return { m, inputs, p, q }
}
test('short, half and full charges fire only on release, once, with capped damage', () => {
  for (const [ticks, power] of [
    [10, 1],
    [36, 2],
    [72, 3],
    [152, 3],
  ]) {
    const { m, inputs, p, q } = flight(ticks)
    inputs.set(p.id, empty())
    step(m, inputs)
    assert.equal(m.bolts[0].power, power)
    for (let i = 0; i < 20; i++) step(m, inputs)
    assert.equal(p.shots, 1)
    assert.equal(q.hp, 3 - power)
    assert.equal(p.hits, 1)
    assert.equal(p.score, power === 3 ? 3 : 0)
  }
})
test('shield, asteroid and cancellation prevent a charged knockout', () => {
  for (const reason of ['shield', 'rock', 'menu', 'disconnect']) {
    const { m, inputs, p, q } = flight(chargeTicks)
    inputs.set(p.id, empty())
    if (reason === 'rock') {
      p.x = q.x = 0
    }
    if (reason === 'shield') q.shield = 2
    if (reason === 'menu') inputs.get(p.id).cancelCharge = true
    if (reason === 'disconnect') inputs.clear()
    for (let i = 0; i < 25; i++) step(m, inputs)
    assert.equal(p.charge, 0)
    assert.equal(q.hp, 3)
    assert.equal(p.shots, ['rock', 'shield'].includes(reason) ? 1 : 0)
  }
})
test('bot skill varies within the default room and is lower on Casual', () => {
  const sims = ['casual', 'mixed', 'sharp'].map((t) => createMatch('apex', full, 'coast', 'solo', t))
  for (const sim of sims) assert.ok(new Set(sim.skill.values()).size >= 5)
  for (const p of full.slice(1)) {
    const [a, b, c] = sims.map((m) => m.skill.get(p.id))
    assert.ok(a < b && b < c)
  }
})
test('all flight maps have three accessible central pickup stations with working cooldowns', () => {
  for (const map of ['belt', 'channel', 'eye'])
    for (const size of [1, 2, 4, 9]) {
      const m = createMatch(
        'orbit',
        Array.from({ length: size }, (_, n) => person(n)),
        map,
      )
      const p = m.players[0]
      const stations = m.field.pickups
      assert.deepEqual(
        stations.map((a) => a.kind),
        ['repair', 'guard', 'overdrive'],
      )
      for (const pt of stations)
        for (const [x, z, r] of m.field.rocks) assert.ok(Math.hypot(x - pt.x, z - pt.z) > r + 2)
      m.tick = 10
      p.hp = 1
      const inputs = new Map([[p.id, empty()]])
      for (const [n, pt] of stations.entries()) {
        Object.assign(p, { x: pt.x, z: pt.z })
        step(m, inputs)
        assert.equal(m.respawns[n], m.tick + 840)
      }
      assert.equal(p.hp, 3)
      assert.ok(p.guard > 4)
      assert.equal(p.overdrive, 8)
      inputs.get(p.id).charge = true
      for (let j = 0; j < 36; j++) step(m, inputs)
      assert.equal(p.charge, 72)
      Object.assign(p, { hp: 1, x: stations[0].x, z: stations[0].z })
      step(m, inputs)
      assert.equal(p.hp, 1)
      m.tick = m.respawns[0] - 1
      step(m, inputs)
      assert.equal(p.hp, 3)
    }
})
