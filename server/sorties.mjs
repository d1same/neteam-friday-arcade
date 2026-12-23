const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const at=(x,y,z,r)=>({x,y,z,r})
const fleet=(x,y,z,r,side,hp,kind)=>({...at(x,y,z,r),kind,side,hp})
const squad=(m,n)=>Array.from({length:n},(_,i)=>fleet(Math.cos(i*2.4)*95,16+Math.sin(i*2.4)*24,Math.sin(i*2.4)*93,6,1,4+m.players.length,'drone'))
function cruiser(x,side,kind,hp){
 return [fleet(x,13,0,16,side,hp,kind),...[-1,1].map(s=>({...fleet(x,20,s*18,7,side,Math.ceil(hp*.25),'node'),base:x}))]
}
export function missions(m){
 const mode=m.mode
 const f=m.event
 switch(m.mode){
  case 'campaign':
  case 'rescue':
   f.deck=at(-132,-18,12,16);f.saved=0;f.phase=0;f.need=mode==='campaign'?2:4
   f.markers=[at(78,-17,85,10),at(92,27,-87,10),at(-15,-39,93,10)]
   m.air.rocks=m.air.rocks.filter(([x,y,z,r])=>![...f.markers,f.deck,...f.markers.map(q=>({...q,x:-q.x,z:-q.z})),at(102,13,0,35)].some(v=>dist(v,{x,y,z})<v.r+r+9))
   m.end=mode==='campaign'?14400:10800
   break
  case 'carrier': f.vessels=[...cruiser(-121,0,'carrier',90),...cruiser(121,1,'carrier',90)];break
  case 'survival':f.wave=1;f.lives=m.players.length*3;f.vessels=squad(m,3);break
  case 'invasion':f.vessels=[...cruiser(-112,1,'invasion',45),...squad(m,4)];break
  case 'soccer':f.ball={...at(0,0,0,7),vx:0,vy:0,vz:0};f.markers=[at(-153,0,0,34),at(153,0,0,34)];m.air.rocks=m.air.rocks.filter(a=>Math.abs(a[2])>50);break
  case 'meteor':f.stones=[];m.end=60*90;break
  case 'ravine':
   f.markers=[[-144,0],[-126,-98],[-58,-118],[0,-64],[71,-99],[137,-81],[132,51],[85,103],[0,58],[-111,102]].map(([x,z],j)=>at(x,-19+11*Math.cos(j*2),z,12))
   m.air.rocks=m.air.rocks.filter(([x,y,z,r])=>!f.markers.some(q=>dist(q,{x,y,z})<r+q.r+4))
   break
 }
 if(f.vessels)m.air.rocks=m.air.rocks.filter(([x,y,z,r])=>!f.vessels.some(q=>dist(q,{x,y,z})<q.r+r))
}
export function strike(m,v,p,b){
 const f=m.event
 if(v.kind==='carrier'||v.kind==='invasion'){
  if(f.vessels.some(q=>q.kind==='node'&&q.side===v.side&&q.hp>0))return true
 }
 v.hp=Math.max(0,v.hp-b.power);p.hits++;p.score+=b.power
 m.events.push({type:'hit',id:p.id})
 if(!v.hp)m.events.push({type:'shock',x:v.x,y:v.y,z:v.z,id:p.id})
 return true
}
export function missionTick(m,active){
 const {event:f,mode,tick}=m
 const end=tick>=m.end
 if(f.deck&&!f.phase){
  for(const p of active){
   if(p.dead)continue
   const site=f.markers.find(q=>dist(p,q)<q.r)
   if(site&&!p.passenger){
    p.passenger=true
    site.x=-site.x;site.z=-site.z
    p.score+=3
   }
   if(p.passenger&&dist(f.deck,p)<15&&Math.hypot(p.vx,p.vy,p.vz)<24){
    p.passenger=false;f.saved++;p.score+=7
    m.events.push({type:'pickup',id:p.id})
   }
  }
  f.label='RESCUED '+f.saved+' / '+f.need
  if(f.saved>=f.need&&mode==='campaign'){
   f.phase=1;f.markers=[];f.vessels=cruiser(102,1,'carrier',32+m.players.length*4)
  }else if(end||f.saved>=f.need){m.winningSide=+(f.saved<f.need);return true}
  return false
 }
 if(mode==='soccer'){
  const b=f.ball
  for(const p of active){
   const d=dist(b,p)
   if(d>10||p.dead)continue
   const strength=p.launch?91:59
   for(const k of ['x','y','z'])b['v'+k]=(b[k]-p[k])/Math.max(.01,d)*strength+p['v'+k]*.6
   b.last=p.id
  }
  for(const [j,k] of ['x','y','z'].entries()){
   b[k]+=b['v'+k]/60;b['v'+k]*=.995
   if(Math.abs(b[k])>m.air.bounds[j]-9){b[k]=Math.sign(b[k])*(m.air.bounds[j]-9);b['v'+k]*=-.86}
  }
  for(const g of f.markers)if(dist(g,b)<g.r){
   const side=+(g.x<0)
   f.points[side]++
   for(const u of active)if(u.faction===side)u.score+=u.id===b.last?5:1
   Object.assign(b,at(0,0,0,7),{vx:0,vy:0,vz:0,last:null})
  }
  f.label='GOALS   '+f.points.join(' / ')
  if(end||Math.max(...f.points)>=5){m.winningSide=f.points[0]===f.points[1]?-1:+(f.points[1]>f.points[0]);return true}
  return false
 }
 if(mode==='meteor'){
  if(tick%22===0&&active.length){
   const p=active[Math.floor(tick/22)%active.length]
   f.stones.push(at(p.x+Math.sin(tick)*7,99,p.z+Math.cos(tick)*7,9))
  }
  for(const s of f.stones){
   s.y-=.78+tick/8100
   for(const p of active)if(!p.dead&&dist(p,s)<s.r+2){p.dead=999;p.out=true;p.deaths++;p.eliminated=tick}
  }
  f.stones=f.stones.filter(s=>s.y> -90)
  const alive=active.filter(q=>!q.out)
  if(tick%60===0)for(const p of alive)p.score++
  f.label=alive.length+' REMAINING   /   EVADE'
  if(end||alive.length<(active.length===1?1:2)){m.survivors=true;return true}
  return false
 }
 if(!['survival','invasion','carrier','campaign'].includes(mode))return null
 f.vessels=f.vessels.filter(v=>v.hp>0)
 for(const [n,v] of f.vessels.entries()){
  if(v.kind==='drone'){
   v.x+=.34*Math.cos(tick/119+n);v.z+=.27*Math.sin(tick/105+n)
   v.y=17+25*Math.sin(n+tick/139)
  }else if(mode==='invasion')v.x=-112+222*tick/m.end
  else v.z=27*Math.sin(tick/600)+(v.kind==='node'?(v.z>27*Math.sin((tick-1)/600)?18:-18):0)
  if((tick+17*n)%110||v.kind==='node')continue
  const q=active.filter(u=>!u.dead&&u.faction!==v.side).sort((a,b)=>dist(v,a)-dist(v,b))[0]
  if(!q)continue
  const d=Math.max(1,dist(q,v))
  m.bolts.push({id:v.side?'sentinel':'defender',x:v.x,y:v.y,z:v.z,dx:(q.x-v.x)/d,dy:(q.y-v.y)/d,dz:(q.z-v.z)/d,life:4,power:1,speed:74,target:null})
 }
 if(mode==='survival'){
  for(const p of m.players){
   const prev=p.countedDeaths||0
   if(p.deaths>prev){f.lost=(f.lost||0)+(p.deaths-prev);p.countedDeaths=p.deaths}
  }
  const left=f.lives-(f.lost||0)
  f.label='WAVE '+f.wave+'/5    /    '+left+' LIVES'
  if(left<=0||end){m.winningSide=1;return true}
  if(!f.vessels.length){
   if(f.wave===5){m.winningSide=0;return true}
   f.vessels=squad(m,2+(++f.wave))
  }
 }else{
  const bases=f.vessels.filter(q=>q.kind===(mode==='campaign'?'carrier':mode))
  const nodes=f.vessels.filter(v=>v.kind==='node')
  f.label='NODES '+nodes.length+'   /   HULL '+bases.map(b=>b.hp).join(' – ')
  if(mode==='campaign'||mode==='invasion'){
   if(!bases.length||end){m.winningSide=bases.length?1:0;return true}
  }else if(bases.length<2||end){
   m.winningSide=!bases.length||bases[0].hp===bases[1]?.hp?-1:bases.length===1?bases[0].side:+(bases[1].hp>bases[0].hp)
   return true
  }
 }
 return false
}
