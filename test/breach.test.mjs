import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,step,joinLive,standings} from '../server/match.mjs'
import {firearms,lineup} from '../shared/breach.mjs'
import {empty} from '../shared/world.mjs'
import {maps,sites} from '../shared/maps.mjs'
import {makeCup} from '../server/cup.mjs'
import {playlist} from '../shared/series8.mjs'

function round(){
  const m=createMatch('breach',[{id:'a'},{id:'b'}],'port','relay')
  m.tick=0
  m.players.forEach((p,j)=>Object.assign(p,{shield:0,x:0,z:-39+j*6}))
  return m
}
const play=(m,input={})=>step(m,new Map([['a',{...empty(),...input}]]))

test('Only four games are offered in the lobby, presets and custom cups',()=>{
  assert.deepEqual(Object.keys(lineup),['pulse','apex','orbit','breach'])
  for(const [id] of [...playlist,...['classic','lunch','all'].flatMap(k=>makeCup(k).schedule)])
    assert(Object.hasOwn(lineup,id))
  assert.deepEqual(Object.keys(maps.breach),['port','data','warehouse'])
})

for(const [weapon,gun] of firearms.entries())test(gun.name+' respects magazine, trigger interval and shot accuracy',()=>{
  const m=round(),[p,q]=m.players
  p.weapon=weapon
  play(m,{weapon,fire:true,pitch:-.066})
  assert.equal(p.shots,1)
  assert.equal(p.mags[weapon],gun.mag-1)
  assert.equal(p.hits,1)
  assert(q.hp<100)
  assert.equal(m.events.filter(e=>e.type==='ray').length,weapon===2?8:1)
  play(m,{weapon,fire:true})
  assert.equal(p.shots,1)
})

test('The shotgun recovery stays with the shotgun across switches',()=>{
 const m=round(),[p]=m.players
 p.weapon=2
 play(m,{weapon:2,fire:true,yaw:Math.PI})
 const pump=p.nextShot
 for(let j=0;j<15;j++)play(m,{weapon:3,yaw:Math.PI,fire:j===14})
 assert.equal(p.shots,2)
 assert(m.tick<pump)
 play(m,{weapon:2})
 assert.equal(p.nextShot,pump)
})

test('Weapon changes do not replenish bullets. Reloads lock fire until complete',()=>{
 const m=round(),[p]=m.players
 play(m,{fire:true,yaw:Math.PI})
 play(m,{reload:true})
 assert(p.reload)
 play(m,{weapon:2})
 assert.equal(p.reload,0)
 play(m,{weapon:0})
 assert.equal(p.mags[0],23)
 play(m,{reload:true})
 for(let i=1;i<firearms[0].reload;i++)play(m,{fire:true})
 assert.equal(p.shots,1)
 play(m)
 assert.equal(p.mags[0],24)
 p.mags[0]=0
 play(m,{fire:true,hook:true,dash:true,hookTap:{yaw:0,pitch:0}})
 assert(p.reload>0)
 assert.equal(p.hook,null)
 assert.equal(p.dash,0)
 assert.equal(p.shots,1)
})

test('Three uplinks win the match. Rounds swap sides and reset every loadout',()=>{
 const m=round(),[a,b]=m.players
 for(let n=0;n<5;n++){
   const attacker=m.players[m.team.attack]
   Object.assign(attacker,{x:sites[0].x,z:0,y:0})
   const controls=new Map([[attacker.id,{...empty(),use:true}]])
   for(let j=0;j<179;j++)assert.equal(step(m,controls),false)
   assert.equal(step(m,controls),n===4)
   if(n===4)break
   a.hp=9;b.mags[0]=0
   while(m.team.restart)play(m)
   assert.equal(a.hp,100)
   assert.equal(b.mags[0],24)
   assert.equal(m.team.attack,(n+1)%2)
 }
 assert.deepEqual(m.team.points,[3,2])
 assert.equal(standings(m)[0].id,'a')
})

test('Joining a round cannot grant fresh health or an extra life',()=>{
 const m=createMatch('breach',[{id:'a'},{id:'bot',bot:true}],'port','relay')
 m.tick=10
 const bot=m.players[1]
 bot.hp=17;bot.mags[1]=6
 const b=joinLive(m,{id:'b'})
 assert.equal(b.hp,17)
 assert.equal(b.mags[1],6)
 const extra=joinLive(m,{id:'c'})
 assert(extra.dead)
 for(let j=0;j<110;j++)play(m)
 assert(extra.dead)
})
