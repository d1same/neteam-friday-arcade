import {firearms} from '../shared/breach.mjs'
import {replayView} from '../shared/view.mjs'
import {trace} from '../shared/trace.mjs'

// Replacing a living bot must not refill its health or magazines.
export function equip(p,seat,old){
  p.tactical=true
  p.hp=old?.hp??100
  p.weapon=old?.weapon??(p.bot?seat%4:0)
  p.mags=old?.mags?.slice()??firearms.map(g=>g.mag)
  p.reload=old?.reload??0
  p.recovery=old?.recovery?.slice()??firearms.map(()=>0)
  p.nextShot=old?.nextShot??0
  p.airJump=false
}

export function controlBreach(m,p,input){
  const i={...input,dash:false,hook:false,hookTap:false}
  const choice=i.weapon
  if(!p.bot && Number.isInteger(choice) && firearms[choice] && choice!==p.weapon){
    p.weapon=choice
    p.reload=0
    // A slow bolt or pump stays with its own gun, even across a quick swap.
    p.nextShot=Math.max(p.recovery[choice],m.tick+14)
  }
  const gun=firearms[p.weapon]
  if(p.reload){
    if(--p.reload===0)p.mags[p.weapon]=gun.mag
  }else if(!p.mags[p.weapon] || (i.reload && p.mags[p.weapon]<gun.mag)){
    p.reload=gun.reload
  }
  if(p.reload || !p.mags[p.weapon] || m.tick<p.nextShot)i.tap=i.fire=false
  return i
}

export function fireBreach(m,p,input,damage,shatter){
  const gun=firearms[p.weapon]
  p.mags[p.weapon]--
  p.nextShot=m.tick+gun.cycle+(p.bot?Math.round(28-18*m.skill.get(p.id)):0)
  p.recovery[p.weapon]=p.nextShot
  const {source,targets,rewound}=replayView(m,p,input)
  const enemies=targets.filter(q=>q.team!==p.team)
  const hits=p.hits
  // One central pellet plus a fixed ring. Single-projectile weapons always
  // follow the crosshair, including on a rewound frame.
  const pellets=p.weapon===2?8:1
  for(let j=0;j<pellets;j++){
    const a=j*Math.PI*2/7
    const aim=j?{...source,yaw:source.yaw+.046*Math.cos(a),pitch:source.pitch+.046*Math.sin(a)}:source
    const {hit,from,to,pane,spot}=trace(aim,enemies,false,m.shattered)
    if(pane!=null)shatter(m,p,pane,to)
    const q=m.players.find(v=>v.id===hit)
    const shield=q && (q.shield>0 || enemies.find(v=>v.id===hit)?.shield>0)
    m.events.push({type:'ray',id:p.id,gun:p.weapon,tactical:true,from,to,pellet:j,rewound,shield:!!shield,target:hit})
    if(!q||q.left||q.dead||shield||q.team===p.team)continue
    const meters=Math.hypot(...from.map((v,n)=>v-to[n]))
    const scale=spot==='head'?2:spot==='legs'?.75:1
    const falloff=Math.max(.26,Math.min(1,gun.range/Math.max(.1,meters)))
    q.hp=Math.max(0,q.hp-Math.round(gun.damage*scale*falloff))
    if(spot==='head'){
      p.heads=(p.heads||0)+1
      m.events.push({type:'head',id:p.id,target:q.id})
    }
    if(!q.hp){
      damage(m,p,q,1,false,{spot,meters})
      p.elims=(p.elims||0)+1
    }
    else m.events.push({type:'hit',id:p.id,target:q.id,spot,meters})
    p.hits=hits+1
  }
}
