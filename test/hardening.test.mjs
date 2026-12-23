import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createMatch, step, standings, departedHumans } from '../server/match.mjs'
import { empty } from '../shared/world.mjs'
import { Scores } from '../server/scores.mjs'
import { TeamRadio } from '../server/voice.mjs'

test('Cup hardEnd caps Breach and Relay matches at 90 seconds across rounds', () => {
  const roster = [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ]
  const m = createMatch('breach', roster, 'port', 'relay')
  m.hardEnd = 60 * 90
  m.end = Math.min(m.end, m.hardEnd)
  let ended = false
  let ticks = 0
  while (!ended && ticks < 60 * 120) {
    ended = step(m, new Map())
    m.events.length = 0
    ticks++
  }
  assert.equal(ended, true)
  assert(m.tick <= 60 * 90 + 1, `expected match to end by 90s cap, ended at tick ${m.tick}`)
})

test('Leaving a Survival match does not restore shared team lives', () => {
  const roster = [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ]
  const m = createMatch('orbit', roster, 'canyon', 'survival')
  m.tick = 1
  m.players[0].deaths = 5
  step(m, new Map())
  assert.match(m.event.label, /\b1 LIVES\b/)
  m.players[0].left = true
  step(m, new Map())
  assert.match(m.event.label, /\b1 LIVES\b/)
})

test('Scores.board returns cached top rows and invalidates on save', () => {
  const dir = mkdtempSync(join(tmpdir(), 'arcade-scores-'))
  let scores
  try {
    scores = new Scores(join(dir, 'arcade.db'))
    scores.save('pulse', [
      { id: 'a', name: 'Alice', avatar: 0, bot: false, win: true, xp: 50, score: 10, hits: 5, shots: 10, deaths: 1, top: 3 },
      { id: 'b', name: 'Bob', avatar: 1, bot: false, win: false, xp: 20, score: 4, hits: 2, shots: 8, deaths: 3, top: 1 },
    ])
    const first = scores.board('pulse', false, false, 10)
    assert.equal(first.length, 2)
    assert.equal(first[0].name, 'Alice')
    assert.strictEqual(scores.board('pulse', false, false, 10), first)
    scores.save('pulse', [
      { id: 'a', name: 'Alice', avatar: 0, bot: false, win: false, xp: 10, score: 2, hits: 1, shots: 5, deaths: 4, top: 1 },
      { id: 'b', name: 'Bob', avatar: 1, bot: false, win: true, xp: 90, score: 15, hits: 9, shots: 10, deaths: 0, top: 5 },
    ])
    const updated = scores.board('pulse', false, false, 10)
    assert.notStrictEqual(updated, first)
    assert.equal(updated[0].name, 'Bob')
  } finally {
    scores?.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('TeamRadio token bucket allows small packet bursts without dropping audio', () => {
  const m = createMatch('pulse', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 'plaza', 'teams')
  m.players[0].team = 0
  m.players[1].team = 0
  const u1 = { id: 'a', game: 'pulse', ws: { readyState: 1 } }
  const u2 = { id: 'b', game: 'pulse', ws: { readyState: 1 } }
  const rooms = new Map([['pulse', { match: m }]])
  const radio = new TeamRadio(rooms)
  const sent = []
  const ws1 = { readyState: 1, bufferedAmount: 0, close() {}, once() {}, send() {} }
  const ws2 = { readyState: 1, bufferedAmount: 0, close() {}, once() {}, send(buf) { sent.push(buf) } }
  const t1 = radio.request(u1)
  const t2 = radio.request(u2)
  assert.equal(radio.connect(ws1, t1), u1)
  assert.equal(radio.connect(ws2, t2), u2)
  const pcm = Buffer.alloc(1200)
  radio.talk(u1, ws1, pcm)
  radio.talk(u1, ws1, pcm)
  assert.equal(sent.length, 2)
})

test('Quitting a 1v1 match preserves the winner as ranked and records a loss for the leaver', () => {
  const dir = mkdtempSync(join(tmpdir(), 'arcade-leaver-'))
  let scores
  try {
    scores = new Scores(join(dir, 'arcade.db'))
    const m = createMatch('pulse', [{ id: 'a', name: 'Alice' }, { id: 'b', name: 'Bob' }], 'plaza', 'solo')
    m.tick = 1
    step(m, new Map())
    m.players[0].score = 5
    m.players[1].score = 1
    m.players[1].left = true
    const rows = standings(m)
    assert.equal(rows.length, 1)
    assert.equal(rows[0].win, true)
    const leavers = departedHumans(m, rows)
    assert.equal(leavers.length, 1)
    assert.equal(leavers[0].id, 'b')
    assert.equal(leavers[0].win, false)
    scores.save('pulse', rows, Date.now(), 'plaza', 'solo', leavers)
    const ranked = scores.board('pulse', false, false)
    assert.equal(ranked.length, 2)
    assert.equal(ranked.find((r) => r.id === 'a').wins, 1)
    assert.equal(ranked.find((r) => r.id === 'b').wins, 0)
  } finally {
    scores?.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Linked devices can be listed and revoked', () => {
  const dir = mkdtempSync(join(tmpdir(), 'arcade-devices-'))
  let scores
  try {
    scores = new Scores(join(dir, 'arcade.db'))
    scores.link('dev1', 'player1')
    scores.link('dev2', 'player1')
    assert.equal(scores.linkedPlayer('dev1'), 'player1')
    assert.deepEqual(scores.linkedDevices('player1').sort(), ['dev1', 'dev2'])
    assert.equal(scores.unlink('player1', 'dev1'), 1)
    assert.equal(scores.linkedPlayer('dev1'), 'dev1')
    assert.deepEqual(scores.linkedDevices('player1'), ['dev2'])
    assert.equal(scores.unlink('player1'), 1)
    assert.deepEqual(scores.linkedDevices('player1'), [])
  } finally {
    scores?.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('Circuit Clash car blasters damage rivals and trigger wreck takedown with nitro reward', () => {
  const m = createMatch('apex', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 'coast', 'clash')
  m.tick = 1
  const [a, b] = m.players
  Object.assign(a, { s: 10, lane: 0, speed: 30, fuel: 0.4 })
  Object.assign(b, { s: 22, lane: 0, speed: 20, damage: 85 })
  const inputs = new Map([['a', { ...empty(), z: 1, hook: true }], ['b', { ...empty(), z: 1 }]])
  let wrecked = false
  for (let i = 0; i < 15; i++) {
    step(m, inputs)
    if (m.events.some((e) => e.type === 'wreck' && e.id === 'a' && e.target === 'b')) wrecked = true
    m.events.length = 0
  }
  assert.equal(wrecked, true)
  assert.equal(b.damage, 0)
  assert(b.spin > 0)
  assert(a.fuel > 0.65)
})

test('High-speed car collisions in Circuit Clash deal damage and emit crash events', () => {
  const m = createMatch('apex', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 'coast', 'clash')
  m.tick = 1
  const [a, b] = m.players
  Object.assign(a, { s: 10, lane: 0, speed: 52 })
  Object.assign(b, { s: 13, lane: 0.2, speed: 12 })
  step(m, new Map([['a', { ...empty(), z: 1 }], ['b', { ...empty() }]]))
  assert(m.events.some((e) => e.type === 'crash'))
  assert(b.damage > 0)
})

test('Demolition Derby cars can shoot opponents with mounted blasters', () => {
  const m = createMatch('apex', [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }], 'downtown', 'derby')
  m.tick = 1
  const [a, b] = m.players
  Object.assign(a, { x: 0, z: 0, yaw: 0, hp: 100 })
  Object.assign(b, { x: 0, z: 10, yaw: 0, hp: 100 })
  const inputs = new Map([['a', { ...empty(), fire: true }], ['b', { ...empty() }]])
  for (let i = 0; i < 12; i++) {
    step(m, inputs)
    m.events.length = 0
  }
  assert(b.hp < 100)
  assert(a.score >= 16)
})
