// Deterministic rehearsal for checking hand contact, stance, optics and recoil.
import {createMatch} from '../server/match.mjs'
import {walk,empty} from '../shared/world.mjs'
import {trace} from '../shared/trace.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
mkdirSync('reports', { recursive: true })
const roster=['Alex','Mia','Kenji','Priya'].map((name,i)=>({name,id:'p'+i,avatar:[0,3,7,4][i]}))
const {players}=createMatch('pulse',roster,'gap')
const frames=[]
const smooth=(a,b,t)=>{const f=Math.max(0,Math.min(1,(t-a)/(b-a)));return f*f*(3-2*f)}
players.forEach((p,j)=>Object.assign(p,{x:[1,3,0,-2][j],z:[-35,-29.5,-28,-29][j],yaw:j?Math.PI:0,shield:0}))
for(let k=0;k<480;k++){
 const events=[]
 const t=k/60
 players.forEach((p,j)=>{
  const i=empty()
  if(!j){
   i.x=.42*Math.sin(t*2.2)*(1-smooth(2.1,3,t))
   i.z=.29*Math.sin(t*2.2)*(1-smooth(2.1,3,t))
   i.pitch=-.057+.01*Math.cos(3*t)+.132*smooth(4.15,5.1,t)-.094*smooth(6.2,7.2,t)
   i.yaw=.11*Math.sin(t*2.1)*(1-smooth(4,5,t))
   i.hook=k===318
  }else{
   i.yaw=Math.PI+.21*Math.cos(t+j)
   i.x=[0,.31,.62,.38][j]*Math.sin(3.5*t+j)+((t>4.2&&t<5.2)?(j==1?1:-1):0)
   i.jump=(j===1&&k===150)||(j===2&&k===42)
   i.z=.13*Math.sin(2.7*t+j)
  }
  walk(p,i)
  if([[48,115,212,284,366,439],[70,226],[248],[29,165,297]][j].includes(k)){
   p.cool=.57
   events.push({type:'ray',id:p.id,...trace(p,[])})
  }
 })
 frames.push(JSON.stringify({tick:k,players,events,aim:k>173&&k<244}))
}
writeFileSync('reports/demo.json','['+frames.join(',')+']')
