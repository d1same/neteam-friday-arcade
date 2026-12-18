import { build } from 'esbuild'
import { maps } from '../shared/maps.mjs'
import { writeFileSync } from 'node:fs'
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
  const code = await build({ entryPoints: ['test/photo.js'], bundle: true, write: false, format: 'iife' })
  const page = await browser.newPage({ viewport: { width: 896, height: 960 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 250))
  })
  await page.route('**/photo.html', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><link rel="stylesheet" href="/main.css"><body><img hidden class="wordmark" src="/company.png"></body>',
    }),
  )
  await page.goto('http://localhost:' + port + '/photo.html')
  await page.addScriptTag({ content: code.outputFiles[0].text })
  const wanted = process.argv.slice(2)
  for (const [game, levels] of Object.entries(maps)) {
    for (const key of Object.keys(levels)) {
      if (wanted.length && !wanted.includes(key)) continue
      const image = await page.evaluate(([g, k]) => window.photograph(g, k), [game, key])
      assert.ok(image.length > 12000, errors.join(' ') + key + ' cover is missing')
      writeFileSync('reports/map-' + key + '.webp', Buffer.from(image, 'base64'))
      console.log(key, Math.round((image.length * 0.75) / 1024) + ' KiB')
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  child.kill()
  await once(child, 'exit')
  rmSync(data, { force: true, recursive: true })
}
