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
