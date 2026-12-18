import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch, step, joinLive, standings} from '../server/match.mjs'
import {empty} from '../shared/world.mjs'

const roster = [{id:'a',name:'Dev'}, {id:'b',name:'QA'}]
function match(game='orbit',map='belt',mode='wings'){
  const m=createMatch(game,roster,map,mode)
  m.tick=0
  for(const [i,p] of m.players.entries())Object.assign(p,{x:0,y:0,z:i?16:-20,yaw:0,pitch:0,shield:0})
  return m
}
const drive=(m,n=1,a={},b={})=>{
  for(let i=0;i<n;i++)step(m,new Map([['a',{...empty(),...a}],['b',{...empty(),...b}]]))
}
test('flight follows pitch both forwards and in reverse, late pilots spawn in 3D',()=>{
  const m=match(), p=m.players[0]
  drive(m,40,{pitch:.6,z:1})
  assert(p.y>8 && p.z>-10)
  drive(m,80,{pitch:.6,z:-1})
  assert(p.y<0 && p.z<-20)
  const q=joinLive(m,{id:'c',name:'IT'})
  assert.equal(q.hp,5)
  assert(Number.isFinite(q.pitch))
})
test('charge, lock, rock cover, altitude and deflection use the same flight volume',()=>{
  let m=match()
  drive(m,72,{charge:true})
  assert.equal(m.players[0].charge,72)
  drive(m,14)
  assert.equal(m.players[0].score,3)
  assert.equal(m.players[1].deaths,1)
  m=match()
  drive(m,1,{hook:true})
  assert.equal(m.bolts[0].target,'b')
  drive(m,30)
  assert.equal(m.players[1].hp,2)
  m=match('orbit','eye')
  m.players[0].z=-35
  m.players[1].z=35
  drive(m,36,{hook:true,fire:true})
  assert.equal(m.players[0].lock,null)
  assert.equal(m.players[1].hp,5)
  m=match()
  m.players[1].y=14
  drive(m,30,{fire:true})
  assert.equal(m.players[1].hp,5)
  m=match()
  drive(m,1,{fire:true},{use:true})
  drive(m,26)
  assert.equal(m.players[1].hp,5)
  assert.equal(m.players[0].hp,4)
})
test('HQ glass stops the first ray, then exposes the player behind it',()=>{
  const m=match('pulse','hq','solo')
  m.players[1].z=-7
  drive(m,1,{fire:true})
  assert.equal(m.shattered.filter(Boolean).length,1)
  assert(m.events.some(e=>e.type==='shatter' && e.at.length===3))
  assert.equal(m.players[1].deaths,0)
  drive(m,42,{fire:true})
  assert.equal(m.players[1].deaths,1)
})
test('Free drive allows reversing, traffic, steering, live joins and no XP',()=>{
  const m=match('apex','neon','roam')
  drive(m,50,{z:-1})
  assert(m.players[0].z<-20)
  drive(m,22,{z:-1,x:1})
  assert(m.players[0].x<0)
  assert.equal(m.traffic.length,15)
  assert.equal(joinLive(m,{id:'c',name:'IT'}).gear,0)
  assert(standings(m).every(p=>p.xp===0))
})
for(const id of ['eye','belt'])test('nine pilot round on '+id,()=>{
  const m=createMatch('orbit',Array.from({length:9},(_,j)=>({id:'cpu'+j,bot:true})),id,'wings')
  let finished=false
  while(m.tick<=m.end && !finished){
    finished=step(m,new Map())
    m.events.length=0
    if(m.tick%90===0)for(const p of m.players){
      assert(Math.abs(p.x)<=176 && Math.abs(p.y)<=64 && Math.abs(p.z)<=148)
      assert(p.hp>=0 && p.hp<=5)
    }
  }
  assert(finished)
  assert(m.players.some(p=>p.score>0))
})
