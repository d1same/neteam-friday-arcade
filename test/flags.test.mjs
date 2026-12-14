import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, joinLive, standings, step } from '../server/match.mjs'
import { arenas, fields } from '../shared/maps.mjs'
import { empty, floorAt } from '../shared/world.mjs'

const person = (i) => ({ id: 'P' + i, name: 'Player ' + i, avatar: i % 9 })
const inputs = new Map()
function game(game, map, count = 2, attacker = -1) {
  const roster = Array.from({ length: count }, (_, i) => ({ ...person(i), bot: i === attacker }))
  const m = createMatch(game, roster, map, 'ctf')
  m.tick = 0
  return m
}
function move(p, x, z, y = 0) {
  Object.assign(p, { x, y, z, vx: 0, vy: 0, vz: 0, shield: 0 })
}
function home(p, flag) {
  move(p, flag.homeX, flag.homeZ)
}
function reset(flag) {
  assert.equal(flag.carrier, null)
  assert.equal(flag.returnAt, 0)
  assert.equal(flag.x, flag.homeX)
  assert.equal(flag.z, flag.homeZ)
  assert.equal(flag.y, 0)
}

test('CTF bases and five starting slots are clear on every arena and flight field', () => {
  for (const key of ['pulse', 'orbit']) {
    for (const map of Object.keys(key === 'pulse' ? arenas : fields)) {
      for (const count of [2, 3, 6, 9]) {
        const m = game(key, map, count)
        assert.equal(m.end, 240 * 60)
        assert.equal(m.team.mode, 'ctf')
        assert.deepEqual(m.team.points, [0, 0])
        assert.equal(m.players.filter((q) => q.team === 0).length, Math.ceil(count / 2))
        assert.equal(m.cores.length, 0)
        assert.equal(new Set(m.players.map((q) => [q.x, q.z].join(','))).size, count)
        for (const p of [...m.players, ...m.team.flags]) {
          if (m.field) {
            for (const [x, z, r] of m.field.rocks) assert.ok(Math.hypot(x - p.x, z - p.z) > r + 1)
          } else {
            assert.equal(floorAt(p.x, p.z, 0.38, map), 0, map)
            for (const [x, z] of arenas[map].pads) assert.ok(Math.hypot(x - p.x, z - p.z) > 2.15)
          }
        }
      }
    }
  }
})

test('a bot can steal and deliver through real physics on all maps, including the largest flight layouts', () => {
  for (const key of ['pulse', 'orbit']) {
    for (const map of Object.keys(key === 'pulse' ? arenas : fields)) {
      for (const count of key === 'pulse' ? [2] : [2, 4, 8]) {
        const m = game(key, map, count, 0)
        while (!m.team.points[0] && m.tick < 45 * 60) step(m, inputs)
        assert.equal(m.team.points[0], 1, map + ' / ' + count)
        assert.deepEqual(
          m.events.filter((e) => e.type === 'flag').map((e) => e.action),
          ['take', 'capture'],
        )
        reset(m.team.flags[1])
      }
    }
  }
})

test('each Airgap bot lane clears the canyon and reaches the flag', () => {
  for (const i of [1, 2, 3, 4, 5]) {
    const m = game('pulse', 'gap', 6, i)
    while (!m.team.points[i % 2] && m.tick < 25 * 60) step(m, inputs)
    assert.equal(m.team.points[i % 2], 1, 'player ' + i)
  }
})

test('both flags can travel, but a runner needs their flag home to score', () => {
  const m = game('pulse', 'plaza')
  const [a, b] = m.players,
    [cyan, amber] = m.team.flags
  home(a, amber)
  home(b, cyan)
  step(m, inputs)
  assert.equal(amber.carrier, a.id)
  assert.equal(cyan.carrier, b.id)
  assert.deepEqual(m.team.points, [0, 0])
  home(a, cyan)
  move(b, 6, -31)
  step(m, inputs)
  assert.equal(cyan.x, b.x)
  assert.equal(cyan.z, b.z)
  assert.deepEqual(m.team.points, [0, 0])
  b.dead = 1.65
  step(m, inputs)
  assert.equal(cyan.carrier, null)
  assert.equal(cyan.returnAt, m.tick + 12 * 60)
  assert.deepEqual(m.team.points, [0, 0])
  move(a, 6, -31)
  step(m, inputs)
  reset(cyan)
  assert.equal(a.score, 1)
  home(a, cyan)
  step(m, inputs)
  reset(amber)
  assert.equal(a.score, 6)
  assert.deepEqual(m.team.points, [1, 0])
  assert.deepEqual(
    m.events.filter((e) => e.type === 'flag').map((e) => e.action),
    ['take', 'take', 'drop', 'return', 'capture'],
  )
})

test('a flight knockout drops the flag for exactly twelve seconds unless recovered', () => {
  const m = game('orbit', 'belt')
  const [a, b] = m.players,
    [, flag] = m.team.flags
  home(a, flag)
  step(m, inputs)
  move(a, 7, -5)
  m.bolts.push({ id: b.id, x: 7, z: -5, vx: 0, vz: 0, power: 3, life: 1 })
  step(m, inputs)
  assert.ok(a.dead)
  assert.equal(flag.x, 7)
  assert.equal(flag.z, -5)
  assert.equal(flag.returnAt, m.tick + 720)
  const deadline = flag.returnAt
  while (m.tick < deadline - 1) step(m, inputs)
  assert.equal(flag.x, 7)
  step(m, inputs)
  reset(flag)
  assert.equal(b.score, 3)
  assert.deepEqual(m.team.points, [0, 0])
})

test('dropped flags respect platform height and can be picked up by the next teammate', () => {
  const m = game('pulse', 'bridge', 3)
  const [a, , c] = m.players,
    [, flag] = m.team.flags
  home(a, flag)
  step(m, inputs)
  move(a, 0, 0, 8)
  move(c, 0, 0)
  a.dead = 1.65
  step(m, inputs)
  assert.equal(flag.y, 6)
  assert.equal(flag.carrier, null)
  move(c, 0, 0, 6)
  step(m, inputs)
  assert.equal(flag.carrier, c.id)
  assert.equal(flag.returnAt, 0)
})

test('normal airborne crossings carry the flag, but missing a roof, leaving or being tagged over the void returns it', () => {
  for (const scenario of ['fall', 'leave', 'tag']) {
    const m = game('pulse', 'gap', 4)
    const p = m.players[0],
      flag = m.team.flags[1]
    home(p, flag)
    step(m, inputs)
    move(p, 0, 0, 7)
    step(m, inputs)
    assert.equal(flag.carrier, p.id)
    if (scenario === 'fall') p.y = -1
    if (scenario === 'leave') p.left = true
    if (scenario === 'tag') p.dead = 1.65
    step(m, inputs)
    reset(flag)
  }
})

test('teammates neither take damage nor block shots in either game', () => {
  for (const [key, map] of [
    ['pulse', 'plaza'],
    ['orbit', 'channel'],
  ]) {
    const m = game(key, map, 3)
    const [p, enemy, friend] = m.players
    const z = key === 'pulse' ? -36 : 0
    move(p, -7, z)
    move(friend, -3, z)
    move(enemy, 2, z)
    step(m, new Map([[p.id, { ...empty(), yaw: Math.PI / 2, fire: true }]]))
    for (let i = 0; i < 18; i++) step(m, inputs)
    assert.equal(friend.dead, 0)
    assert.equal(friend.hp, 3)
    assert.equal(p.hits, 1)
    assert.ok(enemy.dead || enemy.hp < 3)
    assert.deepEqual(m.team.points, [0, 0])
  }
})

test('three deliveries end a match and determine the winning side ahead of personal points', () => {
  for (const [key, map] of [
    ['pulse', 'port'],
    ['orbit', 'eye'],
  ]) {
    const m = game(key, map, 4)
    const [a, b] = m.players,
      [cyan, amber] = m.team.flags
    b.score = 76
    for (let i = 1; i <= 3; i++) {
      home(a, amber)
      assert.equal(step(m, inputs), false)
      home(a, cyan)
      assert.equal(step(m, inputs), i === 3)
    }
    assert.equal(a.score, 15)
    const results = standings(m)
    assert.equal(results[0].id, a.id)
    assert.equal(results.filter((r) => r.win).length, 2)
    assert.equal(results.find((r) => r.id === b.id).win, false)
  }
  const tied = game('orbit', 'channel')
  tied.tick = tied.end - 1
  assert.ok(step(tied, inputs))
  assert.ok(standings(tied).every((row) => !row.win))
})

test('late pilots join the appropriate side with the original field and no inherited flag', () => {
  const m = game('orbit', 'eye', 2, 1)
  const field = m.field,
    flag = m.team.flags[0]
  home(m.players[1], flag)
  step(m, inputs)
  assert.equal(flag.carrier, m.players[1].id)
  const p = joinLive(m, person(3))
  assert.equal(p.team, 1)
  assert.equal(p.x, field.halfX - 2)
  step(m, inputs)
  reset(flag)
  assert.equal(m.field, field)
  assert.equal(joinLive(m, person(4)).team, 0)
  assert.equal(joinLive(m, person(5)).team, 1)
})

test('substitutions balance human players and leave an active carrier in place when another seat is free', () => {
  const roster = Array.from({ length: 5 }, (_, i) => ({ ...person(i), bot: i !== 0 }))
  const m = createMatch('pulse', roster, 'plaza', 'ctf')
  m.tick = 0
  const carrier = m.players[1],
    flag = m.team.flags[0]
  home(carrier, flag)
  step(m, inputs)
  assert.equal(flag.carrier, carrier.id)
  m.players[3].dead = 1.65
  assert.equal(joinLive(m, person(10)).team, 1)
  assert.equal(m.players[1], carrier)
  step(m, inputs)
  assert.equal(flag.carrier, carrier.id)
  assert.equal(joinLive(m, person(11)).team, 0)
  assert.equal(joinLive(m, person(12)).team, 1)
})
