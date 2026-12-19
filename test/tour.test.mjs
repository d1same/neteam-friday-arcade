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
import { existsSync } from 'node:fs'
import { makeCup, fixture, mapFor } from '../server/cup.mjs'
import { gameModes } from '../shared/maps.mjs'
import { playlist } from '../shared/series8.mjs'
import { createMatch,step } from '../server/match.mjs'
import { driveTrack } from '../server/raceway.mjs'
import { empty } from '../shared/world.mjs'

test('custom tournament playlists preserve repeats and only select real modes and maps',()=>{
 const order=[11,3,4,6,3,0,1,2,5,7,8,9]
 const cup=makeCup('custom',order)
 for(const [j,index] of order.entries()){
  cup.round=j
  const [game,mode,primary,alternate]=playlist[index]
  assert(gameModes[game][mode],mode)
  assert.equal(mapFor(game,mode,primary),primary)
  assert.equal(mapFor(game,mode,alternate),alternate)
  cup.votes={a:alternate,b:alternate,c:primary}
  assert.deepEqual(fixture(cup),{game,mode,mapId:alternate})
 }
 assert.notEqual(makeCup('custom',[0,900]).schedule.length,2)
})
test('full server restart preserves the voted map, profile seats and match, waits for browser redraw',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'neteam-resume-'))
 const keys=Array.from({length:3},()=>randomBytes(16).toString('hex'))
 let server,port
 const sockets=[]
 async function boot(){
  server=spawn(process.execPath,['server/index.mjs'],{env:{...process.env,DATA_DIR:dir,PORT:0,LOOPBACK_ONLY:'1'}})
  server.stderr.pipe(process.stderr)
  const [s]=await once(server.stdout,'data',{signal:AbortSignal.timeout(10000)})
  port=String(s).trim().split(' ').at(-1)
 }
 async function connect(i,rejoining=false){
  const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws')
  sockets[i]=ws
  await once(ws,'open')
  const joined=wait(ws,d=>rejoining?d.type==='start':d.type==='lobby'&&d.rooms[0].members.length===i+1)
  send(ws,{type:'hello',protocol:82,web:i===0,key:keys[i],name:'Crew '+i})
  if(!rejoining)send(ws,{type:'join',game:'pulse'})
  return joined
 }
 async function stop(){
  const gone=once(server,'exit')
  server.kill()
  await gone
 }
 try{
  await boot()
  for(let i=0;i<3;i++)await connect(i)
  const all=wait(sockets[0],d=>d.type==='lobby'&&d.rooms[0].ballots.length===3)
  send(sockets[0],{type:'map',mapId:'gap'})
  for(let i=1;i<3;i++)send(sockets[i],{type:'mapVote',mapId:'hq'})
  await all
  const go=wait(sockets[0],d=>d.type==='start')
  send(sockets[0],{type:'start'})
  assert.equal((await go).mapId,'hq')
  const before=await wait(sockets[0],d=>d.type==='frame'&&d.loading)
  assert(existsSync(join(dir,'active-v8.bin')))
  await stop()
  await boot()
  for(let j=0;j<3;j++)assert.equal((await connect(j,true)).mapId,'hq')
  const after=await wait(sockets[0],d=>d.type==='frame'&&d.loading)
  assert.deepEqual(after.players.map(p=>p.id),before.players.map(p=>p.id))
  send(sockets[0],{type:'loaded'})
  await wait(sockets[0],d=>d.type==='frame'&&!d.loading&&d.tick>before.tick)
  for(const ws of sockets)send(ws,{type:'leave'})
  await wait(sockets[0],d=>d.type==='lobby'&&!d.rooms[0].members.length)
 }finally{
  for(const ws of sockets)ws.terminate()
  if(server&&server.exitCode===null&&!server.killed)await stop()
  rmSync(dir,{recursive:true,force:true})
 }
})
test('tandem pairs score together and soft posts break without stopping the car',()=>{
 const m=createMatch('apex',[{id:'one'},{id:'two'}],'touge','drift','casual')
 const [p,q]=m.players
 m.tick=5
 const inputs=new Map()
 for(const car of m.players){
  Object.assign(car,{speed:26,yaw:0,vz:24,vx:9,gear:24})
  inputs.set(car.id,{...empty(),jump:true})
 }
 step(m,inputs)
 for(const car of [p,q]){
  assert(car.tandem)
  assert.equal(car.score,car.driftPoints*2)
 }
 Object.assign(p,m.bollards[0],{vx:0,vz:10,speed:10,section:4})
 driveTrack(m,p)
 assert.equal(m.event.broken[0],606)
 assert(p.vz>0)
})
import {Scores} from '../server/scores.mjs'
test('office records compare like units and never rank solo players or bots',()=>{
 const s=new Scores(':memory:')
 const a={id:'a',name:'One',shots:22,hits:11,win:true,longest:23,avatar:0,score:27,top:1,deaths:0,best:19,xp:11}
 const b={...a,id:'b',name:'Two',shots:1,hits:1,win:false,longest:16,best:12,deaths:1,score:8}
 const c={...b,id:'c',name:'Three',bot:true,longest:55,best:2}
 try{
  for(const [game,mode] of [['pulse','solo'],['desk','collapse'],['apex','clash']]){
   s.save(game,[a,b,c],Date.now(),'hq',mode)
   s.save(game,[{...a,name:'Solo',best:1,longest:65}],Date.now(),'hq',mode)
  }
  const list=s.honors().specials
  assert.equal(list.length,4)
  assert.deepEqual(list.map(t=>[t.name,t.value]),[['One',50],['Two',12],['Two',8],['One',23]])
 }finally{s.db.close()}
})
test('sustained rapid fire triggers cooling, while short bursts recover normally',()=>{
 for(const weapon of [1,8]){
 const m=createMatch('pulse',[{id:'player',avatar:0}],'terminal','range','casual')
 m.tick=1
 const p=m.players[0]
 const input=new Map([[p.id,{...empty(),fire:true,weapon}]])
 for(let i=0;i<300&&!p.vent;i++)step(m,input)
 assert(p.vent)
 const n=p.shots
 for(let i=0;i<60;i++)step(m,input)
 assert.equal(p.shots,n)
 for(let i=0;i<50;i++)step(m,input)
 assert(p.shots>n&&!p.vent)
 input.get(p.id).fire=false
 for(let i=0;i<120;i++)step(m,input)
 assert.equal(p.heat,0)
 }
})
