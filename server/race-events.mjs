import {distance, direction} from '../shared/world.mjs'

const pos=(a,n,side=0)=>{
 const [x,y,z,bank]=a[n%a.length],b=a[(n+1)%a.length]
 const yaw=Math.atan2(b[0]-x,b[2]-z)
 return {x:x+side*Math.cos(yaw),y:y+bank*side,z:z-side*Math.sin(yaw),yaw}
}
export function hazards(m){
 const f=m.event,a=m.track
 if(m.mode==='royale'){f.radius=72;f.markers=[]}
 if(!a)return
 if(m.mode==='stunt'){
  f.ramps=a.flatMap((_,j)=>j%9===4?[pos(a,j)]:[])
  f.markers=[]
 }
 if(m.mode==='pursuit'){
  f.patrols=[pos(a,4,-7),pos(a,3,7)]
  f.blocks=[14,35,61,82].filter(n=>n<a.length).map((n,j)=>pos(a,n,j%2?4:-4))
  m.end=60*115
 }
 if(m.mode==='stunt'||m.mode==='pursuit'||m.mode==='rally'){
  f.crossing=pos(a,27)
  f.gap=pos(a,47)
 }
}
function impact(m,p){
 if(p.guard||p.impact||p.height>1.7)return
 p.impact=.9;p.damage=Math.min(100,p.damage+12);p.bump=.5
 p.vx*=-.2;p.vz*=-.2
 m.events.push({type:'spin',id:p.id})
}
export function rivals(m,crew){
 const f=m.event
 if(m.mode==='royale'){
  f.radius=Math.max(9,75-m.tick/102)
  f.label='SAFE RADIUS    '+Math.ceil(f.radius)+' m'
  for(const p of crew)if(Math.hypot(p.x,p.z)>f.radius){
   p.hp=Math.max(0,p.hp-.18)
   if(!p.hp){p.out=true;p.dead=999;p.eliminated=m.tick}
  }
 }
 if(!m.track)return
 if(f.gap){
  f.open=m.tick%750>540
  f.train=(m.tick%630-315)*.41
  for(const p of crew){
   if(f.open&&distance(p,f.gap)<6&&p.height<1.6){
    const v=pos(m.track,45,7)
    Object.assign(p,v,{section:45,vx:0,vz:0,height:0,impact:.75,bump:.41})
    p.damage=Math.min(100,p.damage+10)
   }
   const cross=f.crossing
   const d=(p.x-cross.x)*Math.cos(cross.yaw)-(p.z-cross.z)*Math.sin(cross.yaw)
   if(Math.abs(f.train-d)<10&&distance(p,cross)<12&&Math.abs((p.x-cross.x)*Math.sin(cross.yaw)+(p.z-cross.z)*Math.cos(cross.yaw))<3)impact(m,p)
  }
  if(Math.abs(f.train)<31)f.label='TRAIN CROSSING'
  else f.label=f.open?'BRIDGE DOWN   /   KEEP TO THE SIDES':''
 }
 if(!f.patrols||!crew.length)return
 const leader=crew.reduce((a,b)=>a.rank>b.rank?a:b)
 f.chopper={x:leader.x+Math.sin(m.tick/71)*5,y:leader.y+11,z:leader.z+Math.cos(m.tick/71)*5,yaw:leader.yaw}
 for(const [j,car] of f.patrols.entries()){
  const target=crew[j%crew.length]
  const d=distance(car,target)
  if(d>40)Object.assign(car,pos(m.track,target.section+2,j?7:-7))
  const a=direction(car,target)
  car.yaw=a;car.x+=Math.sin(a)*.38;car.z+=Math.cos(a)*.38;car.y+=(target.roadY-car.y)*.14
  for(const p of crew)if(distance(p,car)<2.7)impact(m,p)
 }
 for(const p of crew){
  if(f.blocks.some(b=>distance(p,b)<4.1))impact(m,p)
  if(p.damage>=100){p.out=true;p.dead=999;p.eliminated=m.tick}
 }
}
