import { readdirSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
mkdirSync('dist', { recursive: true })
for (const file of readdirSync('public')) if(/^map-[a-z0-9]+\.webp$/.test(file)) copyFileSync('public/'+file,'dist/'+file)
for (const f of ['admin.html','voice.html','voice.js','index.html','credits.txt','company.png','vanguard.webp','apex.webp','orbit.webp','breach.webp','home.css']) copyFileSync('public/'+f,'dist/'+f)
copyFileSync('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2','dist/condensed.woff2')
copyFileSync('node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2','dist/inter.woff2')
await build({entryPoints:['public/home.js'],bundle:true,minify:true,format:'esm',outfile:'dist/home.js'})
for (const f of ['index.html','home.js','home.css','admin.html','voice.html','voice.js'])
  writeFileSync('dist/'+f+'.gz', gzipSync(readFileSync('dist/'+f), { level: 9 }))
