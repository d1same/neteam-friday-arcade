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
test('nine independent clients join, start, move, reconnect and leave all three games', async () => {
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
      send(ws, { type: 'hello', key, name: 'LAN ' + index })
      ws.player = (await answer).id
      return ws
    }
    for (let i = 0; i < 10; i++) await connect(i)
    const host = sockets[0],
      extra = sockets[9]
    for (const game of ['pulse', 'apex', 'orbit']) {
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
      for (const ws of sockets.slice(1, 9)) send(ws, { type: 'join', game })
      await roster
      const rejected = wait(extra, (d) => d.type === 'error')
      send(extra, { type: 'join', game })
      await rejected
      const frames = Promise.all(sockets.slice(0, 9).map((ws) => wait(ws, (d) => d.type === 'frame')))
      send(host, { type: 'start' })
      for (const f of await frames) assert.equal(f.players.length, 9)
      if (game === 'pulse') {
        const old = sockets[1]
        old.close()
        await once(old, 'close')
        const newWs = await connect(1, old.key)
        assert.equal(old.player, newWs.player)
        await wait(newWs, (d) => d.type === 'frame')
      }
      const live = wait(host, (d) => d.type === 'frame' && d.tick >= 18)
      const timer = setInterval(() => {
        for (const ws of sockets.slice(0, 9)) send(ws, { type: 'input', x: 1, z: 1, yaw: 0 })
      }, 35)
      const f = await live
      clearInterval(timer)
      assert.ok(f.players.every((p) => (game === 'apex' ? p.speed > 0 : Math.abs(p.vx) + Math.abs(p.vz) > 0)))
      const left = wait(host, (d) => d.type === 'lobby' && d.rooms.every((r) => !r.members.length))
      for (const ws of sockets.slice(0, 9)) send(ws, { type: 'leave' })
      await left
    }
  } finally {
    for (const ws of sockets) ws.terminate()
    child.kill()
    await once(child, 'exit')
    rmSync(dir, { recursive: true, force: true })
  }
})
