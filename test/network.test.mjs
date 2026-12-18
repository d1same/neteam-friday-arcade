import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import WebSocket from 'ws'
import { randomBytes } from 'node:crypto'

const send = (ws, d) => ws.send(JSON.stringify(d))
function wait(ws, fn) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('No matching message for ' + fn)), 12000)
    function message(buf) {
      const d = JSON.parse(buf)
      if (fn(d)) {
        clearTimeout(timeout)
        ws.off('message', message)
        resolve(d)
      }
    }
    ws.on('message', message)
  })
}
test('nine independent clients join, start, move, reconnect and leave all eight games', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'neteam-network-'))
  const child = spawn(process.execPath, ['server/index.mjs'], {
    env: { ...process.env, DATA_DIR: dir, PORT: 0 },
  })
  child.stderr.pipe(process.stderr)
  const sockets = []
  try {
    const [msg] = await once(child.stdout, 'data')
    const port = String(msg).trim().split(' ').at(-1)
    assert.equal(await (await fetch('http://127.0.0.1:' + port + '/health')).text(), 'ok')
    async function connect(index, key = randomBytes(16).toString('hex')) {
      const ws = new WebSocket('ws://127.0.0.1:' + port + '/ws')
      sockets[index] = ws
      ws.key = key
      await once(ws, 'open')
      const answer = wait(ws, (d) => d.type === 'welcome')
      send(ws, { type: 'hello', protocol: index === 10 ? undefined : 80, web: index === 1, key, name: 'LAN ' + index })
      ws.player = (await answer).id
      return ws
    }
    for (let i = 0; i < 10; i++) await connect(i)
    const legacy = await connect(10)
    const update = wait(legacy, (d) => d.type === 'error')
    send(legacy, { type: 'join', game: 'orbit' })
    assert.match((await update).message, /updates/)
    legacy.close()
    sockets.pop()
    const host = sockets[0],
      extra = sockets[9]
    for (const game of ['pulse', 'apex', 'orbit', 'office', 'heist', 'desk', 'hours', 'packet']) {
      const roster = wait(
        host,
        (d) => d.type === 'lobby' && d.rooms.some((r) => r.game === game && r.members.length === 9),
      )
      const first = wait(
        host,
        (d) => d.type === 'lobby' && d.rooms.some((r) => r.game === game && r.members[0]?.id === host.player),
      )
      send(host, { type: 'join', game })
      await first
      if(game==='office'){
        const invite=wait(extra,d=>d.type==='invite')
        send(host,{type:'invite',id:extra.player})
        assert.equal((await invite).game,'office')
      }
      for (const ws of sockets.slice(1, 9)) send(ws, { type: 'join', game })
      await roster
      const rejected = wait(extra, (d) => d.type === 'error')
      send(extra, { type: 'join', game })
      await rejected
      const notLive = wait(extra, (d) => d.type === 'error')
      send(extra, { type: 'watch', game })
      await notLive
      const mapId = { pulse: 'reactor', apex: 'coast', orbit: 'eye', office: 'floor', heist: 'treasury', desk: 'highrise', hours:'floor', packet:'data' }[game]
      const all = Promise.all(
        sockets
          .slice(0, 9)
          .map((ws) =>
            wait(ws, (d) => d.type === 'lobby' && d.rooms.some((r) => r.game === game && r.mapId === mapId)),
          ),
      )
      if (game === 'pulse') send(host, { type: 'mode', mode: 'teams' })
      send(host, { type: 'map', mapId })
      await all
      const ping = wait(sockets[1], (d) => d.type === 'pong')
      send(sockets[1], { type: 'map', mapId: { pulse: 'plaza', apex: 'coast', orbit: 'belt' }[game] })
      if (game === 'pulse') send(sockets[1], { type: 'mode', mode: 'solo' })
      send(sockets[1], { type: 'ping' })
      await ping
      send(host, { type: 'map', mapId: 'constructor' })
      if (game !== 'pulse') send(host, { type: 'map', mapId: game === 'apex' ? 'pass' : 'channel' })
      const starts = Promise.all(sockets.slice(0, 9).map((ws) => wait(ws, (d) => d.type === 'start')))
      const frames = Promise.all(sockets.slice(0, 9).map((ws) => wait(ws, (d) => d.type === 'frame')))
      send(host, { type: 'start' })
      for (const d of await starts) {
        assert.equal(d.mapId, mapId)
        assert.equal(d.mode, { pulse: 'teams', apex: 'clash', orbit: 'wings', office: 'printer', heist: 'vault', desk: 'collapse', hours:'restoration',packet:'packets' }[game])
      }
      const preview = await wait(host, d => d.type === 'frame' && d.loading)
      assert.equal(preview.tick,-180)
      const active = wait(host, d=>d.type==='frame' && !d.loading)
      send(sockets[1],{type:'loaded'})
      assert((await active).tick>-180)
      send(host, { type: 'map', mapId: { pulse: 'plaza', apex: 'coast', orbit: 'belt' }[game] })
      for (const f of await frames) {
        assert.equal(f.players.length, 9)
        assert.ok(f.players.every((p) => p.mapId === mapId))
      }
      const viewerStart = wait(extra, (d) => d.type === 'start')
      const viewerFrame = wait(extra, (d) => d.type === 'frame')
      const audience = wait(
        host,
        (d) =>
          d.type === 'lobby' &&
          d.rooms.some((r) => r.game === game && r.audience === 1 && r.members.length === 9),
      )
      send(extra, { type: 'watch', game })
      const watching = await viewerStart
      assert.equal(watching.spectating, true)
      assert.equal(watching.seats, 9)
      assert.equal(watching.mapId, mapId)
      assert.ok(!(await viewerFrame).players.some((p) => p.id === extra.player))
      await audience
      send(extra, { type: 'join', game: game === 'apex' ? 'orbit' : 'apex' })
      send(extra, { type: 'input', fire: true, x: 1 })
      if (game === 'pulse') {
        const old = sockets[1]
        old.close()
        await once(old, 'close')
        const newWs = await connect(1, old.key)
        assert.equal(old.player, newWs.player)
        const resumed = await wait(newWs, (d) => d.type === 'frame')
        assert.equal(resumed.players[1].mapId, mapId)
        assert.equal(resumed.players[1].team, 1)
        assert.equal(resumed.players.filter((p) => p.team === 0).length, 5)
      }
      const latency = [],
        gaps = []
      let previous = 0
      const record = (buffer) => {
        const d = JSON.parse(buffer),
          now = performance.now()
        if (d.type === 'pong') latency.push(now - d.now)
        if (d.type === 'frame') {
          if (previous) gaps.push(now - previous)
          previous = now
        }
      }
      host.on('message', record)
      const live = wait(host, (d) => d.type === 'frame' && d.tick >= 18)
      const timer = setInterval(() => {
        send(host, { type: 'ping', now: performance.now() })
        for (const ws of sockets.slice(0, 9)) send(ws, { type: 'input', x: 1, z: 1, yaw: 0 })
      }, 35)
      const f = await live
      clearInterval(timer)
      host.off('message', record)
      assert.ok(latency.length && gaps.length)
      const stats = (a) => {
        a.sort((a, b) => a - b)
        return [0.5, 0.95].map((p) => a[Math.floor(p * a.length)].toFixed(2)).join('/')
      }
      console.info(
        game,
        '9 clients, localhost median/p95 ms, RTT',
        stats(latency),
        'frame interval',
        stats(gaps),
      )
      assert.ok(f.players.every((p) => (game === 'apex' ? p.speed > 0 : Math.abs(p.vx) + Math.abs(p.vz) > 0)))
      assert.ok(f.players.every((p) => !p.shots))
      const queued = wait(
        extra,
        (d) =>
          d.type === 'lobby' &&
          d.rooms.some((r) => r.game === game && r.waiting?.[0]?.id === extra.player && r.audience === 1),
      )
      send(extra, { type: 'queue', game })
      await queued
      const waiting = wait(
        extra,
        (d) =>
          d.type === 'lobby' &&
          d.rooms.some((r) => r.game === game && r.waiting?.[0]?.id === extra.player && !r.audience),
      )
      send(extra, { type: 'unwatch' })
      await waiting
      const again = wait(extra, (d) => d.type === 'start' && d.spectating)
      send(extra, { type: 'watch', game })
      await again
      const stopped = wait(extra, (d) => d.type === 'watchStopped')
      const promoted = wait(
        extra,
        (d) =>
          d.type === 'lobby' &&
          d.rooms.some(
            (r) => r.game === game && r.members[0]?.id === extra.player && !r.playing && !r.waiting.length,
          ),
      )
      for (const ws of sockets.slice(0, 9)) send(ws, { type: 'leave' })
      await stopped
      await promoted
      const left = wait(host, (d) => d.type === 'lobby' && d.rooms.every((r) => !r.members.length))
      send(extra, { type: 'leave' })
      await left
    }
    // A fresh desktop installation can link once. Neither the browser key
    // nor the LAN history is copied to the new machine.
    const browser = sockets[0]
    const issued = wait(browser, (d) => d.type === 'pairCode')
    send(browser, { type: 'pairCode' })
    const { code } = await issued
    const granted = wait(extra, (d) => d.type === 'linked')
    send(extra, { type: 'pair', code })
    const link = await granted
    assert.notEqual(link.key, browser.key)
    const invalid = wait(sockets[1], (d) => d.type === 'error')
    send(sockets[1], { type: 'pair', code })
    assert.match((await invalid).message, /expired/)
    const paired = await connect(10, link.key)
    assert.equal(paired.player, browser.player)
  } finally {
    for (const ws of sockets) ws.terminate()
    child.kill()
    await once(child, 'exit')
    rmSync(dir, { recursive: true, force: true })
  }
})
