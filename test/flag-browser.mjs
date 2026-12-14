import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { maps } from '../shared/maps.mjs'

// Include every CTF map with ALL_MAPS=1, or add selected ones with FLAG_MAPS=bridge,eye.
const extra = new Set(
  (process.env.FLAG_MAPS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
)
for (const key of extra)
  assert.ok(Object.hasOwn(maps.pulse, key) || Object.hasOwn(maps.orbit, key), 'Unknown CTF map ' + key)

const data = mkdtempSync(join(tmpdir(), 'arcade-flags-'))
const server = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: '0', DATA_DIR: data },
})
server.stderr.pipe(process.stderr)
const errors = []
let browser

async function client(port) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.setDefaultTimeout(25000)
  const state = { page, starts: 0, inputs: 0 }
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('websocket', (socket) => {
    socket.on('framesent', ({ payload }) => {
      if (JSON.parse(payload).type === 'input') state.inputs++
    })
    socket.on('framereceived', ({ payload }) => {
      const msg = JSON.parse(payload)
      if (msg.type === 'error') errors.push(msg.message)
      if (msg.type === 'welcome') state.id = msg.id
      if (msg.type === 'start') {
        state.starts++
        state.start = msg
        state.frame = null
      }
      if (msg.type === 'frame') state.frame = msg
    })
  })
  await page.goto('http://localhost:' + port)
  await page.locator('.person').first().waitFor()
  return state
}

async function leave(page) {
  await page.locator('.menuBtn').click()
  await page.locator('.exit').click()
  await page.locator('.games').waitFor()
}

async function select(page, selector) {
  await page.locator(selector).click()
  await page.locator(selector + '[aria-pressed=true]').waitFor()
}

async function verifyFlagGame(client, game, mapId, watching = false) {
  const { page } = client
  const selector = watching ? '#stage.watching .watch-bar' : '#stage:not(.watching) .standing .self'
  await page.locator(selector).waitFor()
  const board = page.locator('.mission')
  await board.waitFor()
  await board.filter({ hasText: /\d[\s\S]*\d/ }).waitFor()
  assert.equal(await page.locator('.clock span').textContent(), maps[game][mapId].name)
  assert.equal(client.start.game, game)
  assert.equal(client.start.mapId, mapId)
  assert.equal(client.start.mode, 'ctf')
  assert.equal(client.start.spectating, watching)
  assert.equal(client.frame.team.mode, 'ctf')
  const player = client.frame.players.find((p) => p.id === client.id && !p.left)
  if (watching) assert.equal(player, undefined, 'Spectating took a player seat')
  else assert.ok(player?.team === 0 || player?.team === 1, 'Expected a team assignment')
}

try {
  const [msg] = await once(server.stdout, 'data')
  const port = String(msg).trim().split(' ').at(-1)
  browser = await chromium.launch(
    process.env.USE_GPU
      ? { channel: 'chrome', args: ['--enable-gpu'] }
      : { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  )
  mkdirSync('reports', { recursive: true })
  const host = await client(port),
    guest = await client(port)
  assert.notEqual(host.id, guest.id)
  for (const [game, first] of [
    ['pulse', 'gap'],
    ['orbit', 'belt'],
  ]) {
    const joinRoom = host.page.locator('[data-act=join][data-game=' + game + ']')
    const watch = guest.page.locator('[data-act=watch][data-game=' + game + ']')
    const start = host.page.locator('[data-act=start]')
    const levels = Object.keys(maps[game]).filter(
      (key) => key === first || process.env.ALL_MAPS === '1' || extra.has(key),
    )
    for (const mapId of levels) {
      await joinRoom.click()
      await select(host.page, '[data-mode=ctf]')
      await select(host.page, '[data-map=' + mapId + ']')
      await start.click()
      await verifyFlagGame(host, game, mapId)
      await host.page.waitForFunction(() => document.querySelector('.message')?.textContent === '')
      assert.ok(host.frame.tick >= 36, 'Expected the countdown to finish before capture')
      await host.page.screenshot({ path: 'reports/ctf-' + mapId + '.jpg', quality: 92 })

      const { starts, frame } = host
      const inputs = guest.inputs
      await watch.click()
      await verifyFlagGame(guest, game, mapId, true)
      await host.page.locator('.audience').filter({ hasText: '1 watching' }).waitFor()
      const name = guest.page.locator('.watch-title strong')
      await name.filter({ hasText: /\S/ }).waitFor()
      const previous = await name.textContent()
      await guest.page.locator('[aria-label="Next player"]').click()
      await guest.page.waitForFunction((old) => {
        const now = document.querySelector('.watch-title strong')?.textContent
        return now && now !== old
      }, previous)
      assert.equal(guest.inputs, inputs, 'Spectator sent movement controls')
      await guest.page.locator('.join-live').click()
      await verifyFlagGame(guest, game, mapId)
      await host.page.locator('.audience').waitFor({ state: 'hidden' })
      assert.equal(host.starts, starts, 'Joining restarted the host')
      assert.ok(guest.frame.tick > frame.tick, 'Joining reset the match clock')
      await leave(guest.page)
      await leave(host.page)
      assert.deepEqual(errors, [])
      console.log('CTF', game, mapId, 'scoreboard, spectator switching and live join passed')
    }

    // Exercise the actual CTF-to-solo transition, even if an empty room resets its mode.
    await joinRoom.click()
    await select(host.page, '[data-mode=ctf]')
    await select(host.page, '[data-mode=solo]')
    await start.click()
    await host.page.locator('.standing .self').waitFor()
    assert.equal(host.start.mode, 'solo')
    assert.ok(!host.frame.team)
    assert.equal(await host.page.locator('.mission').count(), 0)
    await leave(host.page)
    console.log(game, 'returned to solo')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser?.close()
  if (server.exitCode == null && server.signalCode == null) {
    const stopped = once(server, 'exit')
    server.kill()
    await stopped
  }
  rmSync(data, { recursive: true, force: true })
}
