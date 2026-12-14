import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import assert from 'node:assert/strict'
const data = mkdtempSync(join(tmpdir(), 'arcade-browser-'))
const child = spawn(process.execPath, ['server/index.mjs'], {
  env: { ...process.env, PORT: '0', DATA_DIR: data },
})
child.stderr.pipe(process.stderr)
const [msg] = await once(child.stdout, 'data')
const port = String(msg).trim().split(' ').at(-1)
const browser = await chromium.launch(
  process.env.USE_GPU
    ? { channel: 'chrome', args: ['--enable-gpu'] }
    : { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
)
const errors = []
mkdirSync('reports', { recursive: true })

try {
  const tab = async () => {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    p.setDefaultTimeout(17000)
    p.on('pageerror', (err) => {
      errors.push(err.message)
      console.error(err.message)
    })
    await p.goto('http://localhost:' + port)
    await p.locator('.person').first().waitFor()
    return p
  }
  const host = await tab(),
    guest = await tab()
  let inputs = 0
  guest.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => {
      if (JSON.parse(payload).type === 'input') inputs++
    }),
  )
  await guest.reload()
  const click = (p, selector) => p.locator(selector).first().click()
  const shot = (p, label) => p.screenshot({ path: 'reports/' + label + '.jpg', quality: 91 })
  const leave = async (p) => {
    await click(p, '.menuBtn')
    await click(p, '.exit')
    await p.locator('.games').waitFor()
  }
  for (const game of ['pulse', 'apex', 'orbit']) {
    const join = '[data-act=join][data-game=' + game + ']'
    const live = '[data-act=watch][data-game=' + game + ']'
    await click(host, join)
    await host.locator('.waiting').waitFor()
    await click(guest, join)
    await host.locator('.waiting .roster .row').nth(1).waitFor()
    assert.ok(await guest.locator('[data-act=start]').isDisabled())
    await click(guest, '.back')
    await host.locator('.waiting .roster .row').nth(1).waitFor({ state: 'detached' })
    if (game === 'pulse')
      assert.equal(await host.locator('.courses [aria-pressed=true]').getAttribute('data-map'), 'gap')
    await host.selectOption('#difficulty', 'casual')
    await host.waitForFunction(() => document.querySelector('#difficulty')?.value === 'casual')
    await click(host, '[data-act=start]')
    await guest.locator(live).waitFor()
    await host.locator('.standing > div').first().waitFor()
    if (game === 'orbit') {
      await host.locator('.message').filter({ hasText: 'GO!' }).waitFor()
      await host.keyboard.down('Space')
      await host.locator('.power-meter.full').waitFor({ timeout: 5500 })
      await shot(host, 'charged')
      await host.keyboard.up('Space')
      await host.locator('.power-meter.full').waitFor({ state: 'detached' })
      await shot(host, 'release')
    }
    if (game === 'pulse') {
      await shot(guest, 'spectate-lobby')
      await host.locator('.message').filter({ hasText: 'GO!' }).waitFor()
      await host.mouse.click(640, 360)
      await host.waitForFunction(() => !!document.pointerLockElement)
      await host.mouse.down({ button: 'right' })
      await host.mouse.up({ button: 'right' })
      await host.locator('.hook-readout.active').waitFor({ timeout: 4000 })
      await host.waitForTimeout(520)
      await shot(host, 'grapple')
      await host.evaluate(() => document.exitPointerLock())
    }
    await click(guest, live)
    const name = guest.locator('.watch-title strong')
    await guest.waitForFunction(() => !!document.querySelector('.watch-title strong')?.textContent)
    await host.locator('.audience').filter({ hasText: '1 watching' }).waitFor()
    const first = await name.textContent()
    await click(guest, '[aria-label="Next player"]')
    await name.filter({ hasText: 'Flux' }).waitFor()
    await guest.keyboard.press('ArrowLeft')
    await name.filter({ hasText: first }).waitFor()
    await guest.keyboard.press('Digit3')
    await name.filter({ hasText: 'Dash' }).waitFor()
    await guest.mouse.click(600, 320)
    await guest.keyboard.press('w')
    assert.ok(await guest.evaluate(() => !document.pointerLockElement))
    await guest.waitForTimeout(740)
    await shot(guest, 'watch-' + game)
    if (game === 'pulse') {
      await guest.reload()
      await guest.locator('.watch-bar').waitFor()
    }
    assert.equal(inputs, 0)
    await click(guest, '.join-live')
    await guest.locator('#stage:not(.watching) .standing .self').waitFor()
    assert.ok((await guest.locator('.watch-bar').count()) === 0)
    await host.locator('.audience').waitFor({ state: 'hidden' })
    assert.equal(
      await guest.locator('.clock span').innerText(),
      await host.locator('.clock span').innerText(),
    )
    await leave(guest)
    inputs = 0
    await click(guest, live)
    await guest.locator('.watch-bar').waitFor()
    await click(guest, '.join-next')
    await guest.locator('.join-next:disabled').waitFor()
    await click(guest, '.stop-watch')
    await guest.locator('.queue').waitFor()
    if (game === 'pulse') await shot(guest, 'waiting')
    await click(guest, live)
    await guest.locator('.join-next:disabled').waitFor()
    assert.equal(inputs, 0, 'Spectator sent gameplay controls')
    await leave(host)
    await guest.locator('.waiting .host').waitFor()
    assert.ok(await guest.locator('[data-act=start]').isEnabled())
    await click(guest, '.back')
    await guest.locator('.games').waitFor()
    console.log(game, 'host control, switch, queue while watching and promotion passed')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  child.kill()
  await once(child, 'exit')
  rmSync(data, { force: true, recursive: true })
}
