import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {series} from '../shared/season.mjs'

// Give a private, temporary test server a fast monotonic clock. The real
// simulation still advances one fixed physics step at a time.
test('Friday Cup runs all eight voted rounds over a single socket and persists the podium', {timeout:90000},async()=>{
 const code=`
 const clock=performance.now.bind(performance)
 // Speed up physics while keeping the 12-second vote open for at least
 // half a real second. Also cap clock jumps when CI suspends the worker.
 let last=clock(),virtual=0
 performance.now=()=>{
   const now=clock()
   virtual+=Math.min(250,(now-last)*24)
   last=now
   return virtual
 }
 await import('./server/index.mjs')`
 const dir=mkdtempSync(join(tmpdir(),'neteam-cup-'))
 const child=spawn(process.execPath,['--input-type=module','-e',code],{
   env:{...process.env,LOOPBACK_ONLY:'1',PORT:'0',DATA_DIR:dir},
   stdio:['ignore','pipe','inherit']
 })
 let ws
 try{
   const [out]=await once(child.stdout,'data')
   const port=String(out).trim().split(' ').at(-1)
   ws=new WebSocket('ws://127.0.0.1:'+port+'/ws')
   const send=d=>ws.send(JSON.stringify(d))
   const rounds=[]
   const result=await new Promise((resolve,reject)=>{
    ws.onerror=reject
    ws.onopen=()=>send({type:'hello',key:crypto.randomUUID().replaceAll('-',''),protocol:80,name:'Cup host'})
    ws.onmessage=({data})=>{
     const d=JSON.parse(data)
     if(d.type==='error')reject(Error(d.message))
     if(d.type==='welcome'){
      send({type:'join',game:'pulse'})
      send({type:'bots',count:1})
      send({type:'cup'})
     }
     if(d.type==='start')rounds.push([d.room,d.game,d.mode,d.mapId])
     if(d.type==='end'){
      if(d.cup.final)send({type:'scores',practice:true})
      else send({type:'vote',mapId:d.cup.vote[1]})
     }
     if(d.type==='scores')resolve(d)
    }
   })
   assert.deepEqual(rounds,series.map(([game,mode,a,b],i)=>['pulse',game,mode,i?b:a]))
   assert.equal(result.cups[0].round,8)
   assert.equal(result.cups[0].board[0].name,'Cup host')
   assert.equal(result.board[0].played,8)
 }finally{ws?.close();if(child.kill())await once(child,'exit');rmSync(dir,{recursive:true,force:true})}
})
