import {toursById} from '../shared/expansion.mjs'
import {clamp,dt,distance,direction,empty} from '../shared/world.mjs'
const tools=['EMP','Rocket','Oil','Magnet','Cloak','Jump','Cable','Swap','Barrier','Tire']
export const nextTool=k=>tools[(tools.indexOf(k)+1)%tools.length]
const wrap=(x,n)=>(x%n+n)%n
const point=(a,i)=>{const [x,y,z]=a[wrap(i,a.length)];return {x,y,z}}
export function setupTrack(m){
 const f=m.event
 f.objects=[]
 if(!Object.hasOwn(toursById,m.mapId))return
 const path=m.track=toursById[m.mapId].path
 f.markers=path.flatMap((q,i)=>i%6?[]:[{...point(path,i+6),r:12}])
 f.ramps=[19,65].map(j=>({...point(path,j),yaw:direction(point(path,j-1),point(path,j+1))}))
 m.cut=toursById[m.mapId].cut.corner
 // Soft bollards at the road edge. Only broken indices and reset ticks go on the wire.
 f.broken={}
 m.bollards=[]
 for(let i=4;i<path.length;i+=8){
  if(Math.abs(i-m.cut)<7)continue
  const yaw=direction(point(path,i-1),point(path,i+1)),s=i%16===4?9:-9
  const [x,y,z,bank]=path[i]
  m.bollards.push({x:x+s*Math.cos(yaw),y:y+s*bank,z:z-s*Math.sin(yaw)})
 }
 if(m.mode==='rally')f.traffic=Array.from({length:4},(_,i)=>({lane:i%2?6:-6,at:(i+.5)*path.length/4}))
 if(m.mode==='rally')f.crates=f.markers.filter((g,j)=>j%2===0).map((g,i)=>({...g,item:tools[(i+path.length)%tools.length],ready:0}))
}
export function positionCar(m,p,n){
 const a=m.track
 if(!a)return
 const k=-Math.floor(n/3)*2
 const start=point(a,k),yaw=direction(start,point(a,k+2))
 const lane=(n%3-1)*4
 Object.assign(p,{x:start.x+lane*Math.cos(yaw),z:start.z-lane*Math.sin(yaw),y:start.y,yaw,roadY:start.y,section:wrap(k,a.length),height:0})
}
export function driveTrack(m,p){
 const a=m.track
 let best=Infinity,closest,spot
 p.x+=p.vx*dt;p.z+=p.vz*dt
 for(let n=-7;n<=7;n++){
  const i=wrap(p.section+n,a.length),q=a[i],d=a[(i+1)%a.length]
  const x=d[0]-q[0],z=d[2]-q[2]
  const t=clamp(((p.x-q[0])*x+(p.z-q[2])*z)/(x*x+z*z||1),0,1)
  const dx=p.x-q[0]-x*t,dz=p.z-q[2]-z*t
  const delta=Math.hypot(dx,dz)
  if(delta<best){
   closest=i;best=delta;spot={dx,dz,x,z,y:q[1]+(d[1]-q[1])*t,slope:(d[1]-q[1])/Math.hypot(x,z),bank:q[3]+(d[3]-q[3])*t}
  }
 }
 // A narrow bridge links both sides of one hairpin. Its midpoint is an
 // alternate gate, valid only when the preceding gate has been cleared.
 const k=m.cut
 p.cut=false
 const alternate=['sprint','rally'].includes(m.mode)&&p.gate>=m.event.markers.length
 if(!alternate&&Math.abs(closest-k)<=6){
  const l=a[k-5],r=a[k+5],x=r[0]-l[0],z=r[2]-l[2],length=Math.hypot(x,z)
  const t=((p.x-l[0])*x+(p.z-l[2])*z)/(length*length)
  const dx=p.x-l[0]-t*x,dz=p.z-l[2]-t*z
  if(t>0&&t<1&&Math.hypot(dx,dz)<Math.min(7.2,best)){
   spot={dx,dz,x,z,y:l[1]+(r[1]-l[1])*t,slope:(r[1]-l[1])/length,bank:0}
   closest=k-5+Math.round(t*10)
   best=Math.hypot(dx,dz)
   p.cut=t>.46&&t<.86&&p.gate%m.event.markers.length===k/6-1
  }
 }
 p.section=closest
 const {dx,dz,x,z,y,slope,bank}=spot
 const dir=Math.atan2(x,z),side=dx*Math.cos(dir)-dz*Math.sin(dir)
 if(best>10.6){
  const normal=(p.vx*dx+p.vz*dz)/best
  p.x-=dx*(best-10.6)/best;p.z-=dz*(best-10.6)/best
  if(normal>0){
   p.vx-=dx*normal*1.18/best;p.vz-=dz*normal*1.18/best
   if(normal>5){p.bump=.4;p.damage=Math.min(100,p.damage+Math.ceil(normal*.31));p.skid=0}
  }
 }
 p.roll+=Math.atan(bank)*Math.cos(dir-p.yaw)
 p.tilt-=Math.atan(slope)*Math.cos(dir-p.yaw)
 p.roadY=y+side*bank
 if(!p.height&&p.speed>16&&m.event.ramps.some(q=>distance(p,q)<3.8))p.vy=11
 p.vy-=dt*22;p.height=Math.max(0,p.height+p.vy*dt)
 if(!p.height)p.vy=0
 p.y=p.roadY+p.height
 // The bridge shuts on lap two. Reward a clean outside line instead.
 if(alternate&&Math.abs(closest-k)<=2&&side*toursById[m.mapId].cut.side < -3&&p.speed>12&&!p.outer){
  p.outer=true;p.boost=1.45
  m.events.push({type:'draft',id:p.id})
 }
 if(p.height<1&&p.speed>6)for(const [j,q] of m.bollards.entries()){
  if(m.event.broken[j]>m.tick||distance(p,q)>1.45||Math.abs(p.y-q.y)>1.5)continue
  m.event.broken[j]=m.tick+600
  if(!p.guard){p.vx*=.89;p.vz*=.89;p.damage=Math.min(100,p.damage+3);p.bump=.22}
  m.events.push({type:'spin',id:p.id})
 }
}
export function pilotCar(m,p){
 const a=m.track,k=p.section
 const q=point(a,k+3)
 const turn=direction(p,q)-p.yaw
 const angle=Math.atan2(Math.sin(turn),Math.cos(turn))
 const pace=clamp(26+15*m.skill.get(p.id)-Math.abs(angle)*21,9,39)
 return {...empty(),x:clamp(-angle*2.2,-1,1),z:p.speed>pace?-.56:1,jump:Math.abs(angle)>.51,use:true}
}
export function deploy(m,p,crew){
 const k=p.device
 const targets=crew.filter(q=>q!==p&&!q.guard&&!q.cloak).sort((a,b)=>distance(p,a)-distance(p,b))
 const q=targets[0]
 if(k==='EMP')for(const v of targets)if(distance(p,v)<42)v.disabled=1.45
 if(k==='Jump')p.vy=16
 if(k==='Cloak')p.cloak=5
 if(k==='Magnet')p.magnet=6
 if(k==='Cable'&&q){p.pull=q.id;p.tether=1.1}
 if(k==='Swap'&&q)for(const field of ['x','y','z','yaw','vx','vz','section','height','roadY']){
  const temp=p[field];p[field]=q[field];q[field]=temp
 }
 if(['Oil','Tire','Barrier','Rocket'].includes(k)){
  const speed=k==='Rocket'?63:k==='Tire'?51:0
  m.event.objects.push({id:p.id,kind:k,target:k==='Rocket'?q?.id:null,x:p.x,z:p.z,y:p.y+.6,yaw:p.yaw,speed,life:speed?3:9})
 }
}
export function gadgets(m,crew){
 for(const car of m.event.traffic||[]){
  const a=m.track,n=Math.floor(car.at)
  const l=point(a,n),r=point(a,n+1)
  const t=car.at-n,yaw=direction(l,r)
  car.x=l.x+(r.x-l.x)*t+Math.cos(yaw)*car.lane
  car.z=l.z+(r.z-l.z)*t-Math.sin(yaw)*car.lane
  car.y=l.y+(r.y-l.y)*t+car.lane*a[n][3]
  car.yaw=yaw
  car.at=(car.at+dt*13/Math.max(1,distance(l,r)))%a.length
  for(const p of crew)if(!p.impact&&!p.guard&&Math.abs(p.y-car.y)<1.5&&distance(p,car)<3.5){
   p.impact=.62;p.bump=.32;p.damage=Math.min(100,p.damage+6)
   p.vx*=.65;p.vz*=.65
  }
 }
 for(const p of crew){
  for(const key of ['cloak','tether','magnet','disabled','oil'])p[key]=Math.max(0,(p[key]||0)-dt)
  const q=crew.find(u=>u.id===p.pull)
  if(q&&p.tether){
   const a=direction(p,q)
   p.vx+=Math.sin(a)*.55;p.vz+=Math.cos(a)*.55
  }
 }
 m.event.objects=m.event.objects.filter(b=>{
  b.life-=dt
  const aim=crew.find(q=>q.id===b.target&&!q.cloak)
  if(aim){
   const a=direction(b,aim)-b.yaw
   b.yaw+=clamp(Math.atan2(Math.sin(a),Math.cos(a)),-.091,.091)
   b.y+=(aim.y+.6-b.y)*.13
  }
  b.x+=Math.sin(b.yaw)*dt*b.speed;b.z+=Math.cos(b.yaw)*dt*b.speed
  const victim=crew.find(q=>q.id!==b.id&&Math.abs(q.y-b.y)<2&&distance(q,b)<(b.kind==='Barrier'?4:b.kind==='Bolt'?2.6:2.8))
  if(victim&&!victim.guard){
   if(b.kind==='Bolt'){
    const shooter=crew.find(u=>u.id===b.id)
    if(shooter)shooter.hits=(shooter.hits||0)+1
    victim.bump=.32
    victim.damage=Math.min(100,(victim.damage||0)+16)
    victim.vx=victim.vx*.88+Math.sin(b.yaw)*6;victim.vz=victim.vz*.88+Math.cos(b.yaw)*6
    if(['derby','royale'].includes(m.mode)){
     victim.hp=Math.max(0,victim.hp-16);if(shooter)shooter.score+=16
     if(!victim.hp){
      victim.out=true;victim.dead=999;victim.deaths++
      m.events.push({type:'wreck',id:shooter?.id||victim.id,target:victim.id,x:victim.x,y:victim.y,z:victim.z})
      return false
     }
    }else if(victim.damage>=100){
     victim.damage=0;victim.vx*=.3;victim.vz*=.3;victim.disabled=.85
     if(shooter){shooter.fuel=Math.min(1,(shooter.fuel||0)+.35);shooter.boost=Math.max(shooter.boost||0,.8)}
     m.events.push({type:'wreck',id:shooter?.id||victim.id,target:victim.id,x:victim.x,y:victim.y,z:victim.z})
     return false
    }
    m.events.push({type:'car_hit',id:shooter?.id||victim.id,target:victim.id,x:victim.x,y:victim.y,z:victim.z})
    return false
   }
   victim.bump=.58
   if(b.kind==='Oil')victim.oil=1.68
   else{victim.vx*=.29;victim.vz*=.29;victim.disabled=.62;victim.damage=Math.min(100,(victim.damage||0)+24)}
   m.events.push({type:'spin',id:victim.id})
  }
  return !victim&&b.life>0
 })
}
