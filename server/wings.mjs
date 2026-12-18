import { setupOps,airTarget,hitShip,airRules,release } from './air_ops.mjs'
import { dt, tau, clamp, empty } from '../shared/world.mjs'
import { deflect } from './flux.mjs'
import { sector3D } from '../shared/air.mjs'

const length = (v) => Math.hypot(v.x,v.y,v.z)
const delta = (p,q) => ({x:q.x-p.x,y:q.y-p.y,z:q.z-p.z})
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
const axes=['x','y','z']
const dist=(a,b)=>length(delta(a,b))
const forward=(p)=>({x:Math.sin(p.yaw)*Math.cos(p.pitch),y:Math.sin(p.pitch),z:Math.cos(p.yaw)*Math.cos(p.pitch)})
const unit=v=>{const d=Math.max(.001,length(v));return {x:v.x/d,y:v.y/d,z:v.z/d}}
function tunnel(field,p,radius) {
  for(const h of field.hangars||[]){
    const d=Math.hypot(p.y-h.y,p.z-h.z)
    if(Math.abs(p.x-h.x)<h.half+radius&&Math.abs(d-h.r)<1+radius)
      return [clamp(p.x,h.x-h.half,h.x+h.half),h.y+(p.y-h.y)*h.r/d,h.z+(p.z-h.z)*h.r/d,1]
  }
}
function obstacle(field,p,radius) {
  return field.hangars&&tunnel(field,p,radius)||field.rocks.find(([x,y,z,r])=>Math.hypot(p.x-x,p.y-y,p.z-z)<r+radius)
}

export function flightSpawn(m,p,index) {
  if(!['rings','wings','ravine','meteor'].includes(m.mode))p.faction??=['bombing','boss','survival','invasion','rescue','campaign'].includes(m.mode)?0:index%2
  if(m.air.service)Object.assign(p,{fault:'',service:0,formation:false})
  if(m.mode==='bombing')Object.assign(p,{reload:0,inZone:false,faction:0})
  p.gate??=0;p.flare=0;p.regen=0
  const angle=tau*(index*4%9)/9+p.deaths*1.7
  const x=145*Math.cos(angle), z=118*Math.sin(angle), y=22*Math.sin(3*angle)
  Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,yaw:Math.atan2(-x,-z),pitch:Math.atan2(-y,Math.hypot(x,z)),
    hp:5,dead:0,shield:1.5,cool:0,charge:0,lock:null,missile:0,guard:0,overdrive:0,dash:0,
    reflect:0,rearm:0,launch:0,bank:0,missileHeld:false,roll:0})
  if(p.plane===2)p.hp=6
  if(m.event?.deck){
   p.x=-132+(index%3-1)*6;p.z=21-7*Math.floor(index/3);p.y=-18;p.yaw=Math.PI;p.pitch=.21
   p.passenger=false
  }
}
export function prepareFlight(m) {
  m.air=sector3D(m.mapId)
  if(m.mapId==='cloud'&&!['rings','ravine','soccer','meteor','campaign','rescue'].includes(m.mode)){
    m.air.hangars=[-122,122].map(z=>({x:0,y:-28,z,r:15,half:19}))
  }
  m.end=60*240
  m.cores=[]
  setupOps(m)
  if(!['rings','ravine','meteor','soccer','rescue'].includes(m.mode)){
    m.air.service=m.event?.deck||{x:-132,y:-18,z:12,r:15}
    m.air.rocks=m.air.rocks.filter(([x,y,z,r])=>dist({x,y,z},m.air.service)>r+20)
  }
  m.players.forEach((p,n)=>flightSpawn(m,p,n))
}
function bot(m,p,n,active) {
  const skill=m.skill.get(p.id), t=m.tick*dt+n*2.3
  const q=active.filter(q=>q!==p && !q.dead && (p.faction==null||q.faction!==p.faction)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
  const objective=airTarget(m,p)
  const target=(objective&&(!q||['rings','ravine','soccer'].includes(m.mode)||n%2||dist(p,q)>60)?objective:q)||{x:50*Math.cos(t*.3),z:50*Math.sin(t*.3),y:0}
  const aim=delta(p,target), d=length(aim)
  const spread=.115-.075*skill
  const yaw=Math.atan2(aim.x,aim.z)+Math.sin(t*3.1)*spread
  const pitch=Math.atan2(aim.y,Math.hypot(aim.x,aim.z))+Math.cos(t*2.67)*spread
  const steer=clamp(Math.atan2(Math.sin(yaw-p.yaw),Math.cos(yaw-p.yaw)),-.041,.041)
  return {...empty(),yaw:p.yaw+steer,pitch:p.pitch+clamp(pitch-p.pitch,-.024,.024),
    use:m.mode==='bombing',x:objective===target?0:Math.sin(t*.82)*.68,z:objective===target&&(!m.event.vessels||m.mode==='bombing')?(d>6||m.mode==='soccer'?.8:0):d>42?.72:d<23?-.37:.24,
    fire:m.mode!=='bombing'&&!!(q||objective) && d<120 && Math.abs(steer)<.04 && Math.sin(t*1.3)>-.24,
    dash:d>145 && Math.cos(t)>.95, hook:skill>.45 && Math.sin(t*.63)>.984}
}
function systems(m,p,active){
  const d=m.air.service
  if(!d)return
  const full=p.plane===2?6:5
  const onDeck=Math.hypot(p.x-d.x,p.z-d.z)<d.r&&Math.abs(p.y-d.y)<6
  if(onDeck&&p.y<d.y){p.y=d.y;p.vy=0}
  p.service=onDeck&&p.hp<full&&Math.hypot(p.vx,p.vy,p.vz)<12?p.service+1:0
  if(p.service>=90){
    p.hp=full;p.service=0;p.dash=0;p.flare=0
    m.events.push({type:'pickup',id:p.id,kind:'repair'})
  }
  p.fault=p.hp<=2?'ENGINE':p.hp<=full-2?'WING':''
  p.formation=p.faction!=null&&active.some(q=>q!==p&&!q.dead&&q.faction===p.faction&&dist(p,q)<28&&
    dot(forward(p),forward(q))>.78&&Math.hypot(q.vx,q.vy,q.vz)>9&&Math.hypot(p.vx,p.vy,p.vz)>9)
  if(p.formation){
    p.dash=Math.max(0,p.dash-dt*.35)
    p.regen+=dt*.5
  }
}
function move(m,p,i) {
  for(const k of ['shield','dash','cool','missile','guard','overdrive','launch','roll']) p[k]=Math.max(0,p[k]-dt)
  const turn=Math.atan2(Math.sin(i.yaw-p.yaw),Math.cos(i.yaw-p.yaw))
  p.yaw=i.yaw
  p.pitch=clamp(i.pitch,-1.47,1.47)
  const f=forward(p), d=Math.max(1,Math.hypot(i.x,i.z))
  if (i.dash && !p.dash) {p.dash=[2.75,2.42,3.15][p.plane||0];p.launch=.64;p.roll=.55}
  const speed=(p.launch?78:p.overdrive?51:37)*[1,1.12,.9][p.plane||0]*(p.fault==='ENGINE'?.76:1)
  const thrust=p.launch?1:i.z/d, strafe=i.x/d*(p.fault? .71:1)
  const v={x:f.x*thrust-Math.cos(p.yaw)*strafe*.74,y:f.y*thrust,z:f.z*thrust+Math.sin(p.yaw)*strafe*.74}
  p.bank+=(clamp(turn*6-i.x*.58,-.88,.88)-p.bank)*.13
  for(const [n,k] of axes.entries()){
    const limit=m.air.bounds[n]
    p['v'+k]+=(v[k]*speed-p['v'+k])*[.092,.129,.068][p.plane||0]
    p[k]=clamp(p[k]+p['v'+k]*dt,-limit,limit)
    if(Math.abs(p[k])===limit)p['v'+k]=0
  }
  const rock=obstacle(m.air,p,2.2)
  if(rock){
    const outward=unit(delta({x:rock[0],y:rock[1],z:rock[2]},p))
    for(const [j,k] of axes.entries()){
      p[k]=rock[j]+outward[k]*(rock[3]+2.21)
      p['v'+k]=outward[k]*12
    }
    p.launch=0
  }
  for(const [j,item] of m.air.supplies.entries()){
    if(m.respawns[j]>m.tick || dist(p,item)>5) continue
    if(item.kind==='repair'){
      if(p.hp===(p.plane===2?6:5)) continue
      p.hp=p.plane===2?6:5
    }else p[item.kind]=item.kind==='guard'?4:8
    m.respawns[j]=m.tick+660
    m.events.push({...item,type:'pickup',id:p.id})
  }
  p.flare=Math.max(0,p.flare-dt)
  if(i.flare&&!p.flare){
    p.flare=7
    for(const b of m.bolts)if(b.target===p.id)b.target=null
    m.events.push({type:'parry',id:p.id})
  }
  p.regen+=dt
  if(p.regen>=10&&p.hp<(p.plane===2?6:5)){p.hp++;p.regen=0}
  if(m.mode==='bombing')release(m,p,i)
  else deflect(m,p,i)
}
function clearSight(field,p,q) {
  const d=delta(p,q)
  const len2=dot(d,d)||1
  if(field.hangars){
    const samples=Math.ceil(Math.sqrt(len2)/2)
    for(let n=1;n<samples;n++)if(tunnel(field,{x:p.x+d.x*n/samples,y:p.y+d.y*n/samples,z:p.z+d.z*n/samples},.17))return false
  }
  return !field.rocks.some(([x,y,z,r])=>{
    const t=clamp(dot(delta(p,{x,y,z}),d)/len2,0,1)
    return Math.hypot(x-p.x-d.x*t,y-p.y-d.y*t,z-p.z-d.z*t)<r+.17
  })
}
function weapons(m,p,i,active){
  const f=forward(p)
  let best=.964
  p.lock=null
  for (const q of active) {
    if(p===q||(p.faction!=null&&p.faction===q.faction)||q.dead||q.shield||dist(p,q)>165)continue
    const align=dot(f,unit(delta(p,q)))
    if(align>best && clearSight(m.air,p,q)){p.lock=q.id;best=align}
  }
  const missile=(i.hookTap || i.hook&&!p.missileHeld)&&!p.missile&&p.lock
  p.missileHeld=!!i.hook
  i.hookTap=false
  if(i.cancelCharge)p.charge=0
  if(!missile && i.charge && !i.cancelCharge) {
    p.charge=Math.min(72,p.charge+(p.overdrive?2:1))
    return
  }
  if(!missile && (p.cool || !(i.tap||i.fire||p.charge)))return
  const power=missile?3:p.charge>=72?5:p.charge>=36?2:1
  p.shots++
  p.shield=0
  p.charge=0
  if(missile)p.missile=6
  p.cool=p.bot?.71-.25*m.skill.get(p.id):power>1?.66:p.overdrive?.077:.15
  m.bolts.push({id:p.id,x:p.x,y:p.y,z:p.z,dx:f.x,dy:f.y,dz:f.z,life:missile?2.7:1.34,
    power,target:missile||null,speed:missile?88:181})
  if(power>1)m.events.push({type:'pulse',id:p.id,x:p.x,y:p.y,z:p.z,power})
}
function advance(m,b,active,damage){
  b.life-=dt
  const shooter=['sentinel','defender'].includes(b.id)?{id:b.id,faction:+(b.id==='sentinel'),score:0,streak:0,hits:0,top:0}:active.find(q=>q.id===b.id)
  if(!shooter||b.life<=0)return false
  const q=b.target && active.find(q=>q.id===b.target&&!q.dead)
  if(q){
    const dir=unit(delta(b,q))
    const next=unit({x:b.dx+dir.x*.072,y:b.dy+dir.y*.072,z:b.dz+dir.z*.072})
    b.dx=next.x;b.dy=next.y;b.dz=next.z
  }
  // Substeps keep a fast shot from crossing a wing or cover between ticks.
  for(let step=0;step<3;step++){
    for(const k of axes)b[k]+=b['d'+k]*b.speed*dt/3
    if(obstacle(m.air,b,.17))return false
    if(hitShip(m,shooter,b))return false
    const victim=active.find(u=>!u.dead&&u!==shooter&&(shooter.faction==null||u.faction!==shooter.faction)&&dist(u,b)<(b.power>1?3:2.44))
    if(!victim) continue
    if(victim.reflect){
      b.id=victim.id; b.target=null
      for(const k of axes)b['d'+k]*=-1
      b.life=1.4;victim.shots++
      m.events.push({type:'return',id:victim.id})
      return true
    }
    damage(m,shooter,victim,b.power)
    victim.regen=0
    if(victim.dead && m.mode==='squad')m.event.points[shooter.faction]++
    return false
  }
  return true
}
export function flyStep(m,inputs,damage) {
  const active=m.players.filter(p=>!p.left)
  const frames=[]
  for(const [n,p] of active.entries()){
    if(p.dead){
      p.dead=Math.max(0,p.dead-dt)
      if(!p.dead){
        flightSpawn(m,p,m.players.indexOf(p))
        m.events.push({type:'spawn',id:p.id,yaw:p.yaw,pitch:p.pitch})
      }
      continue
    }
    const i=p.bot?bot(m,p,n,active):inputs.get(p.id)||{...empty(),yaw:p.yaw,pitch:p.pitch,cancelCharge:true}
    systems(m,p,active)
    move(m,p,i)
    if(m.event?.deck&&dist(p,m.event.deck)<16&&p.y< -18){p.y=-18;p.vy=0}
    p.warning=m.bolts.some(b=>b.target===p.id)
    frames.push([p,i])
  }
  for(const [p,i] of frames){
    if(!['rings','ravine','soccer','meteor','rescue'].includes(m.mode))weapons(m,p,i,active)
    i.tap=false
  }
  m.bolts=m.bolts.filter(b=>advance(m,b,active,damage))
  return airRules(m,active)
}
