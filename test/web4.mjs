import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('reports',{recursive:true})
const server=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:'0',LOOPBACK_ONLY:'1',DATA_DIR:mkdtempSync('reports/web-test-')}})
server.stderr.pipe(process.stderr)
let browser,native,exited
try {
 const [info]=await once(server.stdout,'data')
 const url='http://arcade.test:'+String(info).trim().split(' ').at(-1)
 browser=await chromium.launch({headless:true,channel:'chromium',args:['--host-resolver-rules=MAP arcade.test 127.0.0.1','--no-proxy-server','--enable-webgl','--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:960,height:540}})
 // Tap only the game's audio destination and sample its waveform.
 await page.addInitScript(()=>{
   const connect=AudioNode.prototype.connect
   window.gamePeak=0
   AudioNode.prototype.connect=function(dest,...rest){
     if(dest===this.context.destination){
       const meter=this.context.createAnalyser()
       connect.call(this,meter)
       const samples=new Float32Array(meter.fftSize)
       setInterval(()=>{
         meter.getFloatTimeDomainData(samples)
         for(const v of samples)window.gamePeak=Math.max(window.gamePeak,Math.abs(v))
       },120)
     }
     return connect.call(this,dest,...rest)
   }
 })
 let errors=0, last, room, online=false, frames=0
 page.on('console',msg=>{
  if (msg.type()==='error' && ++errors<8)console.log('Error',msg.text().slice(0,250))
  if(msg.type()==='log')console.log(msg.text().slice(0,150))
 })
 page.on('pageerror',err=>{errors++;console.log(err.message.slice(0,200))})
 page.on('response',res=>{if(!res.ok())console.log(res.status(),res.url())})
 page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
   const m=JSON.parse(payload)
   if(m.type==='welcome')online=true
   if(m.type==='lobby')room=m.rooms.find(r=>r.members.length)
   if(m.type==='start')console.log('START',m.mode,m.mapId)
   if(m.type==='frame'){last=m;frames++}
 }))
 const wait=async(fn,ms=18000)=>{const end=Date.now()+ms;while(!fn()&&Date.now()<end)await page.waitForTimeout(150);return !!fn()}
 await page.goto(url+'/play/')
 assert.equal(await page.evaluate(()=>window.isSecureContext),false)
 const click=async(x,y)=>{await page.mouse.move(x*2/3,y*2/3);await page.mouse.down();await page.waitForTimeout(170);await page.mouse.up()}
 await wait(()=>online,40000)
 await page.waitForTimeout(1450)
 const snap=key=>page.screenshot({path:'reports/web-'+key+'.jpg',type:'jpeg',quality:91,timeout:20000})
 await snap('lobby')
 assert(online,'No browser handshake')
 const game=process.argv[2]||'apex'
 await click(({pulse:300,apex:636,orbit:970,breach:1300})[game],621)
 await wait(()=>room,6500)
 await page.waitForTimeout(1000)
 await snap('room')
 assert.equal(room?.game,game)
 if(process.argv[3]){await click(760,600);await page.waitForTimeout(450)}
 if(process.argv[3]==='hq'){await click(800,446);await page.waitForTimeout(400);await click(277,347);await page.waitForTimeout(900)}
 if(process.argv[3]==='roam'){await click(180,446);await page.waitForTimeout(400);await click(295,263);await page.waitForTimeout(900)}
 const feature={arsenal:[4,6,'data'],rally:[9,3,'downtown'],sprint:[3,6,'touge'],boss:[16,6,'volcano'],bombing:[15,0,'cloud']}[process.argv[3]]
 if(feature){
   const pick=async(x,i)=>{
     await click(x,446)
     await page.waitForTimeout(600)
     await click(280+220*(i%5),262+88*Math.floor(i/5))
     await page.waitForTimeout(600)
   }
   await pick(235,feature[0])
   assert.equal(room.mode,process.argv[3])
   await pick(730,feature[1])
   assert.equal(room.mapId,feature[2])
 }
 if (process.env.CROSSPLAY_EXE){
   assert.equal(game,'orbit')
   native=spawn(process.env.CROSSPLAY_EXE,['--audio-driver','Dummy','--windowed','--resolution','960x540','--position','-1600,0','--script',process.cwd()+'/test/crossplay.gd','--log-file',process.cwd()+'/reports/crossplay.log','--','--server='+url.replace('arcade.test','127.0.0.1')],{windowsHide:true})
   exited=once(native,'exit')
   assert(await wait(()=>room?.members.length===2),'Windows join timed out')
   await page.waitForTimeout(600)
 }
 await click(1160,610)
 assert(await wait(()=>last?.tick>0,37000),'countdown did not complete')
 if(native)assert.equal(last.players.filter(p=>!p.bot && !p.left).length,2)
 if(game!=='apex')await click(721,407)
 if(process.argv[3]==='arsenal'){
   await page.keyboard.press('3')
   await page.mouse.down()
 }
 if(game==='breach'){
   const pilot=()=>last.players[0]
   for(const slot of [1,2,3,0]){
    await page.keyboard.press(String(slot+1))
    assert(await wait(()=>pilot().weapon===slot,3500),'weapon switch')
    await page.waitForTimeout(360)
    const shots=pilot().shots
    await page.mouse.click(720,405)
    assert(await wait(()=>pilot().shots>shots,2500),'fire')
    if(slot===3){
     await page.mouse.down({button:'right'})
     await page.waitForTimeout(400)
     await snap('marksman')
     await page.mouse.up({button:'right'})
    }
   }
   await page.keyboard.down('r')
   assert(await wait(()=>pilot().reload>0,1800),'manual reload')
   await page.keyboard.up('r')
   assert(await wait(()=>!pilot().reload&&pilot().mags[0]===24,4000),'magazine did not refill')
 }
 await page.keyboard.down('w')
 const cadence=await page.evaluate(()=>new Promise(resolve=>{
   let n=0
   const start=performance.now()
   function frame(now){
     n++
     if(now-start<2700)requestAnimationFrame(frame)
     else resolve(Math.round(n*1000/(now-start)))
   }
   requestAnimationFrame(frame)
 }))
 console.log('Browser animation callbacks/sec',cadence)
 if(native) {
   assert.equal((await exited)[0],0)
 }
 await snap(game+(process.argv[3]||''))
 await page.keyboard.up('w')
 console.log('Browser packets',frames,'tick',last?.tick,'errors',errors)
 assert(last?.tick>60)
 if(feature)assert(last?.event)
 if(process.argv[3]==='arsenal'){
   assert.equal(last.players[0].weapon,2)
   assert(last.players[0].shots>=1)
   await page.mouse.up()
 }
 if(process.argv[3]==='hq')assert.equal(room.mapId,'hq')
 if(process.argv[3]==='roam')assert.equal(room.mode,'roam')
 if(game!=='apex')assert(await page.evaluate(()=>!!document.pointerLockElement),'mouse not captured')
 const peak=await page.evaluate(()=>window.gamePeak)
 console.log('Web audio peak',peak)
 assert(peak>.001,'no Web Audio output')
 assert.equal(errors,0)
} finally {if(native?.exitCode===null)native.kill();await browser?.close();server.kill()}
