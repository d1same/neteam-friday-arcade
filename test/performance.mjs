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
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await page.goto('http://localhost:' + port)
  await page.locator('.person').first().waitFor()
  for (const game of process.argv.length > 2 ? process.argv.slice(2) : ['orbit', 'pulse', 'apex']) {
    await page.locator('[data-act=join][data-game="' + game + '"]').click()
    for (let n = 4; n <= 8; n++) {
      await page.locator('[data-act=plus]').click()
      await page
        .locator('.counter')
        .filter({ hasText: String(n) })
        .waitFor()
    }
    await page.locator('[data-act=start]').click()
    await page.locator('.standing>div').first().waitFor()
    await page.waitForFunction(() => document.querySelector('.message').textContent === '')
    await page.keyboard.down('w')
    if (game === 'orbit') await page.mouse.down()
    const sample = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const times = []
          let start, prev
          function tick(t) {
            if (prev) times.push(t - prev)
            if (!start) start = t
            prev = t
            if (t - start < 8000) {
              requestAnimationFrame(tick)
              return
            }
            const fps = (times.length * 1000) / (t - start)
            times.sort((a, b) => a - b)
            resolve({
              fps: fps.toFixed(1),
              p95: times[Math.floor(0.95 * times.length)].toFixed(2),
              over35: times.filter((t) => t > 35).length,
              worst: times.at(-1).toFixed(1),
            })
          }
          requestAnimationFrame(tick)
        }),
    )
    console.log(game, sample)
    await page.keyboard.up('w')
    if (game === 'orbit') await page.mouse.up()
    await page.locator('.menuBtn').click()
    await page.locator('.exit').click()
    await page.locator('.games').waitFor()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  child.kill()
  await once(child, 'exit')
  rmSync(data, { force: true, recursive: true })
}
