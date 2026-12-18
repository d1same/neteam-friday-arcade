import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { Scores } from '../server/scores.mjs'
import { maps, arenas, circuits, nextGate } from '../shared/maps.mjs'
import { createMatch, step, standings } from '../server/match.mjs'
import { drive, walk, empty } from '../shared/world.mjs'
import { trace } from '../shared/trace.mjs'

const roster = Array.from({ length: 9 }, (_, n) => ({
  bot: true,
  name: 'Bot ' + n,
  avatar: n,
  id: String(n),
}))
const walker = (x, z, y = 0) => ({ ...createMatch('pulse', [roster[0]], 'bridge').players[0], x, z, y })
function advance(p, n, yaw = 0) {
  for (let j = 0; j < n; j++) walk(p, { ...empty(), z: 1, yaw })
}
test('all four staircases climb to a walkable deck, with a separate path below', () => {
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const p = walker(i * 19, j * 22)
      advance(p, 122, j === 1 ? Math.PI : 0)
      assert.equal(p.y, 6)
      advance(p, 204, (-i * Math.PI) / 2)
      assert.equal(p.y, 6)
      assert.ok(p.x * i < -17)
    }
  const runner = walker(0, -17)
  advance(runner, 186)
  assert.ok(runner.z > 16)
  assert.equal(runner.y, 0)
  const inside = walker(-18, 3, 6)
  walk(inside, { ...empty(), dash: true })
  inside.vy = 22
  for (let k = 0; k < 45; k++) {
    walk(inside, empty())
    assert.ok(inside.y + 1.93 <= 10.851)
  }
})
test('Skybridge blocks a beam through the deck but leaves both lanes open', () => {
  for (const y of [0, 6]) {
    const p = walker(0, -2, y),
      target = { ...walker(0, 2, y), id: 'other' }
    p.yaw = 0
    assert.equal(trace(p, [target]).hit, 'other')
  }
  const p = walker(0, 0)
  p.pitch = Math.PI / 2
  const result = trace(p, [{ ...walker(0, 0, 6), id: 'other' }])
  assert.equal(result.hit, null)
  assert.ok(Math.abs(result.to[1] - 5.25) < 0.001)
})
test('all eight Skybridge pads reach either the roofs or the bridge', () => {
  for (const [x, z] of arenas.bridge.pads) {
    const p = walker(x, z)
    for (let n = 0; n < 130; n++) {
      walk(p, empty())
      if (!p.vy) break
    }
    assert.equal(p.y, Math.abs(x) > 10 ? 11.6 : 6)
  }
})
test('crossing a gate boosts the correct lane only once, a miss slows the driver, and ice reduces grip', () => {
  for (const mapId of ['neon', 'pass']) {
    const track = circuits[mapId]
    for (const [f, lane] of track.gates) {
      const p = {
        ...createMatch('apex', [roster[0]], mapId).players[0],
        s: f * track.length - 0.08,
        speed: 40,
        lane,
        fuel: 0.3,
      }
      const q = { ...p, lane: -lane }
      assert.equal(nextGate(track, p.s).lane, lane)
      drive(p, empty())
      drive(q, empty())
      assert.ok(p.clean && q.miss && p.speed > q.speed * 1.8)
      drive(p, empty())
      assert.ok(p.fuel > 0.6 && p.fuel < 0.61)
    }
  }
  const track = circuits.pass,
    [f, lane] = track.slicks[0]
  const p = { ...createMatch('apex', [roster[0]], 'pass').players[0], s: f * track.length, lane, speed: 25 }
  const q = { ...p, lane: 5 }
  for (const who of [p, q]) drive(who, { ...empty(), x: 1 })
  assert.ok(p.ice && !q.ice && Math.abs(p.side) < Math.abs(q.side))
})
test('every map supports a nine-player simulation and all active racing circuits can finish', () => {
  for (const [game, selection] of Object.entries(maps))
    for (const mapId of Object.keys(selection)) {
      const m = createMatch(game, roster, mapId)
      const inputs = new Map()
      if (game === 'orbit')
        for (const p of m.players)
          for (const [x, z, r] of selection[mapId].rocks) assert.ok(Math.hypot(p.x - x, p.z - z) >= r + 1)
      if (game === 'pulse')
        for (const p of m.players)
          for (const [x, z, w, d, h, base = 0] of selection[mapId].blocks)
            assert.ok(
              p.y >= h ||
                p.y + 1.93 <= base ||
                Math.abs(p.x - x) >= w / 2 + 0.38 ||
                Math.abs(p.z - z) >= d / 2 + 0.38,
            )
      let complete = false
      for (let n = 0; n < 15000; n++) {
        if (step(m, inputs)) {
          complete = true
          break
        }
        m.events.length = 0
      }
      assert.ok(complete)
      for (const p of m.players) {
        assert.equal(p.mapId, mapId)
        assert.ok([p.x, p.y, p.z, p.s ?? 0, p.lane ?? 0].every(Number.isFinite))
      }
      if (game === 'apex') assert.ok(standings(m)[0].finish > 0)
    }
})
test('existing score tables migrate, map filters survive a restart, and all-map rankings keep old scores', () => {
  const dir = mkdtempSync(join(tmpdir(), 'neteam-upgrade-'))
  let db
  try {
    const path = join(dir, 'test.db')
    db = new DatabaseSync(path)
    db.exec(
      "CREATE TABLE matches(id INTEGER PRIMARY KEY, ended INTEGER,game TEXT,ranked INTEGER,results TEXT); INSERT INTO matches VALUES(1,1,'pulse',0,'[]')",
    )
    db.close()
    let scores = new Scores(path)
    db = scores.db
    assert.equal(scores.read('pulse', false, true).history[0].mapId, 'plaza')
    const player = { ...roster[0], bot: false }
    for (const id of ['coast', 'neon']) {
      const m = createMatch('apex', [player], id)
      m.players[0].best = id === 'coast' ? 21 : 38
      scores.save('apex', standings(m), Date.now(), id)
    }
    db.close()
    scores = new Scores(path)
    db = scores.db
    assert.equal(scores.read('apex', false, true).board[0].played, 2)
    assert.equal(scores.read('apex', false, true, 'neon').board[0].best, 38)
    assert.equal(scores.read('apex', false, true, 'pass').history.length, 0)
  } finally {
    if (db?.isOpen) db.close()
    rmSync(dir, { force: true, recursive: true })
  }
})
