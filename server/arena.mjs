import {catalog} from '../shared/season.mjs'
import {distance,direction,empty} from '../shared/world.mjs'
import {trace} from '../shared/trace.mjs'
import {replayView} from '../shared/view.mjs'

export const departments=['Network','Support','Security']
const seek=mode=>mode==='hide'||mode==='props'
const zone=mode=>mode==='departments'||mode==='roof'
const opposing=(p,q)=>p.faction==null||q.faction!==p.faction
export function setRole(m,p,n,old) {
  p.weapon=m.mode==='roof'?5:0
  p.lunar=m.mode==='lunar'
  p.hp=3
  if(!m.event)return
  const mode=m.mode
  if(mode==='snipers')p.weapon=7
  if(mode==='attack')p.faction=old?.faction??n%2
  if(mode==='bounty'){
    p.vip=old?!!old.vip:n===m.hunter
    if(p.vip)m.event.markedAt=Math.max(m.tick,0)
  }
  if(mode==='juggernaut'&&(old?.vip||(!old&&n===m.hunter))){p.vip=true;p.hp=old?.hp??12}
  if(mode==='infected')p.converted=!!old?.converted
  if(mode==='departments')p.faction=old?.faction??n%3
  if(mode==='infected'||seek(mode))p.faction=old?.faction??(n===m.hunter?1:0)
  if(mode==='escort')p.faction=old?.faction??n%2
  if(mode==='props'&&!p.faction)p.prop=1+n%5
  if((mode==='last'||seek(mode))&&m.tick>0&&(!old||old.out)&&!p.faction)p.out=true
  if(mode==='escort'&&!n){p.vip=true;p.hp=old?.hp??5}
  if(old&&m.tick>0&&!old.left&&['last','escort','hide','props'].includes(mode)){
    for(const k of ['x','y','z','yaw','pitch','hp','dead','shield','out','prop'])p[k]=old[k]
  }
  if(p.out)p.dead=999
}
export function setupArena(m) {
  if(!Object.hasOwn(catalog.pulse,m.mode))return
  const mode=m.mode
  m.end=60*(seek(mode)?105:mode==='last'?90:120)
  m.event={label:'',markers:[]}
  m.hunter=mode==='infected'?m.players.length-1:Math.floor(Math.random()*m.players.length)
  if(seek(mode))m.event.hide=900
  if(mode==='range'){m.end=3600;m.event.plates=Array.from({length:5},(_,i)=>({x:0,y:2,z:-16+i*7,r:1.08,ready:0}))}
  if(mode==='attack'){m.event.stage=0;m.event.capture=0;m.event.markers=[{x:0,y:0,z:-8,r:6}]}
  if(mode==='departments'){
    m.event.points=[0,0,0]
    m.event.departments=departments
  }
  m.players.forEach((p,n)=>setRole(m,p,n))
}
export function arenaBot(m,p,i,k) {
  if(!m.event)return i
  if(seek(m.mode)&&p.faction&&m.tick>=900){
    const target=m.players.filter(q=>!q.faction&&!q.left&&!q.dead).sort((a,b)=>distance(p,a)-distance(p,b))[0]
    if(target&&(!target.prop||distance(target,p)<10)){
      const theta=direction(p,target)
      i.yaw=theta+.016*Math.sin(m.tick*.029)
      i.pitch=Math.atan2(target.y-p.y-(target.prop?1:.47),distance(p,target))
      i.fire=distance(target,p)<15&&Math.sin(m.tick*.024)>.3
      i.z=distance(target,p)>4?.74:0
      i.x=Math.sin(m.tick*.021)*.43
    }
  }
  if(m.mode==='arsenal')i.weapon=k%9
  const hide=seek(m.mode)
  if(hide&&!p.faction && m.tick>720 && !p.launch)return {...empty(),yaw:p.yaw}
  if(hide&&p.faction && m.tick<900)return empty()
  if(m.mode==='infected'&&!p.faction){i.z=-i.z;i.x=-i.x}
  const goal=m.event.markers[0]
  if(goal && (zone(m.mode)||m.mode==='attack'||m.mode==='last'||p.vip)){
    const a=direction(p,goal)-i.yaw
    i.z=Math.cos(a);i.x=-Math.sin(a)
    if(distance(p,goal)<2)i.x=i.z=0
    if(m.tick%100===0)i.jump=true
  }
  return i
}
export function arenaControl(m,p,i) {
  if(p.heat){
    p.heat=Math.max(0,p.heat-(p.vent?1/90:1/240))
    if(!p.heat)p.vent=false
  }
  p.emote=!!i.emote && !i.fire && !p.dead
  if(!m.event)return i
  if(seek(m.mode)){
    if(!p.faction){
      if(p.prop&&i.use&&!p.useHeld)p.prop=p.prop%5+1
      p.useHeld=i.use
      return {...i,fire:false,tap:false,hook:false,hookTap:false,slide:false}
    }
    if(m.tick<900)return {...empty(),yaw:p.yaw}
  }
  if(m.mode==='arsenal'||m.mode==='range')p.weapon=i.weapon||0
  if(m.mode==='ladder')p.weapon=Math.min(8,p.score)
  if(p.vent&&[1,8].includes(p.weapon))return {...i,tap:false,fire:false}
  if(p.weapon===3&&!p.bot){
    i.tap=false
    if(i.cancelCharge){p.energy=0;return {...i,fire:false}}
    if(i.fire){
      p.energy=Math.min(60,(p.energy||0)+1)
      return {...i,fire:false,tap:false}
    }
    if(p.energy)return {...i,fire:true}
  }else p.energy=0
  return i
}
function lenWithin(gun,a,b){return Math.hypot(...a.map((v,k)=>v-b[k]))<=([160,36,160,160,22,9,160,160,160][gun])}
function push(p,a,speed){
  p.vx+=Math.sin(a)*speed;p.vz+=Math.cos(a)*speed;p.vy=10;p.launch=.55
}
function hit(m,p,q,amount,damage,impact) {
  if(!q||q.dead||q.left||q.shield||q.guard||!opposing(p,q))return
  // Hit locations describe accepted projectile impacts. Blast damage, target
  // plates and disguised props have no body region. Trigger accuracy is
  // counted separately so pellets and multiple targets cannot exceed 100%.
  if(impact?.spot){
    const key=impact.spot==='head'?'heads':impact.spot
    p[key]=(p[key]||0)+1
    if(!impact.bounce)p.longest=Math.max(p.longest||0,impact.meters)
    if(key==='heads')m.events.push({type:'head',id:p.id,target:q.id})
  }
  if(m.mode==='arsenal'||(q.vip&&m.mode!=='bounty')){
    q.hp-=amount
    if(q.hp>0){p.hits++;m.events.push({type:'hit',id:p.id,target:q.id,...impact});return}
  }
  const payback=m.mode==='revenge'&&p.lastAttacker===q.id
  damage(m,p,q,1,true,impact)
  if(!q.dead)return
  if(payback)p.score+=2
  if(m.mode==='bounty'&&q.vip){
    q.vip=false;p.vip=true;p.score+=2;m.event.markedAt=m.tick
    m.events.push({type:'bounty',id:p.id,target:q.id})
    return
  }
  if(m.mode==='infected'&&p.faction){q.faction=1;q.dead=.85;q.converted=true}
  if(m.mode==='juggernaut'&&q.vip){q.vip=false;p.vip=true;p.hp=12;return}
  if(seek(m.mode)||m.mode==='last'||q.vip){q.out=true;q.dead=999}
}
export function fireArena(m,p,i,damage,shatter) {
  const gun=p.weapon||0
  if(!p.bot&&(gun===1||gun===8)){
    p.heat=Math.min(1,(p.heat||0)+(gun===1?.084:.132))
    if(p.heat>=1){p.vent=true;m.events.push({id:p.id,type:'vent'})}
  }
  p.cool=p.bot?1.78-.74*m.skill.get(p.id)+(m.skill.get(p.id)<.18?.35:0):[.57,.103,.76,.81,.86,.78,.98,1.12,.174][gun]
  const {source,targets,rewound}=replayView(m,p,i)
  if(m.mode==='range'){
    const {from,to}=trace(source,[],false,m.shattered)
    let len=Math.hypot(...from.map((u,j)=>to[j]-u))
    const dir=from.map((u,j)=>(to[j]-u)/(len||1))
    let plate
    for(const v of m.event.plates){
      if(v.ready>m.tick)continue
      const b=[v.x,v.y,v.z].map((u,j)=>u-from[j]),t=b.reduce((s,n,j)=>s+n*dir[j],0)
      if(t>0&&t<len&&Math.hypot(...b.map((u,j)=>u-dir[j]*t))<=v.r){plate=v;len=t}
    }
    if(plate){p.hits++;p.score++;plate.ready=m.tick+56;m.events.push({type:'hit',id:p.id})}
    m.events.push({type:'ray',id:p.id,from,to:from.map((v,j)=>v+dir[j]*len),gun})
    return
  }
  const opponents=targets.filter(q=>opposing(p,q)&&!q.out)
  const energy=p.energy||0
  p.energy=0
  const rays=gun===4?7:1
  const priorHits=p.hits
  for(let j=0;j<rays;j++){
    let aim={...source}
    if(j){aim.yaw+=.092*Math.cos(j*Math.PI/3);aim.pitch+=.092*Math.sin(j*Math.PI/3)}
    for(let bounce=0;bounce<=(gun===2?1:0);bounce++){
      const {hit:id,from,to,pane,spot}=trace(aim,opponents,false,m.shattered)
      if(pane!=null&&lenWithin(gun,from,to))shatter(m,p,pane,to)
      const len=Math.hypot(...from.map((v,k)=>v-to[k]))
      const victim=m.players.find(q=>q.id===id)
      const shield=!!victim&&(!!victim.shield||!!targets.find(q=>q.id===id)?.shield)
      const head=spot==='head'
      const reach=gun===4?22:gun===1?36:gun===5&&m.mode!=='roof'?9:160
      const end=len>reach?from.map((v,k)=>v+(to[k]-v)*reach/len):to
      if(gun===7&&id&&!shield){
        let remaining=opponents.filter(q=>q.id!==id)
        for(let n=0;n<3;n++){
          const next=trace(aim,remaining,false,m.shattered)
          m.events.push({type:'ray',from,to:next.to,id:p.id,gun,bounce:1})
          if(!next.hit)break
          if(remaining.find(q=>q.id===next.hit)?.shield)break
          hit(m,p,m.players.find(q=>q.id===next.hit),3,damage,{
            spot:next.spot,meters:Math.hypot(...from.map((v,k)=>v-next.to[k])),
          })
          remaining=remaining.filter(q=>q.id!==next.hit)
        }
      }
      if(gun===6){
        m.events.push({type:'shock',id:p.id,x:to[0],y:to[1],z:to[2]})
        for(const q of m.players){
          if(q===p||q===victim||q.left||q.dead||!opposing(p,q))continue
          const d=Math.hypot(q.x-to[0],q.y+1-to[1],q.z-to[2])
          if(d<6){
            const center={x:to[0],z:to[2]}
            push(q,direction(center,q),18);hit(m,p,q,d<3?3:1,damage)
          }
        }
      }
      m.events.push({type:'ray',from,to:end,id:p.id,shield,rewound,gun,bounce,pellet:j})
      if(gun===5){
        if(victim&&end===to&&!shield)push(victim,source.yaw,33)
        if(len<8 || source.pitch<-.6)push(p,source.yaw,-21)
      }
      if(gun===3&&energy>=30){
        for(const q of m.players){
          if(q===p||q===victim||q.left||q.dead||!opposing(p,q))continue
          const d=Math.hypot(q.x-to[0],q.y+1-to[1],q.z-to[2])
          if(d>energy*.14)continue
          const center={x:to[0],z:to[2]}
          push(q,direction(q,center),17)
          hit(m,p,q,energy===60?3:1,damage)
        }
      }
      // Gravity in King of the Roof displaces targets instead of tagging.
      if(victim&&!shield&&end===to&&m.mode!=='roof'){
        const amount=head?3:gun===1||gun===8||gun===4?1:gun===3&&energy<30?2:3
        hit(m,p,victim,amount,damage,{spot,meters:len,bounce})
      }
      if(gun!==2 || id || pane!=null || bounce || len>155)break
      // Probe the two tangents at the impact point to recover the face normal.
      const d=to.map((v,k)=>(v-from[k])/len)
      if(len<.02)break
      const u=[Math.cos(aim.yaw),0,-Math.sin(aim.yaw)]
      const v=[-d[1]*Math.sin(aim.yaw),Math.cos(aim.pitch),-d[1]*Math.cos(aim.yaw)]
      const offsets=[u,v].map(axis=>{
        const probe=trace({...aim,x:aim.x+axis[0]*.002,y:aim.y+axis[1]*.002,z:aim.z+axis[2]*.002},[],false,m.shattered)
        return (Math.hypot(...probe.to.map((x,k)=>x-probe.from[k]))-len)/.002
      })
      const normal=d.map((x,k)=>x-u[k]*offsets[0]-v[k]*offsets[1])
      const factor=2*normal.reduce((s,x,k)=>s+x*d[k],0)/normal.reduce((s,x)=>s+x*x,0)
      const r=d.map((x,k)=>x-factor*normal[k])
      aim={...aim,x:to[0]-d[0]*.01,y:to[1]-d[1]*.01-(aim.crouch?.96:1.57),z:to[2]-d[2]*.01,
        yaw:Math.atan2(r[0],r[2]),pitch:Math.atan2(r[1],Math.hypot(r[0],r[2]))}
    }
  }
  p.hits=Math.min(priorHits+1,p.hits)
}
export function arenaRules(m,active){
  const {mode,tick,event:f}=m
  const living=active.filter(p=>!p.out)
  if(mode==='bounty'){
    let target=living.find(q=>q.vip&&!q.dead)
    if(!target){
      for(const q of m.players)q.vip=false
      target=living.filter(q=>!q.dead).sort((a,b)=>b.score-a.score)[0]
      if(target){target.vip=true;f.markedAt=tick}
    }
    if(target){
      if(tick-f.markedAt>=480){
        target.score++;f.markedAt=tick
        m.events.push({type:'core',id:target.id,x:target.x,y:target.y,z:target.z})
      }
      f.label='BOUNTY   /   '+target.name+'   /   '+Math.ceil((480-tick+f.markedAt)/60)+' s'
    }else f.label='BOUNTY   /   REASSIGNING'
  }
  if(mode==='revenge')f.label='PAYBACK   +3    /    FIRST TO 20'
  if(mode==='range'){
    f.plates.forEach((v,n)=>{v.x=11*Math.sin(tick*.012+n*3);v.y=2.4+1.2*Math.cos(tick*.021+n)})
    f.label='MOVING TARGETS'
    return tick>=m.end
  }
  if(mode==='juggernaut'){
    let heavy=living.find(p=>p.vip)
    if(!heavy&&living.length){heavy=living[0];heavy.vip=true;heavy.hp=12}
    if(heavy&&tick%300===0)heavy.score++
    f.label='HEAVY    '+(heavy?.name||'')+'    /    '+(heavy?.hp||0)+' HP'
  }
  if(mode==='attack'){
    const inside=living.filter(p=>!p.dead&&distance(p,f.markers[0])<6)
    const advancing=inside.some(p=>!p.faction)&&inside.every(p=>!p.faction)
    f.capture=Math.max(0,f.capture+(advancing?1:-.25))
    if(f.capture>=180){
      for(const p of inside)p.score+=5
      f.stage++;f.capture=0;f.markers=[{x:0,y:0,z:27,r:6}]
    }
    f.label='UPLINK '+(f.stage+1)+'    /    '+Math.round(f.capture/1.8)+'%'
    if(f.stage===2||tick>=m.end){m.winningSide=+(f.stage<2);return true}
    return false
  }
  if(mode==='infected'||seek(mode)){
    const hunter=active.find(p=>p.faction)
    if(!hunter&&living.length>1){living[0].faction=1;living[0].prop=0}
    const count=living.filter(p=>!p.faction).length
    f.label=seek(mode)&&tick<900?'HIDE   '+Math.ceil((900-tick)/60):count+'   REMAINING'
    if(!count||tick>=m.end){
      m.winningSide=count?0:1
      return true
    }
  } else if(mode==='escort'){
    const vip=living.find(p=>p.vip)
    const goal={x:0,y:1,z:36,r:5}
    f.markers=[goal]
    f.label='CEO   '+(vip?.hp||0)+' HP    /    EXTRACT'
    if(!vip||distance(goal,vip)<=5||tick>=m.end){
      m.winningSide=vip&&distance(goal,vip)<=5?0:1;return true
    }
  } else if(zone(mode)){
    const n=mode==='roof'?0:Math.floor(tick/1200)%3
    const goal={x:[0,-25,25][n],z:m.mapId==='gap'?22:0,y:mode==='roof'?6:0,r:7}
    f.markers=[goal]
    const inside=active.filter(p=>!p.dead&&distance(p,goal)<7&&(mode!=='roof'||p.y>=5.8))
    if(tick%60===0&&inside.length&&new Set(inside.map(p=>p.faction??p.id)).size===1){
      if(f.points)f.points[inside[0].faction]++
      for(const p of inside)p.score+=3
    }
    if(f.points){
      const crews=new Set(inside.map(p=>p.faction))
      f.owner=crews.size===1?inside[0].faction:-1
      const status=crews.size>1?'CONTESTED':f.owner===-1?'OPEN':departments[f.owner].toUpperCase()
      f.label=status+'   '+f.points.join(' / ')+'   '+Math.ceil((1200-tick%1200)/60)+'s'
    }else f.label='HOLD THE ROOF'
    if(f.points&&(tick>=m.end||Math.max(...f.points)>=45)){
      const max=Math.max(...f.points)
      m.winningSide=f.points.filter(v=>v===max).length===1?f.points.indexOf(max):-1
      return true
    }
  }else if(mode==='last'){
    const r=Math.max(2,62*(1-tick/m.end))
    f.markers=[{x:0,y:.18,z:0,r}]
    f.label='SAFE RADIUS   '+Math.ceil(r)+' m'
    for(const p of living)if(Math.hypot(p.x,p.z)>r){
      p.out=true;p.dead=999;p.deaths++
    }
    const remaining=active.filter(p=>!p.out)
    if(remaining.length<2||tick>=m.end){
      for(const p of remaining)p.score+=20
      m.survivors=true;return true
    }
  }else if(active.some(p=>p.score>=(mode==='ladder'?9:20)))return true
  return tick>=m.end
}
