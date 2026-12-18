import {missions,missionTick,strike} from './sorties.mjs'
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)
const ring=(x,y,z,r)=>({x,y,z,r})
export function setupOps(m){
  const mode=m.mode
  if(mode==='wings')return
  const f=m.event={markers:[],label:'',points:[0,0]}
  if(mode==='bombing'){
    f.relays=[[-107,-97],[81,-116],[123,49],[-72,114],[0,0]].map(([x,z])=>ring(x,-39,z,17))
    f.stage=0
    f.payloads=[]
    f.capacity=f.remaining=2+Math.floor(m.players.length/2)
    f.vessels=[]
    m.air.rocks=m.air.rocks.filter(([x,,z,r])=>!f.relays.some(g=>Math.hypot(x-g.x,z-g.z)<r+g.r))
    patrol(f)
  }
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
  if(f.relays){
    const t=f.relays[f.stage]
    if(!t)return null
    return {...t,y:14+Number(p.plane||0)*4}
  }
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
  if(f.relays)return bombingRun(m,active)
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

function patrol(f){
  f.vessels=Array.from({length:2},()=>({...f.relays[f.stage],y:6,r:5,hp:5,side:1,kind:'drone'}))
}

// The launch envelope and hit confirmation both run on the host. Once released,
// a payload can finish its dive even if the pilot is hit or leaves the match.
export function release(m,p,i){
  const f=m.event,t=f.relays[f.stage]
  p.reload=Math.max(0,(p.reload||0)-1)
  p.inZone=!!t&&p.y>t.y+15&&Math.hypot(p.x-t.x,p.z-t.z)<=t.r
  if(!p.inZone||!i.use||p.reload||f.payloads.length>=f.remaining)return
  f.payloads.push({x:p.x,y:p.y,z:p.z,id:p.id,age:0})
  p.reload=p.bot?285:p.formation?126:180
  m.events.push({type:'pulse',x:p.x,y:p.y,z:p.z,id:p.id,power:2})
}
function bombingRun(m,active){
  const {event:f,tick}=m,t=f.relays[f.stage]
  if(!t)return true
  for(const [j,v] of f.vessels.entries()){
    if(!v.hp)continue
    const a=tick/93+j*Math.PI
    v.x=t.x+30*Math.cos(a);v.z=t.z+24*Math.sin(a);v.y=10+12*Math.sin(a*2)
    if((tick+j*71)%142)continue
    const q=active.filter(p=>!p.dead&&distance(v,p)<125).sort((a,b)=>distance(v,a)-distance(v,b))[0]
    if(!q)continue
    const d=distance(q,v)||1
    m.bolts.push({id:'sentinel',x:v.x,y:v.y,z:v.z,dx:(q.x-v.x)/d,dy:(q.y-v.y)/d,dz:(q.z-v.z)/d,life:2,power:1,speed:71,target:null})
  }
  f.payloads=f.payloads.filter(b=>{
    const frames=36-b.age++
    for(const k of ['x','y','z'])b[k]+=(t[k]-b[k])/frames
    if(frames>1)return true
    f.remaining--
    const pilot=active.find(p=>p.id===b.id)
    if(pilot)pilot.score+=5
    m.events.push({type:'shock',id:b.id,x:t.x,y:t.y,z:t.z})
    return false
  })
  if(!f.remaining&&++f.stage<f.relays.length){
    f.remaining=f.capacity
    patrol(f)
  }
  f.label='RELAY '+Math.min(f.stage+1,f.relays.length)+' / '+f.relays.length+'     '+f.remaining+' DROPS LEFT'
  if(f.stage===f.relays.length||tick>=m.end){
    m.winningSide=+(f.stage<f.relays.length)
    return true
  }
  return false
}
