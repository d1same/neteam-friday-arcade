// Release gate. Use the same server, landing page and game files as the image.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'

const dir=mkdtempSync(join(tmpdir(),'arcade-check-'))
const server=spawn(process.execPath,['server/index.mjs'],{
  env:{...process.env,DATA_DIR:dir,PORT:'0',LOOPBACK_ONLY:'1'},
  stdio:['ignore','pipe','inherit']
})
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
try {
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
  const base='http://127.0.0.1:'+String(line).trim().split(' ').at(-1)
  const clients=await (await fetch(base+'/clients.json')).json()
  assert.equal(clients.browser,true,'Missing Godot browser export in Docker build context')
  assert.match(await (await fetch(base)).text(),/href="\/play\/"/)
  assert.match(await (await fetch(base+'/credits.txt')).text(),/Godot Engine contributors/)
  assert.equal((await (await fetch(base+'/operations.json')).json()).rooms.length,8)
  for(const asset of ['admin','ultra-v8.zip','voice.js','voice.html','hours.webp','packet.webp','map-highrise.webp','map-treasury.webp','home.js','home.css','apex.webp','orbit.webp','office.webp','desk.webp','heist.webp','map-floor.webp','map-touge.webp','vanguard.webp','inter.woff2','condensed.woff2']){
    const file=await fetch(base+'/'+asset,{method:'HEAD'})
    assert.equal(file.status,200,asset)
    assert(+file.headers.get('content-length')>0)
  }
  const snapshot=await (await fetch(base+'/arcade.json?game=all')).json()
  assert.equal(snapshot.online,0)
  assert.deepEqual(snapshot.board,[])
  assert.equal(snapshot.rooms.length,8)
  const page=await (await fetch(base+'/play/')).text()
  assert.match(page,/index\.js/)
  assert.match(page,/id="launch"/)
  assert.match(page,/window\.arcadeLaunch\?\.connect\(\)/)
  for(const ext of ['wasm','js','pck','png','audio.worklet.js','audio.position.worklet.js']){
    const name='index.'+ext
    const res=await fetch(base+'/play/'+name)
    assert.equal(res.status,200,name)
    const bytes=Buffer.from(await res.arrayBuffer())
    assert(bytes.length>0)
    assert.equal(digest(bytes),digest(readFileSync('downloads/play/'+name)))
    if(['wasm','js','pck'].includes(ext)){
      assert.equal(res.headers.get('content-encoding'),'gzip')
      assert.equal(digest(gunzipSync(readFileSync('downloads/play/'+name+'.gz'))),digest(bytes))
    }
    if(ext==='wasm'){
      assert.equal(res.headers.get('content-type'),'application/wasm')
      assert.equal(bytes.readUInt32LE(),0x6d736100)
    }
    if(ext==='pck')assert.equal(bytes.toString('ascii',0,4),'GDPC')
    console.log('Verified',name,bytes.length)
  }
} finally {server.kill()}
