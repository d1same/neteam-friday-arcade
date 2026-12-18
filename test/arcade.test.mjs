import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, step } from '../server/match.mjs'
import { fluxTick } from '../server/flux.mjs'
import { sampleInput } from '../shared/input.mjs'
import { circuits, fields } from '../shared/maps.mjs'
import { empty } from '../shared/world.mjs'

function game(game, map, mode, n = 2, bots = false) {
  const m = createMatch(game, Array.from({ length: n }, (_, i) => ({ id: 'p' + i, avatar: i, bot: bots })), map, mode)
  m.tick = 0
  return m
}
const race = () => game('apex', 'coast', 'clash')
const run = (m, ticks, input = {}) => {
  const inputs = new Map([['p0', { ...empty(), ...input }]])
  for (let i = 0; i < ticks; i++) step(m, inputs)
}
test('clash pickup rows repeat on every lap and never replace a held item', () => {
  for (const [map, track] of Object.entries(circuits)) {
    const m = game('apex', map, 'clash', 1)
    const p = m.players[0]
    for (let lap = 0; lap < 3; lap++) {
      for (const row of track.drops) {
        Object.assign(p, { s: row.s + lap * track.length - 0.05, speed: 30, lane: 5, item: '' })
        run(m, 1)
        assert.equal(p.item, row.items[2])
        p.s = row.s + lap * track.length - 0.05
        p.lane = 0
        run(m, 1)
        assert.equal(p.item, row.items[2])
      }
    }
  }
})
test('short E input survives a packet and does not redeploy while held', () => {
  const m = race(), [p] = m.players
  p.item = 'shield'
  run(m, 1, sampleInput({ use: false }, sampleInput({ use: true })))
  assert.equal(p.guard, 300)
  p.item = 'leap'
  run(m, 1, { use: true })
  assert.ok(p.y > 0)
  p.item = 'trap'
  run(m, 30, { use: true })
  assert.equal(p.item, 'trap')
})
test('seeker locks its final lane, respects a shield and rewards a dodge', () => {
  for (const action of ['dodge', 'block', 'spin']) {
    const m = race(), [p, q] = m.players
    p.item = 'seeker'
    Object.assign(q, { s: 20, lane: 0, speed: 12, guard: action === 'block' ? 200 : 0 })
    run(m, 50, { fire: true })
    assert.equal(m.bolts[0].target, q.id)
    if (action === 'dodge') q.lane = 5
    run(m, 28)
    assert.equal(m.bolts.length, 0)
    assert.equal(m.events.at(-1).type, action)
    assert.equal(q.guard, 0)
  }
})
test('mines arm behind the driver and respect airborne opponents', () => {
  for (const jump of [false, true]) {
    const m = race(), [p, q] = m.players
    Object.assign(p, { s: 42, item: 'trap', speed: 30, lane: 0 })
    Object.assign(q, { s: 30, lane: 0, speed: 30, flight: jump ? 28 : 0 })
    run(m, 24, { use: true })
    assert.equal(!!q.spin, !jump)
    assert.equal(p.spin, 0)
  }
})
test('draft, charged drift and trailing surge each award boost', () => {
  const m = race(), [p, q] = m.players
  Object.assign(p, { s: 0, lane: 0, speed: 28 })
  Object.assign(q, { s: 11, lane: 0, speed: 28 })
  run(m, 43)
  assert.ok(p.boost > 0)
  q.s += 110
  run(m, 34, { jump: true, x: 0.4 })
  run(m, 1)
  assert.equal(m.events.at(-1).type, 'drift')
  p.item = 'surge'
  run(m, 1, { use: true })
  assert.ok(p.boost > 2)
})
test('Flux Run rewards only a full second alone and pauses while moving', () => {
  const m = game('orbit', 'eye', 'flux')
  const [p, q] = m.players
  for (const u of [p, q]) Object.assign(u, m.route[0])
  fluxTick(m, m.players)
  for (let t = 1; t <= 140; t++) {
    if (t === 81) q.x += 20
    m.tick = t
    fluxTick(m, m.players)
    assert.equal(p.score, t === 140 ? 1 : 0)
  }
  m.tick = 690
  fluxTick(m, m.players)
  assert.ok(m.flux.moving)
  assert.equal(m.flux.owner, undefined)
  assert.ok(Math.abs(m.flux.x - (m.route[0].x + m.route[1].x) / 2) < 1e-9)
})
test('timed reflection returns a fully charged bolt with credit to the defender', () => {
  const m = game('orbit', 'channel', 'flux')
  const [p, q] = m.players
  Object.assign(p, { x: 0, z: 0, shield: 0 })
  Object.assign(q, { x: 9, z: 0, shield: 0 })
  m.bolts.push({ id: q.id, x: 2, z: 0, vx: -61, vz: 0, power: 3, life: 0.1 })
  run(m, 1, { use: true })
  assert.equal(m.bolts[0].id, p.id)
  run(m, 29, { use: true })
  assert.ok(q.dead && p.hits === 1 && p.hp === 3)
  assert.equal(p.reflect, 0)
  run(m, 1)
  run(m, 1, { use: true })
  assert.equal(p.reflect, 0)
})
test('full charge splashes nearby rivals once and respects shield and distance', () => {
  const m = game('orbit', 'channel', 'flux', 5)
  const [p, direct, near, shield, far] = m.players
  for (const [i, q] of m.players.entries())
    Object.assign(q, { x: [-7,0,4,3,9][i], z: 0, shield: q === shield ? 1 : 0 })
  m.bolts.push({ id: p.id, x: -1, z: 0, vx: 60, vz: 0, power: 3, life: 1 })
  run(m, 1)
  assert.equal(direct.deaths, 1)
  assert.equal(near.hp, 2)
  assert.ok(near.vx > 0)
  assert.equal(shield.hp + far.hp + p.hp, 9)
  assert.equal(m.events.filter(e => e.type === 'shock').length, 1)
})
test('nine drivers and pilots play every new circuit and sector with finite positions', () => {
  for (const map of [...Object.keys(circuits), ...Object.keys(fields)]) {
    const m = circuits[map] ? game('apex', map, 'clash', 9, true) : game('orbit', map, 'flux', 9, true)
    run(m, 1200)
    if (m.route) for (const p of m.route) {
      assert.ok(m.field.rocks.every(([x,z,r]) => Math.hypot(p.x-x,p.z-z) > r + 1.1))
    }
    assert.ok(m.events.some(e => e.type === (m.route ? 'flux' : 'deploy')), map)
    for (const p of m.players) assert.ok(Number.isFinite(m.route ? p.x + p.z : p.lane + p.s))
  }
})
