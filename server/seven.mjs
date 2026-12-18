import {walk,empty,direction,distance,clamp} from '../shared/world.mjs'
import {replayView} from '../shared/view.mjs'
import {trace} from '../shared/trace.mjs'
import {towerModes} from '../shared/seven.mjs'
const at=(x,z,r=3,y=0)=>({x,y,z,r})
const tile=j=>at((j%9-4)*8,(Math.floor(j/9)-4)*8,4)
const index=p=>Math.floor((p.x+36)/8)+9*Math.floor((p.z+36)/8)
const closest=(p,a)=>a.reduce((v,q)=>!v||distance(p,q)<distance(p,v)?q:v,null)
const cone=(c,p)=>distance(c,p)<19&&Math.cos(direction(c,p)-c.yaw)>.81
const halfCone=Math.acos(.81)
const cameraHeight=3.4
// The raycast helper starts 1.57 m above the supplied foot position.
const cameraView=(cam,mapId,yaw,pitch)=>({x:cam.x,y:cameraHeight-1.57,z:cam.z,mapId,yaw,pitch})
function sees(cam,p){
 if(!cone(cam,p))return false
 const view=cameraView(cam,p.mapId,direction(cam,p),Math.atan2(p.y+1.2-cameraHeight,distance(cam,p)))
 return trace(view,[p],false).hit===p.id
}
function sweep(cam,mapId){
 // Sample against the same server geometry used for spotting. Only send the
 // clipped lengths. The client draws the outline without doing more raycasts.
 const pitch=Math.atan2(1.2-cameraHeight,19)
 cam.ranges=Array.from({length:9},(_,i)=>{
  const view=cameraView(cam,mapId,cam.yaw+halfCone*(i-4)/4,pitch)
  const {to}=trace(view,[],false)
  return Math.min(19,Math.hypot(cam.x-to[0],cam.z-to[2]))
 })
}
const zone=(p,v)=>v&&distance(p,v)<v.r
const team=mode=>['vault','coffee'].includes(mode)
const marks=[at(-15,-15),at(15,0),at(-15,15),at(15,15),at(-15,0),at(15,-15)]
export function seat(m,p,n,old){
 if(team(m.mode))p.faction=old?.faction??n%2
 Object.assign(p,{progress:0,stun:0,task:0,immune:90,vent:0,jammer:0,carrying:false,emote:false})
 if(m.mode==='vault'){
  const attacker=p.faction===m.event.attack
  Object.assign(p,{x:n*3-12,y:0,z:attacker?-32:32,yaw:attacker?0:Math.PI,pitch:0,
   vx:0,vy:0,vz:0,dash:0,launch:0,cool:0,exposure:0,jumpHeld:false,airJump:true,
   wall:false,wallTime:0,wallRun:false,trick:'',trickTime:0,rollDir:0,shield:1.5})
 }
 if(old&&!old.left){
  for(const key of ['x','y','z','dead','out','carrying','progress','task','stun','jammer','vent','exposure'])if(old[key]!=null)p[key]=old[key]
  if(m.mode==='vault'){
   // A live substitution must not grant a fresh shield to a carrier.
   for(const key of ['immune','shield','cool','dash','vx','vy','vz','launch','airJump','wallTime','yaw','pitch'])p[key]=old[key]
  }
  if(m.event.holder===old.id)m.event.holder=p.id
 }else if(towerModes.includes(m.mode)&&m.tick>0){
  const spot=closest(p,m.event.tiles.flatMap((v,j)=>v?[]:[tile(j)]))
  if(spot)Object.assign(p,{x:spot.x,z:spot.z})
 }
}
export function setupSeven(m,game,mode){
 m.mode=mode;m.game=game;m.special=true
 m.end=60*(mode==='vault'?160:mode==='outage'?100:90)
 const f=m.event={label:'',markers:[],stage:0,points:[0,0],balls:[],cams:[]}
 if(towerModes.includes(mode)){
  f.tiles=Array(81).fill(0)
  m.order=Array.from({length:81},(_,i)=>i).sort((a,b)=>distance(tile(b),tile(40))-distance(tile(a),tile(40)))
  f.arm=0
 }
 if(mode==='vault'){
  f.markers=[at(-26,-5),at(0,30,5),at(0,-36,6)]
  f.vents=[at(-37,-26),at(37,28),at(37,-26),at(-37,28)]
  f.cams=[at(-13,-11),at(13,11),at(0,21)]
  Object.assign(f,{jam:0,alarm:0,attack:0,legStart:0,progress:[0,0],times:[0,0]})
 }
 if(mode==='slacker')f.cams=[at(0,0)]
 if(mode==='coffee')f.markers=[at(0,-32,5),at(0,32,5)]
 if(['outage','helpdesk'].includes(mode))f.markers=[marks[0]]
 m.players.forEach((p,n)=>seat(m,p,n))
 return m
}
function aim(m,p,alive){
 const f=m.event
 if(f.tiles){
  const best=f.tiles.flatMap((v,j)=>v?[]:[tile(j)]).sort((a,b)=>distance(a,tile(40))-distance(b,tile(40)))
  return best[p.avatar%Math.min(best.length,6)]||tile(40)
 }
 if(m.mode==='vault'){
  const carrier=alive.find(q=>q.carrying)
  return p.faction!==f.attack?(carrier||f.markers[1]):f.stage===2&&!p.carrying?carrier:f.markers[f.stage]
 }
 if(m.mode==='coffee')return f.markers[p.carrying?p.faction:1-p.faction]
 if(m.mode==='slacker')return at(36*Math.cos(m.tick*.011+p.avatar),36*Math.sin(m.tick*.011+p.avatar))
 return f.markers[0]||closest(p,alive.filter(q=>q!==p))
}
function robot(m,p,alive){
 const goal=aim(m,p,alive)||at(0,0)
 const rival=closest(p,alive.filter(q=>q!==p&&(!team(m.mode)||q.faction!==p.faction)))
 const target=rival&&distance(p,rival)<18&&['dodge','coffee','vault'].includes(m.mode)?rival:goal
 const skill=m.skill.get(p.id)??.45
 const angle=direction(p,target),d=direction(p,goal)-angle
 const go=distance(p,goal)>(m.mode==='dodge'?9:1.6)
 return {...empty(),yaw:angle+(.24-.19*skill)*Math.sin(m.tick*.021+p.avatar),pitch:Math.atan2(target.y-p.y-.42,distance(p,target)),
 x:go?-Math.sin(d)*.76:0,z:go?Math.cos(d)*.76:0,use:true,fire:!!rival&&target===rival&&m.tick>65&&(m.tick+p.avatar*27)%Math.round(154-70*skill)===0,
 jump:m.tick%96<2||!!m.event.tiles&&m.event.tiles[index(p)]>0,dash:go&&m.tick%237===0,flare:(m.tick-(m.event.legStart||0))%840===0}
}
function reward(m,p,n){
 p.score+=n
 m.events.push({type:'core',id:p.id,x:p.x,y:p.y,z:p.z})
}
function push(p,a,force){
 p.vx=Math.sin(a)*force;p.vz=Math.cos(a)*force;p.launch=.38;p.vy=7
}
function hit(m,p,q){
 if(!q||q.immune>0||q.out)return
 p.hits++;p.score+=2;q.deaths++;q.immune=100;q.stun=m.mode==='vault'?58:18
 m.events.push({type:'hit',id:p.id,target:q.id})
 push(q,direction(p,q),15)
 if(q.carrying){q.carrying=false;if(m.mode==='vault'){m.event.stage=1;m.event.holder=null}}
}
function shoot(m,p,i,alive){
 const f=m.event
 if(!(i.tap||i.fire)||p.cool)return
 p.cool=m.mode==='dodge'?.73:1.17;p.shots++
 const targets=alive.filter(q=>q!==p&&(!team(m.mode)||p.faction!==q.faction))
 const view=replayView(m,p,i.tap||i)
 const seen=view.targets.filter(v=>targets.some(q=>v.id===q.id&&q.deaths===v.deaths&&q.vent<=v.vent))
 const ray=trace(view.source,m.mode==='dodge'?[]:seen,false)
 if(m.mode==='dodge'){
  const dir=ray.to.map((v,n)=>v-ray.from[n]),length=Math.max(.01,Math.hypot(...dir))
  f.balls.push({x:p.x,y:p.y+1.45,z:p.z,v:dir.map(v=>v/length*.62),life:Math.min(length/.62,90),id:p.id})
 }else{
  m.events.push({type:'ray',id:p.id,from:ray.from,to:ray.to,gun:1})
  hit(m,p,targets.find(q=>q.id===ray.hit))
 }
}
function collapse(m,alive){
 const f=m.event
 f.arm=m.tick*(.009+m.tick*.000002)
 const interval=m.mode==='cart'?65:57
 const step=Math.floor((m.tick-180)/interval)
 if(step>=0&&step<80&&!f.tiles[m.order[step]])f.tiles[m.order[step]]=m.tick+120
 for(let j=0;j<81;j++)if(f.tiles[j]>0&&m.tick>=f.tiles[j])f.tiles[j]=-1
 for(const p of alive){
  const k=index(p)
  if(p.y<.09&&(Math.max(Math.abs(p.x),Math.abs(p.z))>=36||f.tiles[k]===-1)){
   p.out=true;p.dead=999;p.deaths++;p.eliminated=m.tick
   m.events.push({type:'fall',id:p.id,x:p.x,y:p.y,z:p.z})
   continue
  }
  if(m.mode==='collapse'&&m.tick>290&&p.y<.11&&!f.tiles[k]&&k!==40)f.tiles[k]=m.tick+135
  if(m.tick>200&&p.y<1.1&&Math.hypot(p.x,p.z)<31&&Math.abs(p.x*Math.cos(f.arm)-p.z*Math.sin(f.arm))<1.1&&!p.immune){
   push(p,f.arm+(p.x*Math.sin(f.arm)+p.z*Math.cos(f.arm)>0?1:-1)*Math.PI*.5,17);p.immune=52
  }
  if(m.tick%60===0)p.score++
  for(const q of alive)if(p!==q&&!q.immune&&distance(p,q)<2.3&&Math.hypot(p.vx,p.vz)>6){
   push(q,direction(p,q),p.dash>1.7?31:14);q.immune=31
  }
 }
 const left=alive.filter(p=>!p.out)
 f.label=left.length+' LEFT    /    '+f.tiles.filter(v=>v!==-1).length+' TILES'
 if(left.length<(m.players.filter(p=>!p.left).length>1?2:1)||m.tick>=m.end){m.survivors=true;return true}
 return false
}
function finishLeg(m,inputs){
 const f=m.event
 if(f.stage===3)f.times[f.attack]=m.tick-f.legStart
 if(f.attack===1){
  const margin=f.progress[0]-f.progress[1]||f.times[1]-f.times[0]
  m.winningSide=margin>0?0:margin<0?1:-1
  return true
 }
 // Preserve the original teams and their voice channels. Reset only the
 // objective, movement and ability state. Both crews receive the same time.
 Object.assign(f,{attack:1,legStart:m.tick,legEnd:m.tick+m.legDuration,stage:0,holder:null,jam:0,alarm:0,label:'SWAP SIDES'})
 m.end=f.legEnd
 m.history=[]
 m.players.forEach((p,n)=>{
  seat(m,p,n)
  if(p.left)return
  const input=inputs.get(p.id)
  if(input)Object.assign(input,empty(),{yaw:p.yaw,tap:false,hookTap:false,use:false,flare:false,emote:false})
  m.events.push({type:'spawn',id:p.id,yaw:p.yaw,pitch:0})
 })
 return false
}
export function sevenStep(m,inputs){
 const f=m.event,mode=m.mode,tick=m.tick
 const active=m.players.filter(p=>!p.left),alive=active.filter(p=>!p.out)
 if(mode==='vault'){
  // The Cup can shorten a match after setup. Split its final duration here.
  if(!m.legDuration)f.legEnd=m.legDuration=Math.floor(m.end/2)
  if(f.holder&&!alive.some(p=>p.id===f.holder)){
   // Leave the drive at the vault. A reconnect restores the old seat and
   // must not resurrect the item after a teammate has taken it.
   const lost=m.players.find(p=>p.id===f.holder)
   if(lost){lost.carrying=false;lost.progress=0}
   f.stage=1;f.holder=null
  }
 }
 for(const [j,c] of f.cams.entries()){
  if(mode==='slacker'){c.x=20*Math.sin(tick*.012);c.z=22*Math.cos(tick*.009)}
  c.yaw=(tick-(f.legStart||0))*.022+j*2.2
  if(mode==='vault'&&(!c.ranges||tick%2===0))sweep(c,m.mapId)
 }
 for(const p of alive){
  const i=p.bot?robot(m,p,alive):inputs.get(p.id)||empty()
  for(const k of ['immune','stun','vent','jammer'])p[k]=Math.max(0,p[k]-1)
  p.emote=i.emote
  p.shield=p.immune/60
  const frozen=p.stun>0
  const before=[p.vx,p.vz]
  walk(p,{...i,x:frozen?0:i.x,z:frozen?0:i.z,jump:!frozen&&mode!=='cart'&&i.jump,dash:!frozen&&i.dash,hook:false,hookTap:false,slide:false})
  if(mode==='cart'&&p.dash<1.7){p.vx=before[0]*.81+p.vx*.19;p.vz=before[1]*.81+p.vz*.19}
  if(!frozen&&['vault','coffee','dodge'].includes(mode))shoot(m,p,i,alive)
  i.tap=false
  if(frozen){p.progress=0;continue}
  if(mode==='vault'){
   const vent=f.vents.findIndex(q=>zone(p,q))
   if(i.use&&vent>=0&&!p.vent){
    const dst=f.vents[vent^1]
    p.x=dst.x;p.z=dst.z;p.vent=180;m.history=[]
   }
   if(p.faction===f.attack){
    if(i.flare&&!p.jammer){f.jam=tick+240;p.jammer=900}
    p.exposure=f.jam<=tick&&!p.immune&&f.cams.some(c=>sees(c,p))?p.exposure+1:0
    if(p.exposure>=12){
     p.stun=34;p.immune=150;p.progress=0;p.exposure=0;f.alarm=tick+72
     continue
    }
    const node=f.markers[f.stage]
    if(zone(p,node)&&i.use&&(f.stage!==2||p.carrying&&f.holder===p.id)){
     const required=f.stage===1?105:28
     p.progress++
     f.progress[f.attack]=Math.max(f.progress[f.attack],f.stage+p.progress/required)
     if(p.progress>=required){
      reward(m,p,5);p.progress=0;f.stage++
      if(f.stage===2){p.carrying=true;f.holder=p.id}
      if(f.stage===3)return finishLeg(m,inputs)
     }
    }else p.progress=0
   }
  }else if(mode==='coffee'){
   if(!p.carrying&&i.use&&zone(p,f.markers[1-p.faction]))p.carrying=true
   if(p.carrying&&zone(p,f.markers[p.faction])){p.carrying=false;reward(m,p,5);f.points[p.faction]++}
  }else if(mode==='slacker'){
   const c=f.cams[0]
   if(cone(c,p)&&!p.immune){
    const view={...c,y:0,mapId:p.mapId,yaw:direction(c,p),pitch:Math.atan2(p.y-.3,distance(c,p))}
    if(trace(view,[p],false).hit===p.id){p.stun=50;p.immune=100;p.deaths++;p.score=Math.max(0,p.score-5)}
   }
   if(tick%60===0&&!p.stun)p.score++
  }else if(mode==='helpdesk'||mode==='outage'){
   if(p.task!==f.stage){p.progress=0;p.task=f.stage}
   if(i.use&&zone(p,f.markers[0])){
    if(++p.progress>=60){
     reward(m,p,3);p.progress=0;f.stage++
     f.markers=[marks[f.stage%6]]
    }
   }else p.progress=0
  }
 }
 if(f.tiles)return collapse(m,alive)
 if(mode==='vault'||mode==='coffee'){
  m.history.push({tick,positions:alive.map(p=>({...p}))})
  if(m.history.length>18)m.history.shift()
 }
 f.balls=f.balls.filter(b=>{
  b.x+=b.v[0];b.y+=b.v[1];b.z+=b.v[2]
  const thrower=active.find(p=>p.id===b.id)
  const q=alive.find(p=>p.id!==b.id&&Math.hypot(p.x-b.x,p.z-b.z,p.y+1-b.y)<1.07)
  if(q&&thrower)hit(m,thrower,q)
  return !q&&--b.life>0
 })
 if(mode==='coffee'){
  f.label='COFFEE   '+f.points.join(' / ')
  if(Math.max(...f.points)>=5||tick>=m.end){m.winningSide=f.points[0]===f.points[1]?-1:+(f.points[1]>f.points[0]);return true}
 }else if(mode==='vault'){
  f.label=['KEYCARD','CRACK VAULT','EXTRACT'][f.stage]+(tick<f.alarm?'   /   ALARM':tick<f.jam?'   /   JAMMED':'')
  if(tick>=f.legEnd)return finishLeg(m,inputs)
 }else if(mode==='outage'){
  f.label='SWITCHES   '+f.stage+'/6'
  if(f.stage>=6||tick>=m.end){m.winners=f.stage>=6?active.map(p=>p.id):[];return true}
 }else f.label=mode==='slacker'?'EVADE THE BOSS':mode==='helpdesk'?'TICKET   '+(f.stage+1):'CLICK TO THROW'
 return tick>=m.end
}
