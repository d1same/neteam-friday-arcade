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
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  let pitch = 0,
    sent
  page.on('websocket', (socket) =>
    socket.on('framesent', ({ payload }) => {
      const message = JSON.parse(payload)
      if (message.type === 'input') {
        pitch = message.pitch
        sent = message
      }
    }),
  )
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') console.log(m.text().slice(0, 410))
  })
  const shot = async (name) => {
    await page.screenshot({ path: 'reports/' + name + '.jpg', quality: 91 })
    console.log('Captured', name)
  }
  const act = async (op) =>
    page
      .locator('[data-act="' + op + '"]')
      .first()
      .click({ timeout: 12000 })
  await page.goto('http://localhost:' + port)
  await page.locator('.person').waitFor()
  await page.evaluate(() => document.fonts.ready)
  await shot('lobby')
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('mobile')
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
  await page.setViewportSize({ width: 1280, height: 720 })
  const toggle = page.getByRole('switch', { name: 'Invert mouse Y' })
  await act('settings')
  await toggle.check()
  await page.reload()
  await page.locator('.person').waitFor()
  await act('settings')
  assert.ok(await toggle.isChecked(), 'inversion persists after refresh')
  await act('close')
  await act('profile')
  await page.locator('.palette label').filter({ hasText: 'Developer' }).click()
  await shot('crew')
  await page.fill('#nickname', 'Maverick')
  await page.locator('form .launch').click()
  await page
    .locator('.me strong')
    .getByText('Maverick')
    .or(page.getByText('Maverick').first())
    .first()
    .waitFor()
  await page.locator('.me .portrait[title="Developer"]').waitFor()
  for (const game of process.argv.length > 2 ? process.argv.slice(2) : ['pulse', 'apex', 'orbit']) {
    await page.locator('[data-act=join][data-game=' + game + ']').click({ timeout: 10000 })
    await page.locator('.waiting').waitFor()
    const levels = page.locator('.courses button')
    const count = game === 'pulse' ? 5 : 3
    assert.equal(await levels.count(), count)
    if (game === 'pulse' && process.env.MODE) {
      await page.locator('[data-mode="' + process.env.MODE + '"]').click()
      await page.locator('[data-mode="' + process.env.MODE + '"][aria-pressed="true"]').waitFor()
    }
    const choice =
      game === 'pulse' && process.env.MODE === 'relay' ? 4 : Number(process.env.LEVEL || 0) % count
    await levels.nth((choice + 1) % count).click()
    await page
      .locator(
        '.courses button[aria-pressed="true"][data-map="' +
          (await levels.nth((choice + 1) % count).getAttribute('data-map')) +
          '"]',
      )
      .waitFor()
    await levels.nth(choice).click()
    const levelName = await levels.nth(choice).textContent()
    const mapId = await levels.nth(choice).getAttribute('data-map')
    await act('plus')
    await page.locator('.counter').filter({ hasText: '4' }).waitFor({ timeout: 4000 })
    if (game === 'pulse') {
      const launch = await page.locator('[data-act=start]').boundingBox()
      assert.ok(launch.y + launch.height <= 720, 'Start match is on screen at 720p')
      await shot('ready')
    }
    if (process.env.FULL_ROOM) {
      for (let n = 5; n <= 8; n++) {
        await act('plus')
        await page
          .locator('.counter')
          .filter({ hasText: String(n) })
          .waitFor({ timeout: 3000 })
      }
    }
    await act('start')
    await page.locator('.scene').waitFor({ timeout: 5000 })
    await page.locator('.standing > div').first().waitFor({ timeout: 20000 })
    await page.waitForFunction(() => document.querySelector('.message')?.textContent === '', null, {
      timeout: 24000,
    })
    assert.equal(await page.locator('.clock span').textContent(), levelName)
    await page.locator('.performance').filter({ hasText: 'FPS' }).waitFor()
    if (game === 'pulse' && process.env.MODE) await page.locator('.mission').waitFor()
    await shot(mapId)
    await shot(game)
    await page.keyboard.down('w')
    if (game === 'pulse') {
      await page.mouse.click(570, 367)
      await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 4000 })
      await page.keyboard.down('q')
      await page.waitForTimeout(420)
      await captureOptic()
      await page.keyboard.up('q')
      await page.waitForTimeout(420)
      async function captureOptic() {
        await page.screenshot({ path: 'reports/optic.jpg', quality: 91 })
      }
      async function move() {
        const old = pitch
        await page.mouse.move(570, 397)
        await page.waitForTimeout(160)
        return pitch - old
      }
      assert.ok((await move()) > 0, 'downward motion raises pitch with inversion')
      await page.keyboard.press('Escape')
      if (!(await page.locator('.exit').isVisible())) await page.locator('.menuBtn').click()
      await toggle.uncheck()
      await page.locator('.resume').click()
      await page.waitForFunction(() => !!document.pointerLockElement, null, { timeout: 4000 })
      await page.mouse.move(570, 367)
      await page.waitForTimeout(180)
      assert.ok((await move()) < 0, 'downward motion lowers pitch normally')
      await page.keyboard.down('w')
      await page.keyboard.down('Space')
      await page.keyboard.down('Enter')
    }
    if (game === 'orbit') {
      await page.locator('.heading-arrow').waitFor({ state: 'attached' })
      const checkMotion = async (key, sign) => {
        await page.keyboard.down(key)
        for (let n = 0; n < 60; n++) {
          const dot = sent.x * Math.sin(sent.yaw) + sent.z * Math.cos(sent.yaw)
          if (dot * sign > 0.99) return
          await page.waitForTimeout(15)
        }
        assert.fail('Ship thrust did not follow the mouse for ' + key)
      }
      await page.mouse.move(50, 360)
      await checkMotion('w', 1)
      await page.keyboard.up('w')
      await checkMotion('s', -1)
      await page.keyboard.up('s')
      await page.mouse.move(350, 90)
      await checkMotion('ArrowUp', 1)
      await page.keyboard.up('ArrowUp')
      await checkMotion('ArrowDown', -1)
      await page.keyboard.up('ArrowDown')
      await page.keyboard.down('w')
      await page.mouse.down()
    }
    await page.waitForTimeout(1400)
    if (game === 'apex' && process.env.CAPTURE_DRIVE) {
      for (const number of [1, 2, 3, 4, 5, 6]) {
        await page.waitForTimeout(413)
        await shot(mapId + '-drive' + number)
      }
    }
    if (game === 'apex' && process.env.FULL_RACE) {
      await page.locator('.results').waitFor({ timeout: 252000 })
      await page.keyboard.up('w')
      await shot('results')
      await act('leave')
      await page.locator('[data-page=Leaderboard]').click()
      await act('practice1')
      await page.locator('tbody').waitFor()
      await page.selectOption('#gamefilter', 'apex')
      await page.selectOption('#mapfilter', mapId)
      await page.getByText('Best lap', { exact: true }).waitFor()
      await shot('leaderboard')
      assert.match(await page.locator('tbody').innerText(), /Maverick/)
      await page.locator('[data-page="Match history"]').click()
      await page.locator('summary').filter({ hasText: levelName }).first().click()
      await shot('history')
      await act('practice0')
      await page.locator('[data-page=Lobby]').first().click()
      continue
    }
    await page.keyboard.up('w')
    await page.keyboard.up('Space')
    await page.keyboard.up('Enter')
    await page.mouse.up()
    if (game === 'apex') assert.match(await page.locator('.readout strong').innerText(), /[1-9]/)
    await shot(game + '-play')
    await shot(mapId + '-play')
    await page.keyboard.press('Escape')
    if (!(await page.locator('.exit').isVisible())) await page.locator('.menuBtn').click()
    await page.locator('.exit').click({ timeout: 30000 })
    await page.locator('.games').waitFor()
  }
  for (const pageName of ['Leaderboard', 'Match history']) {
    await page.locator('[data-page="' + pageName + '"]').click()
    await act(process.env.FULL_RACE ? 'practice0' : 'practice1')
    await page.locator('.blank').waitFor()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  child.kill()
  await once(child, 'exit')
  rmSync(data, { force: true, recursive: true })
}
