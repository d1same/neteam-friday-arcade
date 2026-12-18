import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createMatch,step,standings,joinLive} from '../server/match.mjs'
import {empty} from '../shared/world.mjs'
import {Scores} from '../server/scores.mjs'

const crew=Array.from({length:9},(_,n)=>({id:'employee'+n,name:'Tech '+n,avatar:n}))
const vault=()=>createMatch('heist',crew,'treasury','vault')
test('Vault racks occlude camera beams and hide players. The alarm follows an exposure warning',()=>{
  const m=vault(),p=m.players[0]
  m.tick=132
  Object.assign(p,{x:-13,y:0,z:-20,immune:0})
  for(let i=0;i<16;i++)step(m,new Map())
  assert(m.event.cams[0].ranges[4]<3.5)
  assert.equal(p.stun,0)
  assert.equal(p.exposure,0)
  p.z=-13
  step(m,new Map())
  assert.equal(p.exposure,1)
  assert.equal(p.stun,0)
  for(let i=0;i<11;i++)step(m,new Map())
  assert(p.stun>0)
  assert.match(m.event.label,/ALARM/)
})
test('Cup Heist splits the time evenly, swaps spawn points and awards furthest progress',()=>{
  const m=vault(),p=m.players[0],q=m.players[1]
  m.end=90*60
  m.tick=0
  step(m,new Map())
  assert.equal(m.legDuration,45*60)
  assert.equal(m.event.attack,0)
  m.tick=m.legDuration-1
  m.event.progress[0]=1
  p.carrying=true
  assert.equal(step(m,new Map()),false)
  assert.equal(p.carrying,false)
  assert.equal(m.history.length,0)
  assert.equal(m.event.attack,1)
  assert.equal(p.z,32)
  assert.equal(q.z,-32)
  m.tick=m.end-1
  m.event.progress[1]=1.5
  assert(step(m,new Map()))
  assert.equal(m.winningSide,1)
  assert.equal(standings(m).filter(p=>p.win).length,4)
})
test('Heist breaks successful extraction ties by elapsed leg time',()=>{
  const m=vault()
  for(const [n,elapsed] of [1500,1470].entries()){
    const p=m.players[n]
    Object.assign(p,{x:0,y:0,z:-36,carrying:true,progress:27,immune:30})
    m.event.stage=2
    m.event.holder=p.id
    m.tick=m.event.legStart+elapsed-1
    assert.equal(step(m,new Map([[p.id,{...empty(),use:true}]])),n===1)
    assert.equal(m.event.times[n],elapsed)
    assert.equal(m.legDuration,4800)
  }
  assert.equal(m.winningSide,1)
})
test('Rejoining cannot duplicate a dropped drive, and replacing a bot preserves its vulnerability',()=>{
  const m=vault(),p=m.players[0],bot=m.players[2]
  m.tick=200
  Object.assign(p,{carrying:true,progress:26,left:true})
  Object.assign(m.event,{holder:p.id,stage:2})
  step(m,new Map())
  const restored=joinLive(m,crew[0])
  assert(!restored.carrying&&!restored.progress)
  Object.assign(bot,{carrying:true,bot:true,immune:0,shield:0,cool:.9})
  Object.assign(m.event,{holder:bot.id,stage:2})
  const next=joinLive(m,{id:'guest',name:'Guest',avatar:2})
  assert.equal(next.immune,0)
  assert.equal(next.cool,.9)
  assert(next.carrying&&m.event.holder===next.id)
  assert.equal(m.players.filter(q=>q.carrying).length,1)
})
for(const mode of ['bounty','revenge'])test('Laser bonus / '+mode,()=>{
  const m=createMatch('pulse',crew.slice(0,2),'gap',mode)
  let [p,q]=m.players
  if(p.vip)[p,q]=[q,p]
  Object.assign(p,{x:0,y:0,z:28,shield:0,lastAttacker:q.id})
  Object.assign(q,{x:0,y:0,z:33,shield:0})
  m.tick=120
  step(m,new Map([[p.id,{...empty(),fire:true}]]))
  assert(q.dead>0&&!q.out)
  assert.equal(p.score,3)
  assert.equal(p.revenge,1)
  if(mode==='bounty'){
    assert(p.vip&&!q.vip)
    m.tick+=479
    step(m,new Map())
    assert.equal(p.score,4)
  }
})
test('Three teams of three keep slots across substitutions and persist one control total per crew',t=>{
  const m=createMatch('pulse',crew.map((p,n)=>({...p,bot:n===7})),'data','departments')
  assert.equal(joinLive(m,{id:'late',name:'Late',avatar:8}).faction,1)
  for(const faction of [0,1,2])assert.equal(m.players.filter(p=>p.faction===faction).length,3)
  m.event.points=[19,23,44]
  m.tick=59
  m.players.forEach((p,i)=>Object.assign(p,{x:0,y:0,z:i===2?0:32}))
  assert(step(m,new Map()))
  const rows=standings(m)
  assert.equal(rows.filter(r=>r.win).length,3)
  const dir=mkdtempSync(join(tmpdir(),'net-competition-'))
  const path=join(dir,'standings.sqlite')
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const a=new Scores(path)
  try{
    a.save('pulse',rows,Date.now(),'data','departments')
    a.save('pulse',[rows[0]],Date.now(),'data','departments')
  }finally{a.db.close()}
  const b=new Scores(path)
  try{
    assert.deepEqual(b.honors().departments.map(r=>[r.faction,r.played,r.wins,r.control]),
      [[2,1,1,45],[1,1,0,23],[0,1,0,19]])
    assert(b.profile(rows[0].id).titles.find(x=>x.name==='Department Lead').earned)
  }finally{b.db.close()}
})
test('Completed UTC months, office records and earned cosmetic titles exclude practice and bots',t=>{
  const db=new Scores(':memory:')
  t.after(()=>db.db.close())
  const row={...crew[0],score:16,win:true,xp:55,hits:14,shots:20,deaths:2,top:6}
  const runner={...row,...crew[1],score:2,xp:21,win:false,top:2}
  const bot={...runner,...crew[2],score:200,bot:true}
  assert.equal(db.honors().champions.length,0)
  db.save('pulse',[row,runner,bot],Date.UTC(2024,1,1)-1,'gap','solo')
  db.save('pulse',[{...runner,score:300,xp:500}],Date.UTC(2024,1,1)-1,'gap','solo')
  db.save('pulse',[row,runner],Date.now(),'gap','teams')
  const result=db.read('',false,false)
  assert.deepEqual(result.champions,[{name:row.name,month:'2024-01',xp:55,wins:1}])
  assert.equal(result.records[0].score,16)
  const profile=db.profile(row.id)
  assert.equal(profile.monthsWon,1)
  for(const item of profile.titles)assert.match(item.badge,/^[0-6]{64}$/)
  const crown=profile.titles.find(t=>t.name==='Office Legend')
  assert.equal(db.title(row.id,crown.badge),crown.name)
  assert.equal(db.title(runner.id,crown.badge),'')
})
test('Ranked Pulse records the nearest impact volume, accuracy and longest hit',t=>{
  const db=new Scores(':memory:')
  t.after(()=>db.db.close())
  for(const [height,spot] of [[1.68,'head'],[1.22,'torso'],[.35,'legs']]){
    const m=createMatch('pulse',crew.slice(0,2),'gap','solo')
    const [p,q]=m.players
    m.tick=125
    Object.assign(p,{x:0,z:-29,y:0,shield:0})
    Object.assign(q,{x:0,z:31,y:0,shield:0})
    const fire=pitch=>step(m,new Map([[p.id,{...empty(),pitch,fire:true}]]))
    fire(1)
    p.cool=0
    fire(Math.atan2(height-1.57,60))
    const tag=m.events.find(e=>e.type==='tag')
    assert.equal(tag.spot,spot)
    assert(tag.meters>59&&tag.meters<60)
    const rows=standings(m)
    assert.equal(rows[0].longest,tag.meters)
    db.save('pulse',rows,Date.now(),'gap','solo')
    db.save('pulse',[rows[0]],Date.now(),'gap','solo')
    db.save('pulse',rows,Date.now(),'gap','range')
    db.save('pulse',rows,Date.now(),'gap','roof')
  }
  const report=db.profile(crew[0].id).precision
  assert(report.longest>59&&report.longest<60)
  assert.deepEqual([report.games,report.shots,report.hits,report.accuracy],[3,6,3,50])
  assert.deepEqual([report.heads,report.torso,report.legs],[1,1,1])
})
test('A penetrating shot credits each exposed target but counts only once for accuracy',()=>{
  const m=createMatch('pulse',crew.slice(0,4),'gap','snipers')
  const p=m.players[0]
  m.tick=125
  m.players.forEach((q,n)=>Object.assign(q,{x:0,y:0,z:25+n*3,shield:n===3?1:0}))
  step(m,new Map([[p.id,{...empty(),fire:true}]]))
  assert.equal(p.shots,1)
  assert.equal(p.hits,1)
  assert.equal(p.heads,2)
  assert(p.longest>5&&p.longest<6)
  assert(!m.players[3].dead)
})
test('Department drafts remember people after restart, fill with bots and loan out overflow for one round',t=>{
  const dir=mkdtempSync(join(tmpdir(),'net-draft-'))
  const path=join(dir,'draft.sqlite')
  let db
  t.after(()=>{db?.db.close();rmSync(dir,{recursive:true,force:true})})
  const first=new Scores(path)
  const bots=crew.map((p,n)=>({...p,id:'bot'+n,bot:true}))
  const extra={...crew[0],id:'employee9'}
  try{
    assert.deepEqual(first.draft(crew),crew)
    first.draft([extra,...bots.slice(1)])
    assert.equal(first.profile(extra.id).department,0)
    assert.equal(first.profile(bots[1].id).department,-1)
  }finally{first.db.close()}
  db=new Scores(path)
  const reversed=db.draft([...crew].reverse())
  reversed.forEach((p,n)=>assert.equal(crew.indexOf(p)%3,n%3))
  const crowded=[crew[0],crew[3],crew[6],extra,...bots.slice(4)]
  const seats=db.draft(crowded)
  assert.equal(new Set(seats).size,9)
  assert.deepEqual([seats[0],seats[3],seats[6]],crowded.slice(0,3))
  assert.notEqual(seats.indexOf(extra)%3,0)
  const m=createMatch('pulse',seats,'data','departments')
  db.save('pulse',standings(m),Date.now(),'data','departments')
  assert.equal(db.profile(extra.id).department,0)
  const next=db.draft([crew[1],extra,...bots.slice(2)])
  assert.equal(next[0],extra)
  assert.equal(next[1],crew[1])
  assert.equal(next.filter(p=>p.bot).length,7)
})
