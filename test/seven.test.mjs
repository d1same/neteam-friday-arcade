import test from 'node:test'
import assert from 'node:assert/strict'
import {createMatch,step,standings,joinLive} from '../server/match.mjs'
import {mapFor,makeCup,finishRound,fixture} from '../server/cup.mjs'
import {extraParty} from '../shared/seven.mjs'
import {empty} from '../shared/world.mjs'
const roster=Array.from({length:9},(_,n)=>({id:'t'+n,bot:true,name:'Tech '+n,avatar:n,plane:n%3}))
for(const [game,mode] of [['desk','collapse'],['heist','vault'],...Object.keys(extraParty).map(k=>['office',k])]){
 test('Full session with substitution / '+mode,()=>{
  const m=createMatch(game,roster,mapFor(game,mode,''),mode),inputs=new Map()
  for(let j=0;j<11000;j++){
   if(j===700)assert(joinLive(m,{id:'guest',name:'New player'}))
   if(step(m,inputs))break
   m.events=[]
   if(j%90===0)for(const p of m.players)assert([p.x,p.y,p.z,p.score,p.vx,p.vy,p.vz].every(Number.isFinite))
   assert(j<10999)
  }
  assert.equal(standings(m).length,9)
 })
}
test('Vault extraction must recover if the carrier disconnects',()=>{
 const m=createMatch('heist',roster.slice(0,4),'treasury','vault')
 m.event.stage=2;m.event.holder=m.players[0].id;m.players[0].left=true;m.tick=1
 step(m,new Map())
 assert.equal(m.event.stage,1)
 assert.equal(m.event.holder,null)
})
test('Broken tiles eliminate grounded players but permit jumps',()=>{
 const m=createMatch('desk',roster.slice(0,3).map(p=>({...p,bot:false})),'highrise','collapse')
 m.tick=1;m.event.tiles.fill(-1);m.event.tiles[40]=0
 const inputs=new Map([['t1',{...empty(),jump:true}]])
 step(m,inputs)
 assert(m.players[0].out)
 assert(!m.players[1].out)
})
test('All tournament presets point at legal locations',()=>{
 for(const preset of ['classic','lunch','all']){
  const c=makeCup(preset)
  while(c.round<c.schedule.length){
   const f=fixture(c)
   assert.equal(mapFor(f.game,f.mode,f.mapId),f.mapId)
   assert.equal(finishRound(c,[]).total,c.schedule.length)
  }
 }
})

import {TeamRadio} from '../server/voice.mjs'
import {EventEmitter} from 'node:events'
test('Radio tickets are single use and audio stays in a live team',()=>{
 const socket=()=>Object.assign(new EventEmitter(),{bufferedAmount:0,readyState:1,heard:0,send(){this.heard++},close(){this.readyState=3;this.emit('close')}})
 const party=['one','two','three'].map(id=>({game:'heist',ws:socket(),id}))
 const room={match:{mode:'vault',players:party.map(({id},i)=>({id,faction:i===2?1:0}))}}
 const voice=new TeamRadio(new Map([['heist',room]]))
 const peers=party.map(u=>{
  const t=voice.request(u),s=socket()
  assert(t)
  assert.equal(voice.connect(s,t),u)
  assert.equal(voice.connect(socket(),t),undefined)
  return s
 })
 assert.equal(voice.request({...party[0],watching:'heist'}),null)
 voice.talk(party[0],peers[0],Buffer.alloc(1200))
 assert.deepEqual(peers.map(s=>s.heard),[0,1,0])
 room.match=null
 assert.equal(voice.request(party[0]),null)
 for(const p of party)voice.drop(p)
 assert(peers.every(s=>s.readyState===3))
})
for(const [game,mode,id] of [['apex','stunt','rainway'],['apex','pursuit','touge'],['apex','royale','park'],['pulse','range','terminal'],['pulse','attack','manhattan'],['pulse','snipers','bridge'],['pulse','juggernaut','data'],['orbit','rescue','cloud'],['orbit','campaign','cloud']]){
 test('Nine-player round / '+mode,()=>{
  const m=createMatch(game,roster,id,mode),inputs=new Map()
  let done=false
  for(let j=0;j<16000&&!done;j++){
    done=step(m,inputs)
    m.events=[]
    if(j%60===0)for(const p of m.players)assert([p.x,p.y,p.z,p.score].every(Number.isFinite))
  }
  assert(done)
  assert.equal(standings(m).length,9)
 })
}
