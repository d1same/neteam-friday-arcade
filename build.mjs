import { build } from 'esbuild'
import { cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('dist', { recursive: true })
// Keep original artwork available to artists, ship only full-resolution WebP.
cpSync('public', 'dist', {
  recursive: true,
  filter: (src) => !src.endsWith('.png') || src.endsWith('company.png'),
})
for (const [src, dest] of Object.entries({
  '@fontsource-variable/inter/files/inter-latin-wght-normal': 'inter',
  '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic': 'condensed',
  '@fontsource/barlow/files/barlow-latin-900-italic': 'barlow',
}))
  copyFileSync('node_modules/' + src + '.woff2', 'dist/' + dest + '.woff2')
await build({
  entryPoints: ['client/main.js', 'client/practice.js'],
  external: ['/*.woff2', '/*.webp'],
  outdir: 'dist',
  minify: true,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  logLevel: 'info',
})
// Plain HTTP on LAN supports gzip. Compress once rather than per request.
for (const name of ['main.js', 'main.css', 'index.html']) {
  const path = 'dist/' + name
  writeFileSync(path + '.gz', gzipSync(readFileSync(path), { level: 9 }))
}
