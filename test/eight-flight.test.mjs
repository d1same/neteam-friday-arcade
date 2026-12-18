import test from 'node:test'
import assert from 'node:assert/strict'
import { createMatch, step, standings } from '../server/match.mjs'
import { empty } from '../shared/world.mjs'

function sortie(mode='bombing',count=1,bot=false) {
  const roster=Array.from({length:count},(_,n)=>({id:'a'+n,name:'Pilot '+n,bot,avatar:n,plane:n%3}))
  const m=createMatch('orbit',roster,'cloud',mode)
  m.tick=0
  return m
}
function fly(m,ticks,input={}) {
  const controls=new Map(m.players.map(p=>[p.id,{...empty(),...input}]))
  for(let j=0;j<ticks;j++){
    m.events=[]
    if(step(m,controls))return true
  }
  return false
}

test('Bombing Run requires altitude and the current relay, limits launches and waits for impact',()=>{
  const m=sortie(), p=m.players[0], f=m.event
  Object.assign(p,f.relays[1],{y:10})
  fly(m,2,{use:true})
  assert.equal(f.payloads.length,0)
  Object.assign(p,f.relays[0])
  fly(m,2,{use:true})
  assert.equal(f.payloads.length,0)
  p.y=10
  fly(m,35,{use:true})
  assert.equal(f.payloads.length,1)
  assert.equal(f.remaining,2)
  fly(m,1,{use:true})
  assert.equal(f.remaining,1)
  assert.equal(p.score,5)
  assert.ok(p.reload>0)
  assert.equal(p.reflect,0)
  m.end=m.tick+1
  assert.equal(fly(m,1),true)
  assert.equal(standings(m)[0].win,false)
})

test('Bombing Run scales for nine bots and finishes all five escorted targets',()=>{
  const m=sortie('bombing',9,true)
  assert.equal(m.event.capacity,6)
  assert.equal(fly(m,m.end),true)
  assert.equal(m.event.stage,5)
  assert.equal(m.event.remaining,0)
  assert.equal(standings(m).filter(p=>p.win).length,9)
})

test('Combat damage reduces thrust and a slow landing fully repairs the aircraft',()=>{
  const m=sortie('squad'), p=m.players[0]
  p.hp=2
  fly(m,60,{z:1})
  assert.equal(p.fault,'ENGINE')
  assert.ok(p.vz>20&&p.vz<29)
  Object.assign(p,m.air.service,{vx:0,vy:0,vz:0})
  fly(m,89)
  assert.equal(p.service,89)
  assert.equal(p.hp,2)
  fly(m,1)
  assert.equal(p.fault,'')
  assert.equal(p.hp,5)
  assert.equal(p.service,0)
  assert.ok(m.events.some(e=>e.type==='pickup'&&e.kind==='repair'))
})

test('Formation benefits aligned squadmates and leaves opponents unaffected',()=>{
  const m=sortie('squad',3)
  for(const [i,p] of m.players.entries())Object.assign(p,{x:5*i,y:2,z:0,vz:18,yaw:0,pitch:0,dash:2})
  fly(m,20,{z:1})
  const [a,b,c]=m.players
  assert.ok(a.formation&&c.formation&&!b.formation)
  assert.ok(a.dash<b.dash&&c.regen>b.regen)
})

test('Cloud City hangar cores are traversable, while the hull deflects pilots',()=>{
  const m=sortie('wings'), p=m.players[0], h=m.air.hangars[0]
  Object.assign(p,{x:-23,y:h.y,z:h.z})
  fly(m,90,{yaw:Math.PI/2,z:1})
  assert.ok(p.x>19)
  Object.assign(p,{x:0,y:h.y,z:h.z+h.r-1,vx:0,vz:0})
  fly(m,1)
  assert.ok(p.z<h.z+h.r-3)
})
