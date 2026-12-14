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
const duration = Number(process.env.SAMPLE_MS) || 8000
const capture = process.env.CAPTURE
const quality = process.env.QUALITY || 'High'
mkdirSync('reports', { recursive: true })

try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.on('response', (r) => {
    if (!r.ok() && r.status() !== 304) errors.push(r.url() + ' ' + r.status())
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 500))
  })
  // Count actual WebGL submissions including shadow and post-processing passes.
  // Only instrument the isolated test browser, never the production renderer.
  await page.addInitScript((quality) => {
    localStorage.setItem('settings', JSON.stringify({ quality, sound: false }))
    window.draws = 0
    const proto = WebGL2RenderingContext.prototype
    for (const method of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
      const draw = proto[method]
      proto[method] = function (...args) {
        window.draws++
        return draw.apply(this, args)
      }
    }
  }, quality)
  await page.goto('http://localhost:' + port)
  await page.locator('.person').first().waitFor()
  for (const game of process.argv.length > 2 ? process.argv.slice(2) : ['orbit', 'pulse', 'apex']) {
    const mapCount = process.env.ALL_MAPS ? (game === 'pulse' ? 5 : 3) : 1
    for (let index = 0; index < mapCount; index++) {
      await page.locator('[data-act=join][data-game="' + game + '"]').click()
      const choice = page.locator('.courses button').nth(index)
      const map = await choice.getAttribute('data-map')
      await choice.click()
      await page.locator('[data-map="' + map + '"][aria-pressed="true"]').waitFor()
      for (let n = 4; n <= 8; n++) {
        await page.locator('[data-act=plus]').click()
        await page
          .locator('.counter')
          .filter({ hasText: String(n) })
          .waitFor()
      }
      const started = Date.now()
      await page.locator('[data-act=start]').click()
      await page.locator('.standing>div').first().waitFor()
      const startupMs = Date.now() - started
      await page.waitForFunction(() => document.querySelector('.message').textContent === '')
      if (capture) await page.screenshot({ path: 'reports/' + capture + '-' + map + '.jpg', quality: 91 })
      await page.keyboard.down('w')
      if (game === 'orbit') await page.mouse.down()
      const sample = await page.evaluate(
        (duration) =>
          new Promise((resolve) => {
            const times = []
            let start, prev, baseline
            function tick(t) {
              if (prev) times.push(t - prev)
              if (!start) {
                start = t
                baseline = window.draws
              }
              prev = t
              if (t - start < duration) {
                requestAnimationFrame(tick)
                return
              }
              const fps = (times.length * 1000) / (t - start)
              times.sort((a, b) => a - b)
              resolve({
                draws: Math.round((window.draws - baseline) / times.length),
                fps: fps.toFixed(1),
                p95: times[Math.floor(0.95 * times.length)].toFixed(2),
                over35: times.filter((t) => t > 35).length,
                worst: times.at(-1).toFixed(1),
              })
            }
            requestAnimationFrame(tick)
          }),
        duration,
      )
      console.log(JSON.stringify({ game, map, quality, startupMs, ...sample }))
      assert.ok(sample.draws > 0)
      if (capture)
        await page.screenshot({ path: 'reports/' + capture + '-' + map + '-play.jpg', quality: 91 })
      await page.keyboard.up('w')
      if (game === 'orbit') await page.mouse.up()
      await page.locator('.menuBtn').click()
      await page.locator('.exit').click()
      await page.locator('.games').waitFor()
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  child.kill()
  await once(child, 'exit')
  rmSync(data, { force: true, recursive: true })
}
