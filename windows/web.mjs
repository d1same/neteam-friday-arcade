import { gzipSync } from 'node:zlib'
import { readFileSync, writeFileSync } from 'node:fs'

// The office LAN is HTTP. Desktop Chromium can still play Web Audio samples
// there, but AudioWorklet (used for sample-position reporting) requires HTTPS.
// Only the single-threaded LAN export can use this fallback. Leave every
// browser security policy intact. Refuse to patch an unfamiliar engine.
const loader='downloads/play/index.js'
let js=readFileSync(loader,'utf8')
const edits=[
  ['if (!Features.isSecureContext()) {',
   'if (!Features.isSecureContext() && (supportsThreads || !window.AudioContext || !AudioContext.prototype.createScriptProcessor || !/^(10\\.|192\\.168\\.|172\\.(1[6-9]|2\\d|3[0-1])\\.|arcade\\.test$)/.test(location.hostname))) {'],
  ['GodotAudio.audioPositionWorkletPromise=ctx.audioWorklet.addModule(path)',
   'GodotAudio.audioPositionWorkletPromise=ctx.audioWorklet?ctx.audioWorklet.addModule(path):null'],
  ['this._source.connect(this.getPositionWorklet());if(start)',
   'if(GodotAudio.ctx.audioWorklet)this._source.connect(this.getPositionWorklet());if(start)']
]
for (const [before,after] of edits){
  if(!js.includes(before))throw Error('Check the 4.5.1 audio adapter against this export template')
  js=js.replace(before,after)
}
writeFileSync(loader,js)

// Keep the selected game's poster visible through engine startup and the
// first WebGL draw. Preserve the exporter's fallback UI for ordinary lobby URLs.
const shell='downloads/play/index.html'
let html=readFileSync(shell,'utf8')
function inject(marker,code,before=false){
  if(!html.includes(marker))throw Error('Check the browser loading screen against the export template')
  html=html.replace(marker,()=>before ? code+'\n'+marker : marker+'\n'+code)
}
inject('<script src="index.js"></script>',readFileSync('windows/launch.html','utf8'),true)
inject("'onProgress': function (current, total) {",'window.arcadeLaunch?.progress(current,total);')
inject('statusOverlay.remove();','window.arcadeLaunch?.connect();')
inject('function displayFailureNotice(err) {','window.arcadeLaunch?.finish();')
writeFileSync(shell,html)

for (const ext of ['wasm', 'pck', 'js']) {
  const file = 'downloads/play/index.' + ext
  const bytes = gzipSync(readFileSync(file), {level: 9})
  writeFileSync(file + '.gz', bytes)
  console.log(file, bytes.length, 'bytes compressed')
}
