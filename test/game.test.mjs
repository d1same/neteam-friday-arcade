import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { trace } from '../shared/trace.mjs'
import { createMatch, standings, step } from '../server/match.mjs'
import { Scores } from '../server/scores.mjs'
import { empty, walk, drive, trackLength, fly, direction, rocks } from '../shared/world.mjs'

const people = Array.from({ length: 9 }, (_, n) => ({ name: 'Racer ' + n, avatar: n, id: 'p' + n }))
test('all eight boosts send a runner over the central platform to the far side', async () => {
  const { pads } = await import('../shared/world.mjs')
  for (const [x, z] of pads) {
    const p = createMatch('pulse', people).players[0]
    const nearSide = 1 - 2 / Math.hypot(x, z)
    Object.assign(p, { x: x * nearSide, z: z * nearSide })
    let top = 0
    for (let n = 0; n < 104; n++) {
      walk(p, empty())
      top = Math.max(top, p.y)
    }
    assert.ok(top > 10)
    assert.ok((x * p.x + z * p.z) / Math.hypot(x, z) < -15)
  }
})
test('rays stop on cover and hit the nearest visible rival only', () => {
  const p = { x: 0, z: -8, y: 0, pitch: 0, yaw: 0, id: 'one' }
  const target = { x: 0, z: 8, y: 0, id: 'two' }
  assert.equal(trace(p, [target]).hit, null)
  assert.equal(trace(p, [target]).to[2], -4)
  const a = { ...target, z: -5 },
    b = { ...a, id: 'closer', z: -6 }
  assert.equal(trace(p, [a, b]).hit, 'closer')
  assert.equal(trace(p, [{ ...a, x: 1 }]).hit, null)
  assert.equal(trace({ ...p, yaw: direction(p, target) }, [a]).hit, 'two')
})
test('server validates the displayed frame and cooldown, credits one tag and respawns', () => {
  const m = createMatch('pulse', people.slice(0, 2))
  const [p, q] = m.players
  Object.assign(p, { x: 0, z: -8, shield: 0 })
  Object.assign(q, { x: 0, z: -5, shield: 0 })
  const inputs = new Map()
  m.tick = 0
  step(m, inputs)
  q.x = 3
  inputs.set(p.id, { ...empty(), fire: true, view: 1 })
  step(m, inputs)
  assert.deepEqual([p.hits, p.shots, p.score, q.deaths], [1, 1, 1, 1])
  step(m, inputs)
  assert.equal(p.shots, 1)
  inputs.clear()
  for (let n = 0; n < 102; n++) step(m, inputs)
  assert.equal(q.dead, 0)
  assert.ok(q.shield)
})
test('race distance, nitro, laps and finishing order', () => {
  const m = createMatch('apex', people)
  const p = m.players[0]
  drive(p, { ...empty(), z: 1, dash: true })
  assert.ok(p.fuel < 1 && p.turbo)
  const inputs = new Map(m.players.map((q) => [q.id, { ...empty(), z: 1 }]))
  while (!step(m, inputs)) m.events = []
  assert.equal(standings(m).length, 9)
  assert.ok(m.players.every((p) => p.s >= 3 * trackLength && p.best > 0 && p.finish > p.best * 2))
  assert.ok(standings(m)[0].win)
})
test('ships collide with rocks, collect cores and stop at the score limit', () => {
  const m = createMatch('orbit', people.slice(0, 2)),
    p = m.players[0]
  m.tick = 0
  p.x = 1
  p.z = 0
  fly(p, empty())
  assert.ok(Math.hypot(p.x, p.z) >= rocks.at(-1)[2] + 1)
  p.score = 59
  m.cores = [{ x: p.x, z: p.z }]
  assert.ok(step(m, new Map()))
  assert.equal(p.score, 60)
})
test('nine bots complete each mode with finite positions', () => {
  for (const game of ['pulse', 'apex', 'orbit']) {
    const m = createMatch(
      game,
      people.map((p) => ({ ...p, bot: true })),
    )
    const inputs = new Map()
    while (!step(m, inputs)) m.events = []
    assert.ok(m.players.every((p) => Number.isFinite(p.x + p.z + p.score)))
    assert.ok(standings(m)[0].score > 0)
  }
})
test('SQLite restart keeps rankings, separate practice, time and game filters', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'neteam-scores-')),
    file = join(tmp, 'db')
  try {
    let scores = new Scores(file)
    const m = createMatch('pulse', people.slice(0, 3))
    m.players[0].score = 4
    m.players[2].bot = true
    const rows = standings(m)
    scores.save('pulse', rows)
    scores.save('pulse', rows, Date.now() - 8 * 86400000)
    scores.save('orbit', rows.slice(0, 1))
    scores.db.close()
    scores = new Scores(file)
    assert.equal(scores.read('', false, false).board.length, 2)
    assert.equal(scores.read('', false, false).board[0].wins, 2)
    assert.equal(scores.read('', true, false).board[0].score, 4)
    assert.equal(scores.read('orbit', false, false).history.length, 0)
    assert.equal(scores.read('orbit', false, true).history.length, 1)
    assert.equal(scores.read('pulse', false, false).history[0].results[2].bot, true)
    scores.db.close()
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
})
