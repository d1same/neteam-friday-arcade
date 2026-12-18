import {walk,direction,distance,empty} from '../shared/world.mjs'
const node=(x,z,r=3)=>({x,y:.35,z,r})
const desks=[node(-15,-15),node(-15,15),node(15,15),node(15,-15),node(-15,0),node(15,0)]
const route=[node(-32,-28,6),node(-32,0,6),node(-32,25,6),node(-8,35,6),node(18,35,6),node(34,24,6),node(34,0,6),node(34,-26,6),node(14,-35,6),node(0,-35,6)]
const nearest=(p,list)=>list.slice().sort((a,b)=>distance(p,a)-distance(p,b))[0]
export function joinOffice(m,p,n,old){
 Object.assign(p,{weapon:0,task:0,gate:0,progress:0,cool:0,coffee:0,burn:0,carrying:false})
 if(old){
  if(m.secret===old.id)m.secret=p.id
  if(m.event.owner===old.id)m.event.owner=p.id
  for(const k of ['x','y','z','task','gate','coffee','carrying','out','dead'])p[k]=old[k]
 }
 if(m.mode==='potato'&&m.tick>0&&(!old||old.out)){p.dead=999;p.out=true}
}
export function officeMatch(m,mode){
 m.mode=mode;m.game='office';m.end=7200
 const f=m.event={label:'',markers:desks.map(g=>({...g,heat:35,owner:null})),deadline:780}
 if(mode==='chairs')f.markers=route.map(g=>({...g}))
 if(mode==='potato'){
  f.markers=[]
  f.owner=m.players[Math.floor(Math.random()*m.players.length)].id
 }
 if(mode==='impostor')m.secret=m.players[Math.floor(Math.random()*m.players.length)].id
 if(mode==='monday')f.markers.push(node(0,32,4))
 if(mode==='lava')f.markers=desks.map(g=>({...g,y:1.15}))
 m.ballots=new Map()
 m.players.forEach((p,n)=>joinOffice(m,p,n))
 return m
}
function objective(m,p,alive){
 const f=m.event,list=f.markers
 switch(m.mode){
  case 'lava':return list[f.safe]
  case 'potato':return f.owner===p.id?nearest(p,alive.filter(q=>p!==q)):alive.find(q=>f.owner===q.id)
  case 'chairs':return list[p.gate%list.length]
  case 'printer':return nearest(p,list.filter(g=>g.owner!==p.id))
  case 'cable':return list[p.task]
  case 'monday':return p.coffee===3?list[6]:nearest(p,list.slice(0,6).filter((g,j)=>!(p.collected&(1<<j))))
  default:return list.slice().sort((a,b)=>b.heat-a.heat)[0]
 }
}
function ai(m,p,target){
 if(!target)return empty()
 const flee=m.mode==='potato'&&m.event.owner!==p.id
 const d=distance(p,target)
 const yaw=direction(p,target)+(flee?Math.PI:0)
 return {...empty(),yaw,z:d>1.8||flee?.73:0,jump:d>2||p.y<.1&&m.mode==='lava',use:d<3.3,
  x:d>5?.24*Math.sin(m.tick*.022+p.avatar):0,dash:d>15&&m.tick%210===0}
}
export function officeStep(m,inputs){
 const {mode,tick,event:f}=m
 const active=m.players.filter(p=>!p.left),alive=active.filter(p=>!p.out)
 const racks=mode==='meltdown'||mode==='impostor'
 f.safe=Math.floor(tick/600)%6
 if(mode==='impostor'&&!alive.some(p=>p.id===m.secret)){m.winners=alive.map(p=>p.id);return true}
 if(racks)for(const g of f.markers)g.heat=Math.min(100,g.heat+.018+.006*alive.length)
 if(mode==='potato'&&!alive.some(q=>q.id===f.owner)&&alive.length)f.owner=alive[0].id
 for(const p of alive){
  const g=objective(m,p,alive)
  let i=p.bot?ai(m,p,g):inputs.get(p.id)||empty()
  if(mode==='chairs'){
   const v=p.yaw
   p.yaw+=Math.atan2(Math.sin(i.yaw-v),Math.cos(i.yaw-v))*.13
   i={...i,yaw:p.yaw,jump:false,slide:true}
  }
  const old=[p.vx,p.vz]
  walk(p,{...i,hook:false,hookTap:false,slide:mode!=='chairs'&&i.slide})
  if(mode==='chairs'){
   p.vx=old[0]*.79+p.vx*.21;p.vz=old[1]*.79+p.vz*.21
  }
  p.emote=!!i.emote
  p.cool=Math.max(0,p.cool-1)
  if(!g)continue
  const near=distance(p,g)<g.r
  const gain=n=>{p.score+=n;p.cool=45;m.events.push({type:'core',id:p.id,x:p.x,z:p.z})}
  if(mode==='lava'){
   if(tick>300&&p.y<.5){p.burn++;if(p.burn>=18){p.burn=0;p.score=Math.max(0,p.score-2);p.vy=12;p.deaths++}}
   if(tick%60===0&&near&&p.y>.9)gain(1)
  }else if(mode==='chairs'){
   if(near){p.gate++;gain(1);if(p.gate===20){m.winners=[p.id];return true}}
  }else if(mode==='potato'){
   if(p.id===f.owner&&tick>=f.deadline){
    p.dead=999;p.out=true;p.deaths++
    f.owner=null;f.deadline=tick+780
    for(const q of alive)if(!q.out)q.score+=5
   }else if(p.id===f.owner&&!p.cool&&distance(p,g)<2.5){f.owner=g.id;g.cool=108;gain(1)}
  }else if(mode==='printer'){
   if(near&&i.use&&!p.cool){
    if(++p.progress>=60){g.owner=g.owner?null:p.id;p.progress=0;gain(2)}
   }else p.progress=0
   if(tick%120===0)p.score+=f.markers.filter(v=>v.owner===p.id).length
  }else if(mode==='monday'&&near&&i.use&&!p.cool){
   if(p.coffee===3){p.collected=0;p.coffee=0;gain(7)}
   else{p.collected|=1<<f.markers.indexOf(g);p.coffee++;gain(1)}
  }else if(mode==='cable'&&near&&i.use&&!p.cool){
   p.carrying=!p.carrying
   p.task=(p.task+(p.carrying?3:4))%6
   gain(p.carrying?1:4)
  }else if(racks){
   const r=nearest(p,f.markers)
   if(distance(p,r)<3.2&&i.use){
    const sabotage=p.id===m.secret
    r.heat=Math.max(0,Math.min(100,r.heat+(sabotage?.31:-.57)))
    if(tick%60===0&&r.heat>0)p.score++
   }
   if(mode==='impostor'&&(i.fire||i.tap||p.bot&&tick%480===0)){
    const suspect=nearest(p,alive.filter(q=>q!==p&&distance(q,p)<9&&Math.cos(direction(p,q)-i.yaw)>.72))
    if(suspect)m.ballots.set(p.id,suspect.id)
   }
  }
  i.tap=false
 }
 if(mode==='potato'){
  const left=active.filter(q=>!q.out)
  f.label=(left.find(q=>q.id===f.owner)?.name||'TRANSFER')+'    /    '+Math.ceil((f.deadline-tick)/60)+' s'
  if(left.length<=1||tick>=m.end){m.winners=left.map(q=>q.id);return true}
 }else if(racks){
  if(m.secret){
   for(const q of alive)if(alive.filter(p=>m.ballots.get(p.id)===q.id).length>alive.length/2){
    q.out=true;q.dead=999;m.ballots.clear()
    if(q.id===m.secret){m.winners=alive.filter(p=>p!==q).map(p=>p.id);return true}
   }
  }
  const heat=Math.max(...f.markers.map(q=>q.heat))
  f.label='HOTTEST   '+Math.ceil(heat)+'%    /    HOLD E'
  if(heat>=100||tick>=m.end){
   m.winners=alive.filter(p=>!p.out&&((p.id===m.secret)===(heat>=100))).map(p=>p.id)
   return true
  }
 }else f.label=mode==='lava'?'SAFE DESK    /    '+(10-Math.floor(tick/60)%10)+' s':mode==='chairs'?'TWO LAPS':'FIND THE BEACON    /    E'
 return tick>=m.end
}
