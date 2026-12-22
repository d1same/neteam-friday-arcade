import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import WebSocket from 'ws'
import { randomBytes } from 'node:crypto'

const send = (ws, d) => ws.send(JSON.stringify(d))
function wait(ws, fn) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(Error('No matching message for ' + fn)), 12000)
    function message(buf) {
      const d = JSON.parse(buf)
      if (fn(d)) {
        clearTimeout(timeout)
        ws.off('message', message)
        resolve(d)
      }
    }
    ws.on('message', message)
  })
}

test('Play now starts each default game with bots and never launches another host’s lobby',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'arcade-play-'))
 const child=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,DATA_DIR:dir,PORT:0,LOOPBACK_ONLY:'1'}})
 child.stderr.pipe(process.stderr)
 const sockets=[]
 try{
  const [msg]=await once(child.stdout,'data')
  const port=String(msg).trim().split(' ').at(-1)
  async function client(web=false){
   const w=new WebSocket('ws://127.0.0.1:'+port+'/ws')
   sockets.push(w)
   await once(w,'open')
   const hello=wait(w,d=>d.type==='welcome')
   send(w,{type:'hello',key:randomBytes(16).toString('hex'),name:'Colleague',web,readySignal:web,protocol:82})
   w.player=(await hello).id
   return w
  }
  const host=await client(),guest=await client(true)
  const games=['pulse','apex','orbit','breach']
  for(const game of ['office','heist','desk','hours','packet']){
   const retired=wait(host,d=>d.type==='error')
   send(host,{type:'join',quick:true,game})
   assert.match((await retired).message,/no longer/)
  }
  const lobby=(w,game,condition)=>wait(w,d=>d.type==='lobby'&&d.rooms.some(r=>r.game===game&&condition(r)))
  for(const game of games){
   const begin=wait(host,d=>d.type==='start')
   send(host,{type:'join',quick:true,game})
   assert.equal((await begin).game,game)
   const state=await wait(host,d=>d.type==='frame')
   assert(state.players.some(p=>p.bot))
   const empty=lobby(host,game,r=>!r.playing&&!r.members.length)
   send(host,{type:'leave'})
   await empty
  }
  const game='pulse'
  // A cold browser still sees a preview while loading. A solo start only
  // shortens the countdown after that player actually renders the scene.
  for (const together of [false,true]) {
   const preview=wait(guest,d=>d.type==='frame'&&d.loading)
   send(guest,{type:'join',game,quick:true})
   assert.equal((await preview).tick,-180)
   if(together){
    const joined=wait(host,d=>d.type==='start')
    send(host,{type:'join',game,quick:true})
    await joined
   }
   const countdown=wait(guest,d=>d.type==='frame'&&!d.loading)
   send(guest,{type:'loaded'})
   const frame=await countdown
   assert.equal(frame.tick,together?-178:-58)
   const empty=lobby(guest,game,r=>!r.playing&&!r.members.length)
   if(together)send(host,{type:'leave'})
   send(guest,{type:'leave'})
   await empty
  }
  const ready=lobby(host,game,r=>r.members.length===1)
  send(host,{type:'join',game})
  await ready
  const together=lobby(host,game,r=>r.members.length===2&&!r.playing)
  send(guest,{type:'join',game,quick:true})
  await together
  let frames=0
  guest.on('message',data=>{if(JSON.parse(data).type==='frame')frames++})
  const preview=wait(guest,d=>d.type==='frame'&&d.loading)
  send(host,{type:'start'})
  await preview
  await new Promise(r=>setTimeout(r,630))
  assert.equal(frames,1)
  const live=wait(guest,d=>d.type==='frame'&&!d.loading)
  send(guest,{type:'loaded'})
  await live
  const third=await client()
  const joined=wait(third,d=>d.type==='start')
  send(third,{type:'join',quick:true,game})
  assert.equal((await joined).spectating,false)
  const seats=await wait(third,d=>d.type==='frame')
  assert.equal(seats.players.filter(p=>!p.bot&&!p.left).length,3)

  // Disconnect during the cold preview. Other players start immediately
  // while the missing player still has the normal reconnect grace period.
  const cold=await client(true)
  const loading=wait(cold,d=>d.type==='frame'&&d.loading)
  send(cold,{type:'join',game:'apex',quick:true})
  await loading
  const second=await client()
  const preview2=wait(second,d=>d.type==='frame'&&d.loading)
  send(second,{type:'join',game:'apex',quick:true})
  await preview2
  const running=wait(second,d=>d.type==='frame'&&!d.loading)
  cold.terminate()
  const started=await running
  assert.ok(started.players.some(p=>p.id===cold.player&&!p.left))
 }finally{
  for(const w of sockets)w.terminate()
  if(child.kill())await once(child,'exit')
  rmSync(dir,{recursive:true,force:true})
 }
})
