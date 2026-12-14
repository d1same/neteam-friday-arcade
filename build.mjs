import { build } from 'esbuild'
import { cpSync, copyFileSync, mkdirSync } from 'node:fs'
mkdirSync('dist', { recursive: true })
cpSync('public', 'dist', { recursive: true })
for (const [src, dest] of Object.entries({
  '@fontsource-variable/inter/files/inter-latin-wght-normal': 'inter',
  '@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic': 'condensed',
  '@fontsource/barlow/files/barlow-latin-900-italic': 'barlow',
}))
  copyFileSync('node_modules/' + src + '.woff2', 'dist/' + dest + '.woff2')
await build({
  entryPoints: ['client/main.js'],
  external:['/*.woff2','/*.png'],
  outdir: 'dist',
  minify: true,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  logLevel: 'info',
})
