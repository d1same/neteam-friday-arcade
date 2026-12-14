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
  await act('profile')
  await page.fill('#nickname', 'Maverick')
  await page.locator('form .launch').click()
  await page
    .locator('.me strong')
    .getByText('Maverick')
    .or(page.getByText('Maverick').first())
    .first()
    .waitFor()
  for (const game of process.argv.length > 2 ? process.argv.slice(2) : ['pulse', 'apex', 'orbit']) {
    await page.locator('[data-act=join][data-game=' + game + ']').click({ timeout: 10000 })
    await page.locator('.waiting').waitFor()
    await act('plus')
    await page.locator('.counter').filter({ hasText: '4' }).waitFor({ timeout: 4000 })
    if (game === 'pulse') await shot('ready')
    await act('start')
    await page.locator('.scene').waitFor({ timeout: 5000 })
    await page.locator('.standing > div').first().waitFor({ timeout: 20000 })
    await page.waitForFunction(() => document.querySelector('.message')?.textContent === '', null, {
      timeout: 24000,
    })
    await shot(game)
    await page.keyboard.down('w')
    if (game === 'pulse') {
      await page.mouse.click(570, 367)
      await page.keyboard.down('Space')
      await page.keyboard.down('Enter')
    }
    if (game === 'orbit') await page.mouse.down()
    await page.waitForTimeout(1400)
    if (game === 'apex' && process.env.FULL_RACE) {
      await page.locator('.results').waitFor({ timeout: 130000 })
      await page.keyboard.up('w')
      await shot('results')
      await act('leave')
      await page.locator('[data-page=Leaderboard]').click()
      await act('practice1')
      await page.locator('tbody').waitFor()
      assert.match(await page.locator('tbody').innerText(), /Maverick/)
      await page.locator('[data-page="Match history"]').click()
      await page.locator('summary').first().click()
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
