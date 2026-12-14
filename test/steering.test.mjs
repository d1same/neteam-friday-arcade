import test from 'node:test'
import assert from 'node:assert/strict'
import { steer } from '../client/steering.js'
import { fly, empty } from '../shared/world.mjs'
import { createMatch } from '../server/match.mjs'

test('flight thrust, reverse, strafing and dash follow the cursor around the ship', () => {
  for (const [x, z] of [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
    [0.6, -0.8],
  ]) {
    for (const [d, w, dx, dz] of [
      [0, 1, x, z],
      [0, -1, -x, -z],
      [1, 0, -z, x],
      [-1, 0, z, -x],
    ]) {
      const p = createMatch('orbit', [{ id: 'pilot' }], 'belt').players[0]
      Object.assign(p, { x: 6, z: -7 })
      const i = { ...empty(), x: d, z: w, dash: true }
      i.yaw = steer(i, p, p.x + 10 * x, p.z + 10 * z, 0)
      assert.ok(Math.abs(i.x - dx) < 1e-8 && Math.abs(i.z - dz) < 1e-8)
      fly(p, i)
      assert.ok(p.vx * dx + p.vz * dz > 45)
    }
  }
})
test('the cockpit dead zone preserves heading and diagonal thrust never exceeds full speed', () => {
  const i = { x: 1, z: 1 }
  assert.equal(steer(i, { x: 6, z: 2 }, 6.01, 2, 1.8), 1.8)
  assert.ok(Math.abs(Math.hypot(i.x, i.z) - 1) < 1e-8)
})
