import test from 'node:test'
import assert from 'node:assert/strict'
import { arenas } from '../shared/maps.mjs'
import { floorAt, walk, empty } from '../shared/world.mjs'
import { createMatch, step } from '../server/match.mjs'
const make = () => createMatch('pulse', [{ id: 'one' }], 'gap').players[0]

test('Airgap has no central geometry and all six lanes land clear of the return pads', () => {
  const map = arenas.gap
  assert.equal(map.pads.length, 6)
  assert.ok(map.blocks.every(([, z, , d]) => Math.abs(z) - d / 2 >= 14))
  assert.ok(floorAt(0, 0, 0, 'gap') < -10)
  for (const [x, z] of map.pads)
    for (const offset of [-2, 0, 2]) {
      const p = { ...make(), x, z: z + offset }
      walk(p, empty())
      assert.ok(p.vy > 15)
      for (let n = 0; n < 135; n++) walk(p, empty())
      assert.equal(p.y, 0)
      assert.ok(p.z * Math.sign(z) < -21)
      assert.ok(Math.abs(p.x - x) < 1)
    }
})
test('grapple crosses open air, releases, respects solid cover and ignores the sky', () => {
  const p = { ...make(), x: 0, z: -25 }
  const tap = { ...empty(), hook: true }
  walk(p, { ...tap, pitch: 1.3 })
  assert.equal(p.hook, null)
  walk(p, empty())
  walk(p, tap)
  assert.equal(p.hook[2], 40)
  for (let n = 0; n < 145; n++) walk(p, empty())
  assert.ok(p.z > 30 && p.z < 40)
  assert.equal(p.hook, null)
  const q = { ...make(), x: 9, z: -32 }
  walk(q, tap)
  assert.equal(q.hook[2], -23.5)
  walk(q, empty())
  walk(q, tap)
  assert.equal(q.hook, null)
  assert.ok(q.hookCool > 0)
})
test('grapple can be steered and a dash releases it', () => {
  const p = { ...make(), x: 0, z: -25 }
  walk(p, { ...empty(), hook: true, x: 1 })
  assert.ok(p.hook && p.vx < 0 && p.vz > 20)
  walk(p, { ...empty(), dash: true })
  assert.equal(p.hook, null)
})
test('a fall returns the runner to the same side and lane, clear of pads and offices', () => {
  for (const side of [-1, 1]) for (const x of [-42, -28, -14, 0, 14, 28, 42]) {
    const m = createMatch('pulse', [{id:'runner'}], 'gap')
    m.tick = 2
    const p = m.players[0]
    Object.assign(p, { x, z: side * 26 })
    step(m, new Map())
    Object.assign(p, { x: -x, y: -11, z: 0, vy: -15 })
    step(m, new Map())
    assert.equal(p.x, Math.max(-32, Math.min(x, 32)))
    assert.equal(p.z, side * 26)
    assert.equal(floorAt(p.x, p.z, .38, 'gap'), 0)
    assert.equal(m.events.filter(e => e.type === 'recover').length, 1)
    step(m, new Map())
    assert.equal(p.y, 0)
    assert.equal(p.deaths, 0)
  }
})
test('all Airgap game modes complete with bots', () => {
  for (const mode of ['solo', 'teams', 'relay']) {
    const m = createMatch(
      'pulse',
      Array.from({ length: 9 }, (_, i) => ({ id: 'b' + i, bot: true })),
      'gap',
      mode,
    )
    const controls = new Map()
    let over = false
    for (let i = 0; i < 21000 && !over; i++) {
      over = step(m, controls)
      m.events = []
    }
    assert.ok(over)
    assert.ok(m.players.some((p) => p.hits))
    if (m.team) assert.ok(Math.max(...m.team.points) > 0)
  }
})
