import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, step, standings } from '../server/match.mjs'
import { empty, walk, drive, direction, fly } from '../shared/world.mjs'
import { trace } from '../shared/trace.mjs'
import { replayView } from '../shared/view.mjs'
import { sampleInput } from '../shared/input.mjs'
import { sites, fields, flightField, circuits, obstacleLane } from '../shared/maps.mjs'
import { Scores } from '../server/scores.mjs'

const roster = Array.from({ length: 9 }, (_, n) => ({ id: 'p' + n, name: 'Office ' + n, avatar: n }))
const duel = () => createMatch('pulse', roster.slice(0, 2), 'bridge')
function shotScenario(delay, mix, fraction = 0) {
  const m = duel(),
    [p, q] = m.players
  m.tick = 0
  Object.assign(p, { x: 0.7, z: -17, shield: 0 })
  Object.assign(q, { x: -1, z: -4, shield: 0 })
  const controls = new Map([
    [p.id, { ...empty(), x: 1 }],
    [q.id, { ...empty(), x: -1, dash: true }],
  ])
  // Reproduce a player's displayed camera and a rival between two network snapshots.
  for (let k = 0; k < 4; k++) step(m, controls)
  const view = { start: 2, end: 4, t: mix, steps: 1 + fraction, x: 1, z: 0, yaw: 0 }
  const eye = { ...p }
  walk(eye, controls.get(p.id))
  const next = { ...eye }
  walk(next, controls.get(p.id))
  for (const k of ['x', 'y', 'z']) eye[k] += (next[k] - eye[k]) * fraction
  const target = { ...q }
  for (const k of ['x', 'y', 'z']) target[k] = m.history[1].positions[1][k] * (1 - mix) + mix * q[k]
  const click = {
    ...empty(),
    view,
    fire: true,
    yaw: direction(eye, target),
    pitch: Math.atan2(target.y - eye.y - 0.34, Math.hypot(target.x - eye.x, target.z - eye.z)),
  }
  for (let k = 0; k < delay; k++) step(m, controls)
  const raw = trace({ ...p, yaw: click.yaw, pitch: click.pitch }, [q]).hit
  controls.set(p.id, { ...empty(), yaw: 1.2, tap: click })
  step(m, controls)
  return { p, q, m, raw, eye, ray: m.events.find((e) => e.type === 'ray') }
}
test('a quick click keeps its rendered view, including a moving camera and a rival mid-dash', () => {
  let uncorrected = 0
  for (const delay of [0, 2, 4, 6, 8])
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const { p, q, raw, ray, eye } = shotScenario(delay, t)
      assert.equal(ray.rewound, true)
      assert.equal(p.hits, 1)
      assert.equal(q.deaths, 1)
      assert.ok(Math.abs(ray.from[0] - eye.x) < 1e-9)
      if (!raw) uncorrected++
    }
  assert.ok(uncorrected > 0)
})
test('a partial simulation tick on a high refresh display uses the same camera during rewind', () => {
  for (const fraction of [0.05, 0.42, 0.77, 0.999]) {
    const { p, eye, ray } = shotScenario(5, 0.32, fraction)
    assert.equal(ray.rewound, true)
    assert.equal(p.hits, 1)
    assert.ok(Math.abs(ray.from[0] - eye.x) < 1e-9)
  }
})
test('stale views and invalid predictions fall back to live positions', () => {
  const { p, m, ray } = shotScenario(13, 0.5)
  assert.equal(ray.rewound, false)
  assert.equal(p.hits, 0)
  for (const v of [
    { start: 13, end: 15, t: 0, steps: 200, x: 0, z: 0, yaw: 0 },
    null,
    { x: Infinity },
    200,
  ]) {
    assert.equal(replayView(m, p, { ...empty(), view: v }).rewound, false)
  }
})
test('the eye uses the newer accepted movement while the target follows the remote clock', () => {
  const m = duel(), [p,q] = m.players
  m.tick = 0
  const controls = new Map([[p.id, sampleInput({ x: 1 })], [q.id, sampleInput({ z: 1 })]])
  for (let n = 0; n < 9; n++) step(m, controls)
  const v = {start:4, end:6, t:.25, eye:[6,8,.5], steps:0, x:-1, z:0, yaw:0}
  const replay = view => replayView(m, p, { ...empty(), view })
  const seen = replay(v)
  assert.ok(seen.rewound)
  assert.equal(replayView(m,p,{...empty(),pitch:.43,view:v}).source.pitch,.43)
  const at = (tick,id) => m.history[tick-1].positions[id]
  assert.equal(seen.source.x, (at(6,0).x + at(8,0).x)/2)
  assert.equal(seen.targets[1].z, at(4,1).z + (at(6,1).z-at(4,1).z)*.25)
  const ahead = { ...v, eye:[8,8,1], steps:1 }
  assert.equal(replay(ahead).source.x, p.x)
  assert.equal(replay({...ahead, x:0, jump:true, yaw:1.3}).source.x, p.x)
  for (const eye of [[8,6,.5],[6,9,0],[6,8,1.5],[4,5,0],null,{},[8,8,NaN]])
    assert.equal(replay({...v,eye}).rewound,false)
  assert.equal(replay({...ahead, steps:2}).rewound,false)
  assert.equal(replay({...ahead, dash:true}).rewound,false)
  assert.equal(replay({...v, steps:1}).rewound,false)
  at(6,0).deaths++
  assert.equal(replay(v).rewound,false)
})
test('a quick press and release between ticks activates movement once', () => {
  for (const key of ['jump','dash']) {
    const m = duel(), p = m.players[0]
    m.tick = 1
    const tap = sampleInput({}, sampleInput({[key]:true}))
    const inputs = new Map([[p.id,tap]])
    step(m,inputs)
    assert.ok(key === 'dash' ? p.dash > 0 : p.vy > 10)
    assert.equal(tap[key+'Tap'],false)
    step(m,inputs)
    assert.equal(p.jumpHeld,false)
  }
})
test('a grazing ray beside the helmet misses and a centered one hits', () => {
  const p = { x: 0, y: 0, z: -12, pitch: 0, yaw: 0, id: 'p', mapId: 'bridge' }
  const q = { x: 0, y: 0, z: -4, id: 'q' }
  assert.equal(trace(p, [q]).hit, q.id)
  assert.equal(trace(p, [{ ...q, x: 0.32 }]).hit, null)
})
test('body hits follow the visible shoulder when a runner turns sideways', () => {
  const p = { x: 0, y: 0, z: -12, pitch: Math.atan2(-0.22, 8), yaw: 0, id: 'p', mapId: 'bridge' }
  const q = { x: 0.32, y: 0, z: -4, id: 'q', yaw: 0 }
  assert.equal(trace(p, [q]).hit, q.id)
  assert.equal(trace(p, [{ ...q, yaw: Math.PI / 2 }]).hit, null)
  assert.equal(trace(p, [{ ...q, x: 0, yaw: Math.PI / 2 }]).hit, q.id)
})
test('relay requires 180 uncontested ticks, freezes between rounds and reverses roles', () => {
  const m = createMatch('pulse', roster.slice(0, 2), 'port', 'relay')
  const [a, b] = m.players
  m.tick = 0
  Object.assign(a, { x: sites[0].x, z: 0 })
  Object.assign(b, { x: a.x + 1, z: 0 })
  const inputs = new Map([[a.id, { ...empty(), use: true }]])
  for (let n = 0; n < 40; n++) step(m, inputs)
  assert.equal(m.team.charge[0], 0)
  assert.equal(m.team.contested[0], true)
  b.z = 8
  for (let n = 0; n < 179; n++) step(m, inputs)
  assert.equal(m.team.points[0], 0)
  step(m, inputs)
  assert.equal(m.team.points[0], 1)
  assert.equal(a.score, 3)
  for (let n = 0; n < 240; n++) step(m, inputs)
  assert.equal(m.team.round, 2)
  assert.equal(m.team.attack, 1)
  assert.ok(a.z > 0 && b.z < 0)
  m.team.points[0] = 2
  m.tick = m.end - 1
  assert.ok(step(m, inputs))
  assert.equal(standings(m).find((r) => r.id === a.id).win, true)
})
test('no friendly tags, one life per relay round, and respawns in team tag', () => {
  for (const mode of ['teams', 'relay']) {
    const m = createMatch('pulse', roster.slice(0, 4), 'bridge', mode)
    const [a, b, c] = m.players
    m.tick = 0
    Object.assign(a, { x: 0, z: -18, shield: 0 })
    Object.assign(b, { x: 0, z: -6, shield: 0 })
    Object.assign(c, { x: 0, z: -11, shield: 0 })
    step(m, new Map([[a.id, { ...empty(), fire: true }]]))
    assert.equal(c.deaths, 0)
    assert.equal(b.deaths, 1)
    for (let n = 0; n < 110; n++) step(m, new Map())
    assert.equal(!!b.dead, mode === 'relay')
    assert.equal(m.team.points[0], mode === 'teams' ? 1 : 0)
  }
})
test('all flight roster sizes start clear of scenery, with cores and ship bounds inside the expanded map', () => {
  for (const id in fields)
    for (let n = 1; n <= 9; n++) {
      const m = createMatch('orbit', roster.slice(0, n), id)
      const level = flightField(id, n)
      assert.equal(m.cores.length, level.coreCount)
      for (const q of [...m.players, ...m.cores]) {
        assert.ok(Math.abs(q.x) < level.halfX && Math.abs(q.z) < level.halfZ)
        for (const [x, z, r] of level.rocks) assert.ok(Math.hypot(q.x - x, q.z - z) >= r + 1)
      }
      if (n === 9) {
        assert.equal(level.halfX, 64)
        const p = m.players[0]
        for (let k = 0; k < 60; k++) fly(p, { ...empty(), x: 1 })
        assert.equal(p.x, 63)
      }
    }
})
test('roadworks and sweepers slow a collision once and a clean jump clears the barrier', () => {
  for (const [mapId, track] of Object.entries(circuits)) {
    for (const item of track.hazards) {
      const p = createMatch('apex', [roster[0]], mapId).players[0]
      const line = item[0] * track.length
      Object.assign(p, { lane: obstacleLane(item, 45), speed: 33, s: line - 2.1 })
      drive(p, empty(), 45)
      assert.ok(p.crash && p.speed < 17)
      if (item[2] === 'jump') {
        Object.assign(p, { speed: 32, s: line - 17.1, crash: 0, fuel: 0.25 })
        drive(p, empty(), 45)
        assert.ok(p.flight > 0)
        for (let n = 0; n < 40; n++) drive(p, { ...empty(), z: 1 }, 46 + n)
        assert.ok(!p.crash && p.cleared && p.y > 1 && p.fuel > 0.45)
      }
    }
  }
})
test('released actions expire during death and the respawn starts at rest', () => {
  const m = createMatch('pulse', roster.slice(0, 2), 'gap', 'ctf')
  const p = m.players[0]
  m.tick = 5
  p.dead = .01
  p.axes = [1, 1]
  const press = sampleInput({ jump:true, dash:true, fire:true, use:true, hook:true })
  const input = sampleInput({}, press)
  const controls = new Map([[p.id, input]])
  step(m, controls)
  assert.equal(p.dead, 0)
  assert.deepEqual(p.axes, [0, 0])
  assert.equal(p.bank, Math.sign(p.z))
  assert.equal(p.bankX, p.x)
  for (const k of ['jumpTap','dashTap','tap','useTap','hookTap']) assert.equal(input[k], false)
  step(m, controls)
  assert.equal(p.shots, 0)
  assert.ok(!p.dash && !p.hook && !p.vy)
})

test('Breach ignores dash even when press and release arrive in one tick', () => {
  const m = createMatch('breach', roster.slice(0, 2), 'port')
  const p = m.players[0]
  m.tick = 5
  const controls = sampleInput({ z:1 }, sampleInput({ dash:true }))
  assert.ok(controls.dashTap)
  step(m, new Map([[p.id, controls]]))
  assert.equal(p.dash, 0)
})

test('points and practice history filter by mode', () => {
  const db = new Scores(':memory:')
  try {
    const m = createMatch('pulse', roster.slice(0, 2), 'port', 'relay')
    db.save('pulse', standings(m), Date.now(), 'port', 'relay')
    assert.equal(db.read('pulse', false, false, 'port', 'relay').board.length, 2)
    assert.equal(db.read('pulse', false, false, 'port', 'teams').history.length, 0)
  } finally {
    db.db.close()
  }
})
