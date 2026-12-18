import test from 'node:test'
import assert from 'node:assert/strict'
import {toursById,party} from '../shared/expansion.mjs'
import {createMatch,step,joinLive,standings} from '../server/match.mjs'
import {Scores} from '../server/scores.mjs'
import {deploy,gadgets,driveTrack} from '../server/raceway.mjs'
const roster=Array.from({length:9},(_,n)=>({id:'b'+n,name:'Tech '+n,avatar:n,bot:true,car:n%7}))
for(const mode in party)test('Office Mayhem / '+mode,()=>{
 const m=createMatch('office',roster,'floor',mode)
 const input=new Map()
 for(let n=0;n<7500;n++){
  if(n===92)assert(joinLive(m,{id:'guest',name:'Guest'}))
  const done=step(m,input)
  m.events.length=0
  if(done)break
  assert(n<7499)
 }
 assert.equal(standings(m).length,9)
 assert(m.players.every(p=>[p.x,p.y,p.z,p.score].every(Number.isFinite)))
})
for(const [id,track] of Object.entries(toursById))test('Two lap circuit / '+id,()=>{
 const m=createMatch('apex',roster.slice(0,3),id,'sprint')
 const input=new Map()
 for(let j=0;j<=15000;j++){
  const done=step(m,input)
  m.events.length=0
  if(done)break
 }
 assert(m.players.every(p=>[p.x,p.y,p.z,p.score,p.roll,p.tilt].every(Number.isFinite)))
 assert(m.players.some(p=>p.gate>=track.path.length/3),id+' gates '+m.players.map(p=>p.gate)+' of '+track.path.length/3)
})
test('Rally devices stay finite on a banked road',()=>{
 for(const device of ['EMP','Rocket','Oil','Magnet','Cloak','Jump','Cable','Swap','Barrier','Tire']){
  const m=createMatch('apex',roster,'glacier','rally')
  const p=m.players[0]
  p.device=device
  deploy(m,p,m.players)
  for(let i=0;i<600;i++)gadgets(m,m.players)
  assert.equal(m.event.objects.length,0)
  assert(m.players.every(q=>[q.x,q.y,q.z,q.vx,q.vz].every(Number.isFinite)))
 }
})
test('Every green shortcut registers the correct gate once in route order',()=>{
 for(const [id,track] of Object.entries(toursById)){
  const m=createMatch('apex',roster,id,'sprint')
  const p=m.players[0],k=m.cut
  const l=track.path[k-5],r=track.path[k+5]
  Object.assign(p,{section:k,gate:k/6-1,x:(l[0]+r[0])/2,z:(l[2]+r[2])/2,roll:0,tilt:0})
  driveTrack(m,p)
  assert(p.cut,id)
  p.gate++
  driveTrack(m,p)
  assert(!p.cut,id)
 }
})
test('Ranked career separates practice and monthly results',()=>{
 const db=new Scores(':memory:')
 const row={id:'t',name:'Sam',avatar:1,win:true,score:8,hits:3,shots:4,top:5,deaths:0,xp:50}
 const pair=[row,{...row,id:'r',name:'River',win:false}]
 db.save('office',pair,1,'floor','printer')
 db.save('office',pair,Date.now(),'floor','chairs')
 db.save('office',[row],Date.now(),'floor','cable')
 const profile=db.profile('t')
 assert.equal(profile.games,2)
 assert.equal(profile.rival.wins,2)
 assert.equal(profile.records[0].best,8)
 assert(profile.trophies.includes('On fire'))
 assert.equal(db.read('office','month',false).board[0].played,1)
 db.db.close()
})
