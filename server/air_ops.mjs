import {missions,missionTick,strike} from './sorties.mjs'
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const ring=(x,y,z,r)=>({x,y,z,r})
export function setupOps(m){
  const mode=m.mode
  if(mode==='wings')return
  const f=m.event={markers:[],label:'',points:[0,0]}
  if(mode==='rings'){
    f.markers=[ring(0,10,0,11),ring(-81,24,20,11),ring(-133,5,0,11),ring(-125,-25,-101,11),
      ring(15,-11,-125,11),ring(130,20,-100,11),ring(108,30,-9,11),ring(47,-12,14,11)]
    m.air.rocks=m.air.rocks.filter(([x,y,z,r])=>!f.markers.some(g=>distance({x,y,z},g)<g.r+r))
    delete f.points
  }
  if(mode==='control')f.markers=[ring(0,37,0,16)]
  if(mode==='cargo')f.vessels=[{...ring(-145,35,0,10),side:0,hp:75}]
  if(mode==='siege')f.vessels=[-1,1].map((s,side)=>({...ring(s*127,32,0,13),side,hp:100}))
  if(mode==='boss')f.vessels=[{...ring(0,38,0,14),side:1,hp:40+25*m.players.length}]
  m.end=mode==='cargo'?60*105:60*180
  missions(m)
}
export function airTarget(m,p){
  const f=m.event
  if(!f)return null
  if(f.deck&&!f.phase)return p.passenger?f.deck:f.markers.reduce((a,b)=>distance(p,a)<distance(p,b)?a:b)
  if(f.ball)return f.ball
  if(f.vessels)return f.vessels.filter(v=>v.side!==p.faction&&v.hp>0).sort((a,b)=>Number(b.kind==='node')-Number(a.kind==='node')||distance(p,a)-distance(p,b))[0]
  if(m.mode==='control')return f.markers[0]
  if(['rings','ravine'].includes(m.mode))return f.markers[p.gate%f.markers.length]
}
export function hitShip(m,p,b){
  for(const v of m.event?.vessels||[]){
    if(p.faction===v.side||distance(b,v)>v.r)continue
    if(v.hp<=0)continue
    return strike(m,v,p,b)
  }
  return false
}
export function airRules(m,active){
  const {mode,tick,event:f}=m
  if(!f)return tick>=m.end||active.some(p=>p.score>=30)
  const extra=missionTick(m,active)
  if(extra!=null)return extra
  if(mode==='rings'||mode==='ravine'){
    for(const p of active)if(!p.dead&&!p.raceTime&&distance(p,airTarget(m,p))<11){
      p.gate++;p.score+=3
      m.events.push({type:'lap',id:p.id})
      if(p.gate===2*f.markers.length){p.raceTime=tick/60;m.end=Math.min(m.end,tick+900)}
    }
    return active.every(p=>p.raceTime)||tick>=m.end
  }
  if(mode==='control'){
    const inside=active.filter(q=>!q.dead&&distance(q,f.markers[0])<=16)
    if(inside.length&&tick%60===0&&new Set(inside.map(q=>q.faction)).size===1){
      f.points[inside[0].faction]++
      inside.forEach(q=>q.score++)
    }
  }
  if(f.vessels){
    const v=f.vessels[0]
    if(mode==='cargo')v.x=-145+290*tick/m.end
    if(mode==='boss'){
      v.z=16*Math.sin(tick/125)
      const target=active[Math.floor(tick/90)%active.length]
      if(target&&!target.dead&&tick%36===0){
        const d=distance(target,v)||1
        m.bolts.push({id:'sentinel',x:v.x,y:v.y,z:v.z,dx:(target.x-v.x)/d,dy:(target.y-v.y)/d,dz:(target.z-v.z)/d,life:3,power:2,speed:80,target:null})
      }
    }
    f.label=(mode==='cargo'?'CARGO   ':mode==='boss'?'SENTINEL   ':'BASES   ')+f.vessels.map(q=>q.hp).join(' / ')+' HP'
    const dead=f.vessels.find(q=>q.hp<=0)
    if(dead||tick>=m.end){
      m.winningSide=dead?1-dead.side:mode==='boss'?1:mode==='cargo'?0:
        v.hp===f.vessels[1].hp?-1:v.hp>f.vessels[1].hp?0:1
      return true
    }
  }else {
    f.label=(mode==='control'?'CONTROL':'SQUADS')+'    '+f.points.join('  /  ')
    if(tick>=m.end||Math.max(...f.points)>=(mode==='control'?45:12)){
      m.winningSide=f.points[0]===f.points[1]?-1:+(f.points[1]>f.points[0])
      return true
    }
  }
  return false
}
