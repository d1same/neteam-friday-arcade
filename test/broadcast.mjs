import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync} from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('reports',{recursive:true})
const server=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,PORT:'0',LOOPBACK_ONLY:'1',DATA_DIR:mkdtempSync('reports/web-test-')}})
server.stderr.pipe(process.stderr)
let browser,host
try {
 const [info]=await once(server.stdout,'data')
 const url='http://arcade.test:'+String(info).trim().split(' ').at(-1)
 browser=await chromium.launch({headless:true,channel:'chromium',args:['--host-resolver-rules=MAP arcade.test 127.0.0.1','--no-proxy-server','--enable-webgl','--enable-gpu','--use-angle=d3d11','--disable-background-timer-throttling']})
 const page=await browser.newPage({viewport:{width:1440,height:810}})
 let joined=false,seen=false,loading=true,viewing=false
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,230))})
 page.on('websocket',socket=>socket.on('framereceived',({payload})=>{
  const m=JSON.parse(payload)
  if(m.type==='lobby')seen=true
  if(m.type==='start'&&m.spectating)viewing=true
  if(m.type==='frame'&&m.tick>0)loading=false
 }))
 const wait=async(fn)=>{for(let i=0;i<210&&!fn();i++)await page.waitForTimeout(200);assert(fn(),JSON.stringify(errors))}
 const click=async(x,y)=>{await page.mouse.move(x,y);await page.mouse.down();await page.waitForTimeout(130);await page.mouse.up();await page.waitForTimeout(580)}
 const snap=key=>page.screenshot({path:'reports/web-'+key+'.jpg',type:'jpeg',quality:91,timeout:20000})
 await page.goto(url+'/play/')
 await wait(()=>seen)
 await page.waitForTimeout(1800)
 await click(860,45)
 await click(1060,604)
 await snap('library')
 const download=page.waitForResponse(r=>r.url().endsWith('/ultra-v8.zip'),{timeout:20000})
 await click(1080,627)
 const archive=await download
 assert.equal(archive.status(),200)
 await archive.finished()
 assert(Number(archive.headers()['content-length'])>20000000)
 await page.waitForTimeout(12600)
 await snap('library-on')
 host=new WebSocket(url.replace('http://arcade.test','ws://127.0.0.1')+'/ws')
 const send=d=>host.send(JSON.stringify(d))
 host.onopen=()=>send({type:'hello',name:'TV host',protocol:82,key:crypto.randomUUID().replaceAll('-','')})
 host.onmessage=({data})=>{
  const msg=JSON.parse(data)
  if(msg.type==='welcome'){
   send({type:'join',game:'pulse'})
   send({type:'mode',mode:'bounty'})
   send({type:'start'})
  }else if(msg.type==='start')joined=true
 }
 await wait(()=>joined)
 await page.goto(url+'/')
 await page.goto(url+'/play/#tv')
 await wait(()=>viewing&&!loading)
 await page.waitForTimeout(11500)
 const state=await (await fetch(url.replace('arcade.test','127.0.0.1')+'/operations.json')).json()
 assert.equal(state.rooms[0].players,1)
 assert.equal(state.rooms[0].watching,1)
 await snap('tv')
 assert.deepEqual(errors,[])
 console.log('HD archive fetched from Settings and Arcade TV followed a live match without taking a seat.')
}finally{host?.close();await browser?.close();server.kill()}
