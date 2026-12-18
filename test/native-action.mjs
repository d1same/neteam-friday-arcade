import { writeFileSync } from 'node:fs'
import { createMatch, step } from '../server/match.mjs'
import { empty } from '../shared/world.mjs'
// Reproducible core placement for comparing native captures.
let seed = 431
Math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
const scenes = []
for (const [game, mapId, mode] of [['apex','neon','clash'],['orbit','belt','flux']]) {
  const roster=['Sky','Juno','Rey','Rook','Kai','Ada','Ali','Lee','Kei'].map((name, avatar) =>
    ({ id: String(avatar), name, avatar, bot: true }))
  const m=createMatch(game,roster,mapId,mode)
  m.tick=0
  const frames=[]
  const info={type:'start',game,mapId,mode,seats:9,spectating:false,yaw:0}
  const p=m.players[0]
  if (game==='orbit') {
    m.tick=360
    p.bot=false
    Object.assign(p,m.route[0],{shield:0})
    for(const [i,q] of m.players.entries()) if(i>0) q.shield=0
    Object.assign(m.players[2],{x:p.x-12,z:p.z})
  }
  for(let n=0;n<540;n++) {
    const q=m.players.slice(1).filter(q=>!q.dead).sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z))[0]
    const aim=q ? Math.atan2(q.x-p.x,q.z-p.z) : p.yaw
    const i={...empty(),x:Math.sin(n/60)*0.53,z:Math.cos(n/60)*0.51,yaw:aim,charge:n%159<75,fire:true,use:n%316===110,dash:n===373}
    if (game === 'orbit') {
      i.x = Math.max(-1, Math.min(1,(m.flux.x - p.x) / 7)) + Math.sin(n/36)*.31
      i.z = Math.max(-1, Math.min(1,(m.flux.z - p.z) / 7)) + Math.cos(n/36)*.31
    }
    step(m,new Map([[p.id,i]]))
    const {tick,players,end,events,cores,bolts,flux,respawns}=m
    frames.push(JSON.stringify({type:'frame',tick,players,end,events,cores,bolts,flux,respawns}))
    m.events=[]
  }
  scenes.push({info,frames:frames.map(s=>JSON.parse(s))})
}
writeFileSync('reports/action.json',JSON.stringify(scenes))
