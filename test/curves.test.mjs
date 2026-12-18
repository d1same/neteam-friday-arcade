import test from 'node:test'
import assert from 'node:assert/strict'
import { arenas } from '../shared/maps.mjs'
import { trace } from '../shared/trace.mjs'
import { floorAt, overlap } from '../shared/world.mjs'

const player = { id: 'me', mapId: 'gap', x: 10.2, y: 0, z: -28, pitch: 0, yaw: 0 }
test('laser and grapple meet the actual Airgap turbine radius', () => {
  for (const dx of [0, 0.43, 1.2, 1.49]) {
    const p = { ...player, x: 9 + dx }
    const z = -22 - Math.sqrt(1.5 ** 2 - dx ** 2)
    const shot = trace(p, [])
    assert.ok(Math.abs(shot.to[2] - z) < 1e-8)
    assert.deepEqual(trace(p, [], true), shot.to)
  }
})
test('a diagonal shot through the removed corner reaches the player behind it', () => {
  const p = { ...player, x: 8, z: -25.5, yaw: Math.PI / 4 }
  const q = { id: 'other', x: 12, z: -21.5, y: 0 }
  assert.equal(trace(p, [q]).hit, 'other')
  assert.equal(trace({ ...p, z: -24.8 }, [{ ...q, z: -20.8 }]).hit, null)
})
test('movement, landing and overhead shots agree with the rounded rim', () => {
  const turbine = arenas.gap.blocks.find(([x,z]) => x === 9 && z === -22)
  for (const [d, solid] of [[1.24,true],[1.4,false]]) {
    const x = 9+d, z = -22-d
    assert.equal(overlap(x,z,.38,turbine),solid)
    assert.equal(floorAt(x,z,.38,'gap'),solid ? 1.75 : 0)
  }
  for (const [d, expected] of [[1,1.75],[1.12,0]]) {
    const down = {...player,x:9+d,z:-22-d,y:5,pitch:-Math.PI/2}
    assert.ok(Math.abs(trace(down,[]).to[1]-expected)<1e-8)
  }
})
test('rounded footprints fit the original envelope and preserve walkable stair edges', () => {
  for (const level of Object.values(arenas)) {
    assert.ok(level.blocks.some(b => b[7] > 0))
    for (const b of level.blocks) {
      if (b[6] === 'step') assert.equal(b[7], undefined)
      if (b[7]) assert.ok(b[7] <= Math.min(b[2],b[3])/2)
    }
  }
})
