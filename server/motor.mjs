import {hazards,rivals} from './race-events.mjs'
import {nextTool,positionCar,setupTrack,driveTrack,pilotCar,deploy,gadgets} from './raceway.mjs'
import {dt,clamp,distance,direction,empty} from '../shared/world.mjs'
import {citySpawn} from './city.mjs'

const routes={
 neon:[[0,84],[84,84],[84,-84],[-84,-84],[-84,0],[0,0]],
 alpine:[[0,84],[84,84],[84,168],[168,168],[168,0],[-84,0],[-84,-84],[0,-84]],
 pacific:[[0,168],[-168,168],[-168,-168],[0,-168]],
 downtown:[[0,84],[-84,84],[-84,0],[84,0],[84,-168],[0,-168]],
 docks:[[0,168],[168,168],[168,84],[-84,84],[-84,-84],[0,-84]],
 park:[[0,84],[84,84],[84,-84],[0,-84]]
}
const gap=x=>Math.abs(x-Math.round(x/84)*84)
const racing=mode=>['sprint','rally','knockout','pursuit'].includes(mode)
export function driver(m,p,n,old){
  citySpawn(p,n)
  positionCar(m,p,n)
  Object.assign(p,{vx:0,vz:0,vy:0,hp:100,impact:0,lap:0,gate:0,skid:0,rank:0,device:'',cool:0,guard:0,damage:0})
  if(['derby','royale'].includes(m.mode)){
    const a=n*Math.PI*2/9
    Object.assign(p,{x:Math.sin(a)*57,z:Math.cos(a)*57,yaw:a+Math.PI})
  }
  if(m.mode==='chase')p.faction=old?.faction??+(n===m.players.length-1)
  if(m.tick>0&&['knockout','derby','royale'].includes(m.mode)&&(!old||old.left)){p.out=true;p.dead=999}
  if(m.tick>0&&old&&!old.left){
    for(const key of ['x','y','z','section','height','roadY','gate','yaw','out','hp','dead','rank','damage'])p[key]=old[key]??p[key]
  }
}
export function grid(m){
  const route=routes[m.mapId]||routes.neon
  m.event={markers:route.map(([x,z])=>({x,y:.1,z,r:12})),label:'',laps:2,
    ramps:[{x:0,z:36},{x:84,z:12},{x:-84,z:-42}],
    crates:m.mode==='rally'?route.map(([x,z],j)=>({x,z,ready:0,item:['Surge','Shield','Shock'][j%3]})):[]}
  if(['derby','royale'].includes(m.mode)){m.event.markers=[];m.event.ramps=[{x:0,z:0},{x:36,z:0},{x:-36,z:0}]}
  if(m.mode==='case')m.event.markers=[{x:0,z:45,y:1,r:5},{x:84,z:-84,y:1,r:8}]
  if(m.mode==='drift'||m.mode==='chase')m.event.markers=[]
  m.end=60*(racing(m.mode)?210:120)
  setupTrack(m)
  hazards(m)
  m.players.forEach((p,n)=>driver(m,p,n))
}
function auto(m,p,n,crew){
  const f=m.event
  if(m.track)return pilotCar(m,p)
  let target=f.markers[p.gate%f.markers.length]
  if(m.mode==='case')target=p.caseHeld?f.markers[1]:crew.find(q=>q.caseHeld)||f.markers[0]
  if(['derby','royale'].includes(m.mode)||m.mode==='chase'&&p.faction){
    target=crew.filter(q=>q!==p&&!q.out&&(!p.faction||!q.faction)).sort((a,b)=>distance(p,a)-distance(p,b))[0]
  }
  if(!target){
    const line=routes.park
    p.patrol??=0
    const [x,z]=line[p.patrol%line.length]
    target={x,z}
    if(distance(target,p)<13)p.patrol++
  }
  if(!racing(m.mode)&&m.mode!=='derby'){
    const cross=Math.round(p.x/84)*84,row=Math.round(p.z/84)*84
    if(gap(p.z)>7 && Math.abs(p.x-target.x)>13)target={x:cross,z:Math.round(target.z/84)*84}
    else if(gap(p.x)>7&&Math.abs(p.z-target.z)>13)target={x:Math.round(target.x/84)*84,z:row}
  }
  const angle=direction(p,target)-p.yaw
  const turn=Math.atan2(Math.sin(angle),Math.cos(angle))
  const pace=(14+16*m.skill.get(p.id))*Math.min(1,.48+distance(p,target)/59)
  const shoot=['derby','royale','rally'].includes(m.mode)&&Math.abs(turn)<.24&&distance(p,target)<46&&m.skill.get(p.id)>.25
  return {...empty(),x:clamp(-turn*2,-1,1),z:p.impact>.18&&p.speed<7?-1:p.speed>pace+.4?-.4:1,
    jump:Math.abs(turn)>.63,use:true,hook:shoot&&Math.sin(m.tick*.08+n)>.3}
}
function move(m,p,i,crew){
  const model=p.car||0
  const mass=[1,.91,1.16,1.25,1.3,.76,1.43][model]
  for(const k of ['guard','impact','cool','bump','boost','gunCool'])p[k]=Math.max(0,(p[k]||0)-dt)
  const f=m.event
  if(p.disabled)i={...i,z:0,dash:false}
  p.drift=!!i.jump&&p.speed>9
  p.brake=i.z<0
  p.turbo=+(i.dash&&p.fuel>.01&&i.z>0)
  p.fuel=clamp(p.fuel+dt*(p.turbo?-.32:p.drift?.25:.077),0,1)
  const prev=p.gear
  p.side+=(i.x*12-p.side)*.18
  p.yaw-=p.side/12*dt*(p.drift?2.4:1.71)*clamp(p.gear/5,-1,1)/Math.sqrt(mass)
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw)
  let v=p.vx*s+p.vz*c
  let slip=p.vx*c-p.vz*s
  const force=i.z*(i.z*v<0?42:21)/mass+(p.turbo?24:0)+(p.boost?34:0)
  v=clamp(v+(force-v*(i.z?.38:.85))*dt,-15,72)
  slip*=p.oil||p.height>0||(!m.track&&p.y>0)?.99:p.drift?.958:m.mapId==='alpine'?.91:.72
  p.vx=v*s+slip*c;p.vz=v*c-slip*s
  p.gear=v;p.speed=Math.hypot(v,slip)
  p.roll=clamp(slip*.011,-.16,.16)
  p.tilt=clamp((prev-v)*.045,-.1,.1)
  p.skid=p.drift&&Math.abs(slip)>2?p.skid+1:0
  if(m.mode==='drift')p.driftPoints=p.skid?Math.ceil(Math.abs(slip)*Math.min(4,1+p.skid/90)):0
  const flying=p.height>0
  if(m.track)driveTrack(m,p)
  else {
  const limit=['derby','royale'].includes(m.mode)?72:177
  for(const k of ['x','z']){
    const next=p[k]+p['v'+k]*dt
    if(Math.abs(next)>limit||m.mode!=='derby'&&Math.min(gap(next),gap(p[k==='x'?'z':'x']))>10.4){
      p['v'+k]*=-.32;p.impact=.56;p.bump=.48;p.skid=0
    }else p[k]=next
  }
  if(!p.y&&p.speed>15&&f.ramps.some(q=>distance(p,q)<3.4))p.vy=9
  p.vy-=dt*24;p.y=Math.max(0,p.y+p.vy*dt)
  if(!p.y)p.vy=0
  }
  if(m.mode==='stunt'){
    if(p.height>0){p.airtime=(p.airtime||0)+1;p.spin=(p.spin||0)+Math.abs(p.side)/12}
    if(flying&&!p.height){
      const award=Math.round(((p.airtime||0)+(p.spin||0))*Math.min(2,p.speed/22)*(p.drift?2:1))
      p.score+=award;p.airtime=0;p.spin=0
      m.events.push({type:'landing',id:p.id,value:award})
    }
  }
  p.s+=p.speed*dt
  for(const q of f.crates)if(q.ready<=m.tick&&distance(p,q)<(p.magnet?23:8)&&!p.device){p.device=q.item;q.ready=m.tick+360;if(m.track)q.item=nextTool(q.item)}
  if(!i.fire)p.usedItem=false
  if(p.device&&(i.use||i.useTap||i.fire)){
    if(i.fire&&!i.use)p.usedItem=true
    deploy(m,p,crew)
    if(p.device==='Surge')p.boost=1.3
    if(p.device==='Shield')p.guard=5
    if(p.device==='Shock')for(const q of crew)if(q!==p&&!q.guard&&distance(q,p)<35){q.vx*=-.27;q.vz*=-.27;q.bump=.5}
    m.events.push({type:'deploy',id:p.id,kind:p.device})
    p.device=''
  }else if(!p.gunCool&&(i.hook||(i.fire&&!p.device&&!p.usedItem))){
    p.gunCool=.25
    p.shots=(p.shots||0)+1
    m.event.objects.push({id:p.id,kind:'Bolt',x:p.x+Math.sin(p.yaw)*2.8,z:p.z+Math.cos(p.yaw)*2.8,y:p.y+.65,yaw:p.yaw,speed:112,life:1.15})
    m.events.push({type:'car_shot',id:p.id,x:p.x,y:p.y,z:p.z})
  }
  i.useTap=false
  if(racing(m.mode)){
    const gates=f.markers
    if(p.cut||distance(p,gates[p.gate%gates.length])<(m.track?15:12)){
      p.gate++
      m.events.push({type:'lap',id:p.id})
      if(p.gate>=(m.mode==='pursuit'?1:2)*gates.length&&m.mode!=='knockout'){
        p.finish=m.tick*dt
        m.end=Math.min(m.end,m.tick+60*20)
      }
    }
    p.rank=p.gate*600-distance(p,gates[p.gate%gates.length])
    p.score=p.gate
  }
}
function bump(m,p,q){
  const d=distance(p,q)
  if(d>=3.7||Math.abs(p.y-q.y)>1.5)return
  const x=d?(q.x-p.x)/d:1,z=d?(q.z-p.z)/d:0
  const rel=Math.max(0,(p.vx-q.vx)*x+(p.vz-q.vz)*z)
  const impulse=.67*rel+(3.7-d)*.7
  p.vx-=impulse*x;p.vz-=impulse*z;q.vx+=impulse*x;q.vz+=impulse*z
  if(m.mode==='chase'&&p.faction!==q.faction){
    const cop=p.faction?p:q
    cop.score+=8;if(!p.faction)p.converted=true
    if(!q.faction)q.converted=true
    p.faction=q.faction=1
  }
  if(p.impact||q.impact||rel<4)return
  m.events.push({type:'crash',id:p.id,target:q.id,x:(p.x+q.x)*.5,y:(p.y+q.y)*.5+.5,z:(p.z+q.z)*.5})
  for(const [a,b] of [[p,q],[q,p]]){
    a.impact=.55;a.bump=.4
    if(a.guard)continue
    if(a.caseHeld&&!a.cool){a.caseHeld=false;b.caseHeld=true;b.cool=2}
    const loss=Math.ceil(rel*(1.15-.56*Math.abs(Math.sin(a.yaw)*x+Math.cos(a.yaw)*z)))
    a.damage=Math.min(100,a.damage+loss)
    if(['derby','royale'].includes(m.mode)){
      a.hp=Math.max(0,a.hp-loss);b.score+=loss
      if(!a.hp){a.out=true;a.dead=999;a.deaths++}
    }
  }
}
export function motorStep(m,inputs){
  const f=m.event,active=m.players.filter(p=>!p.left)
  const crew=active.filter(p=>!p.out&&!p.finish)
  gadgets(m,crew)
  rivals(m,crew)
  for(const [j,p] of crew.entries())move(m,p,p.bot?auto(m,p,j,crew):inputs.get(p.id)||empty(),crew)
  if(m.mode==='drift')for(const p of crew){
    p.tandem=!!p.skid&&crew.some(q=>q!==p&&q.skid&&Math.cos(p.yaw-q.yaw)>.73&&Math.abs(q.y-p.y)<2&&distance(p,q)<13)
    if(m.tick%6===0)p.score+=p.driftPoints*(p.tandem?2:1)
  }
  for(let j=0;j<crew.length;j++)for(let k=j+1;k<crew.length;k++)bump(m,crew[j],crew[k])
  if(m.mode==='case'){
    let holder=crew.find(p=>p.caseHeld)
    if(!holder){
      holder=crew.find(p=>distance(p,f.markers[0])<5)
      if(holder){holder.caseHeld=true;holder.cool=2}
    }
    if(holder&&distance(holder,f.markers[1])<8){
      holder.score+=10;holder.caseHeld=false
      f.markers[1].x*=-1;f.markers[1].z*=-1
      holder=null
    }
    f.label=holder?'CARRIER   '+holder.name:'GET THE CASE'
    f.carrier=holder?.id||null
  }
  if(m.mode==='chase'){
    const free=crew.filter(q=>!q.faction)
    if(!crew.some(q=>q.faction)&&crew.length>1)crew[0].faction=1
    if(m.tick%60===0)for(const p of free)p.score++
    f.label=free.length+' CARS AT LARGE'
    if(!free.length||m.tick>=m.end){m.winningSide=free.length?0:1;return true}
  }
  if(m.mode==='knockout'){
    f.label='CUT IN   '+Math.ceil((1200-m.tick%1200)/60)+' s'
    if(m.tick%1200===0&&crew.length>1){
      const last=crew.sort((a,b)=>a.rank-b.rank)[0]
      last.out=true;last.dead=999;last.eliminated=m.tick
    }
  }
  if(['derby','royale'].includes(m.mode)||m.mode==='knockout'){
    const alive=crew.filter(p=>!p.out)
    if(alive.length<=1){m.survivors=true;return true}
  }
  return m.tick>=m.end||!crew.length
}
