import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
mkdirSync('dist', { recursive: true })
for (const f of ['index.html','credits.txt','company.png','vanguard.webp']) copyFileSync('public/'+f,'dist/'+f)
copyFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2','dist/condensed.woff2')
writeFileSync('dist/index.html.gz', gzipSync(readFileSync('dist/index.html')))
