import test from 'node:test'
import assert from 'node:assert/strict'
import {catalog,series,districts,skies} from '../shared/season.mjs'
import {createMatch,step,standings,joinLive} from '../server/match.mjs'
import {makeCup,finishRound,fixture,mapFor} from '../server/cup.mjs'
import {Scores} from '../server/scores.mjs'
import {arenas} from '../shared/maps.mjs'
import {empty} from '../shared/world.mjs'

const roster=Array.from({length:9},(_,n)=>({id:'p'+n,name:'Player '+n,bot:true,car:n%7}))
for(const game in catalog)test('Full rounds and live seats / '+game,()=>{
 const ids=Object.keys(game==='apex'?districts:game==='pulse'?arenas:skies)
 let n=0
 for(const mode in catalog[game]){
  const id=mapFor(game,mode,ids[n++%ids.length])
  const m=createMatch(game,roster,id,mode)
  const inputs=new Map()
  for(let t=0;t<=16000;t++){
   if(t===250)assert(joinLive(m,{id:'visitor',name:'Visitor'}))
   const end=step(m,inputs)
   m.events.length=0
   if(t%100===0)for(const p of m.players)
    for(const k of ['x','y','z','yaw','score'])assert(Number.isFinite(p[k]),[mode,k,t].join(' '))
   if(end)break
   assert(t<16000,mode)
  }
  const rows=standings(m)
  console.log(mode,id,m.tick,rows[0].score,rows[0].finish)
  assert.equal(rows.length,9)
  assert(rows.every(r=>Number.isFinite(r.xp)))
 }
})
test('Cup vote, rotation, totals and history survive a results round trip',()=>{
 const c=makeCup(),s=new Scores(':memory:')
 for(const [game,mode,,mapId] of series){
  c.votes.p1=mapId
  assert.deepEqual(fixture(c),{game,mode,mapId})
  assert.equal(mapFor(game,mode,mapId),mapId)
  const result=finishRound(c,[{id:'p1',name:'A',win:true,place:1,hits:3,shots:6,top:2}])
  if(result.final)s.saveCup(result)
 }
 assert.equal(s.cups(true)[0].board[0].points,96)
 assert.equal(s.cups(false).length,0)
 s.db.close()
})
test('Flares break missile lock and respect cooldown',()=>{
 const m=createMatch('orbit',roster.slice(0,2).map(p=>({...p,bot:false})),'cloud','squad')
 m.tick=1
 m.bolts.push({id:'p1',target:'p0',life:3,power:1,x:0,y:0,z:0,dx:0,dy:0,dz:1,speed:80})
 step(m,new Map([['p0',{...empty(),flare:true}]]))
 assert.equal(m.bolts[0].target,null)
 assert.equal(m.players[0].flare,7)
})
const match=(mode)=> {
 const m=createMatch('pulse',roster.slice(0,2).map(p=>({...p,bot:false})),'gap',mode)
 m.tick=120
 for(const [i,p] of m.players.entries())Object.assign(p,{x:0,y:0,z:28+i*5,yaw:0,shield:0})
 return m
}
test('Holding the charge, releasing and swapping guns use server energy',()=>{
 const m=match('arsenal'),[p,q]=m.players
 for(let t=0;t<60;t++)step(m,new Map([[p.id,{...empty(),fire:true,weapon:3}]]))
 assert.equal(p.shots,0)
 assert.equal(p.energy,60)
 step(m,new Map([[p.id,{...empty(),weapon:3}]]))
 assert.equal(p.shots,1)
 assert.equal(p.energy,0)
 assert(q.dead>0)
 assert.equal(p.hits,1)
})
test('A grounded slide cannot stack velocity by tapping control',()=>{
 const m=match('lunar'),p=m.players[0]
 p.vx=10
 for(let n=0;n<20;n++){
  step(m,new Map([[p.id,{...empty(),slide:!(n%2),x:-1}]]))
  assert(p.vx<=16.21)
 }
 assert(p.slide>0)
})
test('Seek setup freezes hunter and unarmed disguise changes cannot fire',()=>{
 const m=match('props')
 const h=m.players.find(q=>q.faction),p=m.players.find(q=>!q.faction)
 const before=[h.x,h.z,p.prop]
 for(let t=0;t<60;t++)step(m,new Map(m.players.map(q=>[q.id,{...empty(),use:true,fire:true,z:1}])))
 assert.deepEqual([h.x,h.z,p.prop],[before[0],before[1],before[2]%5+1])
 assert.equal(h.shots+p.shots,0)
})
test('No kill reward to a newly converted player when the infection wins',()=>{
 const m=match('infected')
 const [p,h]=m.players
 assert(step(m,new Map([[h.id,{...empty(),yaw:Math.PI,fire:true}]])))
 assert.equal(p.faction,1)
 assert.deepEqual(standings(m).map(row=>[row.id,row.win]),[[h.id,true],[p.id,false]])
})
