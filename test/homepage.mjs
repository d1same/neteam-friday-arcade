// Run after the Godot web export and npm run build.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync } from 'node:fs'
import assert from 'node:assert/strict'
mkdirSync('reports',{recursive:true})
const server=spawn(process.execPath,['server/index.mjs'],{env:{
  ...process.env,PORT:'0',LOOPBACK_ONLY:'1',DATA_DIR:mkdtempSync('reports/landing-')
}})
server.stderr.pipe(process.stderr)
let browser
try{
  const [line]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
  const url='http://127.0.0.1:'+String(line).trim().split(' ').at(-1)
  browser=await chromium.launch({channel:'chromium',headless:true,args:['--enable-gpu']})
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  let room,match=false
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const msg=JSON.parse(payload)
    if(msg.type==='lobby')room=msg.rooms.find(r=>r.members.length)
    if(msg.type==='start')match=true
  }))
  await page.goto(url,{waitUntil:'networkidle'})
  await page.click('#next')
  await page.click('#controls')
  assert.match(await page.innerText('dialog'),/Grapple/)
  await page.keyboard.press('Escape')
  await page.click('#leader')
  await page.selectOption('#filter','apex')
  await page.getByText(/No ranked matches/).waitFor()
  await page.keyboard.press('Escape')
  for(const width of [320,390,768,1366]){
    await page.setViewportSize({width,height:768})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
  }
  assert.equal((await (await fetch(url+'/arcade.json')).json()).online,0)
  await page.locator('[data-game="orbit"]').click()
  assert.equal(await page.getAttribute('#web','href'),'/play/#quick-orbit')
  assert.equal(await page.getAttribute('#room','href'),'/play/#orbit')
  await page.click('#room')
  for(let i=0;i<160&&!room;i++)await page.waitForTimeout(250)
  assert.equal(room?.game,'orbit')
  assert.equal(room?.members.length,1)
  assert.equal(match,false)
  assert.equal(page.url(),url+'/play/')
  await page.locator('#launch').waitFor({state:'detached',timeout:5000})
  const friend=await browser.newPage({viewport:{width:1366,height:768}})
  await friend.goto(url)
  await friend.locator('[data-game="orbit"] .activity').waitFor()
  assert.equal(await friend.getAttribute('#web','href'),'/play/#orbit')
  assert.equal(await friend.innerText('#web'),'Join room')
  await friend.locator('[data-game="pulse"]').click()
  await Promise.all([
    friend.waitForResponse(r=>r.url().includes('/arcade.json')),
    friend.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')))
  ])
  assert.equal(await friend.getAttribute('#web','href'),'/play/#quick-pulse')
  assert.deepEqual(errors,[])
  console.log('Homepage opened Void Shift waiting room with one seat and no auto-start.')
} finally {
  await browser?.close()
  server.kill()
}
