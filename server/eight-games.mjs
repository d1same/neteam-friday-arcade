import { arenas } from '../shared/maps.mjs'
import { distance, direction, empty, overlap, walk } from '../shared/world.mjs'
import { trace } from '../shared/trace.mjs'
import { replayView } from '../shared/view.mjs'
import { eightTitles } from '../shared/eight-games.mjs'

const spot = (x, z, r = 3.25) => ({x, y: 0, z, r})
const nearby = (p, g) => p.y < 2 && distance(p, g) <= g.r
const nearest = (p, list) => list.reduce((a, b) => !a || distance(p, b) < distance(p, a) ? b : a, null)
const scanRadius = 17
const scanAngle = .66
const routes = [
  [[-34, -34], [-5, -34], [-5, 34], [-34, 34]],
  [[34, 34], [5, 34], [5, -34], [34, -34]],
  [[-37, -5], [37, -5], [37, 5], [-37, 5]],
]
const nodes = [[-34, -17], [34, -17], [17, 22], [-17, 22], [-33, 4], [33, 4], [0, 36]]
const bases = [[-32, -19], [32, -19], [0, 36]]
const captureTicks = 60

export function setupEight(m, game, mode) {
  Object.assign(m, { game, mode, special8: true, end: 60 * eightTitles[game].duration })
  if (game === 'hours') {
    const fuses = 5 + Math.ceil(m.players.length / 2)
    m.event = {
      label: 'REBOOT THE NETWORK', stage: 0, fuses, alarms: 0, range: scanRadius, arc: scanAngle,
      markers: nodes.map(([x,z], j) => ({...spot(x,z), charge: 0, need: j === 6 ? 420 : 270})),
      drones: routes.map(([start], j) => ({
        ...spot(...start), y: .94, yaw: j ? Math.PI : 0, next: 1, jam: 0, beams: [],
      })),
    }
    m.event.drones.forEach(d => sweep(m,d))
  } else {
    m.event = {
      label: 'FIRST TO FIVE', points: [0, 0, 0], goal: eightTitles.packet.goal,
      markers: bases.map(([x,z]) => ({ ...spot(x,z,4), jam: 0 })),
      gold: {...spot(0,0,3), ready: 720}, drops: [],
    }
  }
  m.players.forEach((p,n) => seatEight(m,p,n))
  return m
}

export function seatEight(m,p,n,old) {
  const raid = m.game === 'packet'
  const team = raid ? old?.faction ?? n%3 : 0
  Object.assign(p,{
    faction: team, slot: n, stun: 0, immune: 96, chargeLock: 0, progress: 0, scan: 0,
    carrying: false, payload: 0, station: -1, pulse: 0, weapon: raid ? 1 : 0, emote: false,
  })
  if (old && !old.left) {
    // Substituting a bot preserves equipment and exposure, never its score or XP.
    for (const key of ['x','y','z','vx','vy','vz','yaw','pitch','dash','cool','launch','shield',
      'immune','stun','chargeLock','progress','scan','carrying','payload','station','airJump']) {
      if (old[key] != null) p[key] = old[key]
    }
  } else if (raid) {
    const b = m.event.markers[team]
    p.x = b.x + (Math.floor(n/3)-1)*2.6
    p.z = b.z + (team === 2 ? 3 : -3)
    p.yaw = Math.atan2(-p.x, -p.z)
  } else {
    p.x = n%3*3-3
    p.z = -39 + Math.floor(n/3)*2.8
    p.yaw = 0
  }
}

// Static, shared breadth-first fields: choose a corridor without raycasting a
// new path for every bot each tick. Avoid the active launch pads on the way.
const fields = new Map()
const side = 43
const count = side*side
const grid = Array.from({length: count}, (_,j) => spot(2*(j%side)-42, 2*Math.floor(j/side)-42))
function lane(mapId, goal) {
  const key = [mapId, goal.x, goal.z].join(',')
  if (fields.has(key)) return fields.get(key)
  const map = arenas[mapId]
  const pass = grid.map(g => !map.blocks.some(b => overlap(g.x, g.z, .81, b)) &&
    !map.pads.some(([x,z]) => Math.hypot(x-g.x,z-g.z) < 2.8))
  const dest = grid.indexOf(nearest(goal,grid.filter((_,j) => pass[j])))
  const next = new Int16Array(count).fill(-1)
  const queue = [dest]
  next[dest] = dest
  for (let i=0; i<queue.length; i++) {
    const j = queue[i]
    for (const k of [j-1,j+1,j-side,j+side]) {
      if (!pass[k] || next[k] >= 0 || Math.abs(grid[j].x-grid[k].x)>2) continue
      next[k] = j
      queue.push(k)
    }
  }
  fields.set(key,next)
  return next
}

function steer(p,goal) {
  if (distance(p,goal)<3.2) return goal
  const next = lane(p.mapId,goal)
  const coordinate = x => Math.max(0, Math.min(42, Math.round((x+42)*.5)))
  let i = coordinate(p.x)+side*coordinate(p.z)
  if (next[i]<0) {
    const around = [i-1,i+1,i-side,i+side].filter(k=>next[k]>=0 && Math.abs(grid[i].x-grid[k].x)<=2)
    if (!around.length) return goal
    return nearest(p, around.map(k=>grid[k]))
  }
  if (next[i]===i) return goal
  i = next[i]
  return grid[next[i]]
}

function botInput(m,p,players) {
  const f=m.event, raid=m.game==='packet'
  const skill=m.skill.get(p.id)??.45
  const delayed=m.tick<48+(1-skill)*72+p.slot*3
  if (delayed) return {...empty(), yaw:p.yaw}
  let goal, q
  if (raid) {
    const home=f.markers[p.faction]
    const gold=f.gold.ready<=m.tick
    const other=(p.faction+1+(Math.floor(p.slot/3)+Math.floor(m.tick/960))%2)%3
    const defend=p.slot>=6 && players.some(u=>u.faction!==p.faction && distance(home,u)<15)
    goal = p.carrying || defend || home.jam && distance(p,home)<12 ? home :
      gold && (distance(p,f.gold)<28 || p.slot<3) ? f.gold : f.markers[other]
    q=nearest(p,players.filter(u=>u!==p && u.faction!==p.faction && !u.immune))
  } else {
    const active=f.markers.filter((g,j)=>Math.floor(j/2)===f.stage && g.charge<g.need)
    goal=active[p.slot%active.length]||f.markers.at(-1)
  }
  const node=steer(p,goal)
  const d=distance(p,goal)
  const moving=d>(raid && goal===f.markers[p.faction] ? 2.6 : 1.6)
  const travel=direction(p,node)
  const engage=q && distance(p,q)<21 && !p.carrying
  const yaw=engage?direction(p,q)+(.135-.1*skill)*Math.sin(.083*m.tick+p.slot):travel
  const pace=.58+.27*skill
  const flare=raid ? d<goal.r && (goal!==f.markers[p.faction] || goal.jam>0) :
    p.scan>18 && skill>.22
  return {
    ...empty(),yaw,pitch:engage?Math.atan2(q.y-p.y-.26,distance(p,q)):0,
    z:moving?Math.cos(travel-yaw)*pace:0, x:moving?-Math.sin(travel-yaw)*pace:0,
    use:true, flare, fire:!!engage && (m.tick+p.slot*15)%Math.round(109-42*skill)===0,
    jump:moving && Math.hypot(p.vx,p.vz)<1 && (m.tick+p.slot)%70<3,
  }
}

function award(m,p,score) {
  p.score+=score
  m.events.push({type:'core',id:p.id,x:p.x,y:p.y,z:p.z})
}

function sweep(m,d) {
  // Trace at the sensor height so a crouched player can also read the projection
  // on the ground. The authority checks the exact bearing separately.
  d.beams=[]
  for (let j=0; j<=12; j++) {
    const view={x:d.x,y:d.y-1.57,z:d.z,yaw:d.yaw+scanAngle*(j/6-1),pitch:0,mapId:m.mapId}
    const {to}=trace(view,[])
    d.beams.push(Math.min(scanRadius,Math.floor(Math.hypot(to[0]-d.x,to[2]-d.z)*20)/20))
  }
}
function patrol(m) {
  const f=m.event
  for (const [j,d] of f.drones.entries()) {
    if (d.jam) { d.jam--; continue }
    const path=routes[j], [x,z]=path[d.next]
    const len=Math.hypot(x-d.x,z-d.z)
    if (len<.25) d.next=(d.next+1)%path.length
    else {
      const step=(5.4+f.stage*.64)/60
      d.x+=(x-d.x)*step/len
      d.z+=(z-d.z)*step/len
    }
    const target=Math.atan2(x-d.x,z-d.z)+Math.sin(m.tick*.018+j)*1.36
    const delta=target-d.yaw
    d.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*.085
    if (m.tick%3===j) sweep(m,d)
  }
}

function exposed(m,d,p) {
  const r=distance(d,p)
  if (d.jam || r>scanRadius || Math.cos(direction(d,p)-d.yaw)<Math.cos(scanAngle)) return false
  const view={x:d.x,y:d.y-1.57,z:d.z,yaw:direction(d,p),pitch:0,mapId:m.mapId}
  const {to}=trace(view,[])
  return r<=Math.hypot(to[0]-d.x,to[2]-d.z)
}

function repair(m,active,commands) {
  const {tick,event:f}=m
  patrol(m)
  for (const p of active) {
    if (!commands.get(p).flare || p.stun || p.chargeLock) continue
    const near=f.drones.filter(d=>!d.jam && distance(p,d)<14)
    if (near.length) {
      for (const d of near) d.jam=240
      p.chargeLock=960
      p.pulse=34
      m.events.push({type:'deploy',id:p.id,kind:'EMP'})
    }
  }
  for (const p of active) {
    p.progress=0
    const danger=!p.immune && f.drones.some(d=>exposed(m,d,p))
    p.scan=Math.max(0,p.scan+(danger?1:-2))
    if (p.scan<48) continue
    p.scan=0
    p.immune=210
    p.stun=78
    p.deaths++
    f.alarms++
    f.fuses=Math.max(0,f.fuses-1)
    m.events.push({type:'hit',target:p.id})
  }
  if (!f.fuses) { m.winners=[]; return true }
  for (const [j,g] of f.markers.entries()) {
    if (Math.floor(j/2)!==f.stage || g.charge>=g.need) continue
    const helpers=active.filter(p=>!p.stun && commands.get(p).use && nearby(p,g))
    if (!helpers.length) continue
    g.charge=Math.min(g.need,g.charge+Math.min(2,1+.32*(helpers.length-1)))
    for (const p of helpers) {
      p.progress=g.charge/g.need
      if (g.charge>=g.need) award(m,p,4)
    }
  }
  if (f.markers.every((g,j)=>Math.floor(j/2)!==f.stage || g.charge>=g.need)) f.stage++
  if (f.stage===4 || tick>=m.end) {
    m.winners=f.stage===4?active.map(p=>p.id):[]
    return true
  }
  const fixed=f.markers.filter(g=>g.charge>=g.need).length
  f.label=(f.stage===3?'CORE REBOOT':'RELAYS  '+fixed+'/6')+'    /    '+f.fuses+' FUSES'
  return false
}

function fire(m,p,i,players) {
  if (p.cool || !(i.tap || i.fire)) return
  p.cool=.71
  p.shots++
  const {source,targets}=replayView(m,p,i.tap||i)
  const enemies=targets.filter(t=>t.faction!==p.faction &&
    players.some(u=>u.id===t.id && u.deaths===t.deaths))
  const shot=trace(source,enemies)
  m.events.push({type:'ray',id:p.id,from:shot.from,to:shot.to,gun:p.weapon})
  const q=players.find(u=>u.id===shot.hit)
  if (!q || q.immune) return
  p.hits++
  p.score+=q.carrying?3:1
  q.stun=42
  q.immune=144
  q.deaths++
  q.progress=0
  q.station=-1
  m.events.push({type:'hit',id:p.id,target:q.id})
  if (q.carrying) {
    const drops=m.event.drops
    if (drops.length>=9) drops.shift()
    drops.push({...spot(q.x,q.z,2.1), y:q.y, value:q.payload, until:m.tick+450})
    q.payload=0
    q.carrying=false
  }
}

function collect(m,p,value) {
  p.carrying=true
  p.payload=value
  p.station=-1
  p.progress=0
  m.events.push({type:'pickup',id:p.id})
}

function raid(m,active,commands) {
  const {tick,event:f}=m
  f.drops=f.drops.filter(g=>tick<g.until)
  for (const g of f.markers) g.jam=Math.max(0,g.jam-1)
  for (const p of active) {
    if (!p.stun) fire(m,p,commands.get(p),active)
  }
  for (const p of active) {
    if (p.stun) continue
    const i=commands.get(p), side=p.faction, home=f.markers[side]
    const base=f.markers.findIndex(g=>nearby(p,g))
    if (i.flare && !p.chargeLock && base>=0) {
      const g=f.markers[base]
      if (base===side && g.jam || base!==side && !g.jam) {
        g.jam=base===side ? 0 : 330
        p.pulse=34
        p.chargeLock=900
        m.events.push({type:'deploy',id:p.id,kind:base===side?'REPAIRED':'JAMMED'})
      }
    }
    if (p.carrying) {
      if (base===side && !home.jam) {
        f.points[side]+=p.payload
        award(m,p,p.payload*6)
        p.payload=0
        p.carrying=false
      }
      continue
    }
    const drop=f.drops.findIndex(g=>distance(p,g)<g.r && Math.abs(p.y-g.y)<2)
    if (drop>=0 && i.use) {
      collect(m,p,f.drops.splice(drop,1)[0].value)
      continue
    }
    const gold=tick>=f.gold.ready && nearby(p,f.gold)
    const target=gold ? 3 : base
    if (target!==p.station || !i.use) p.progress=0
    p.station=target
    if (!i.use || target===side || target<0) continue
    p.progress++
    if (p.progress>=captureTicks) {
      collect(m,p,gold?2:1)
      if (gold) f.gold.ready=tick+1500
    }
  }
  f.label='FIRST TO FIVE    /    '+f.points.join('   •   ')
  const top=Math.max(...f.points)
  if (top>=f.goal || tick>=m.end) {
    const winner=f.points.indexOf(top)
    m.winningSide=top && f.points.lastIndexOf(top)===winner ? winner : -1
    return true
  }
  m.history.push({tick,positions:active.map(p=>({...p}))})
  if (m.history.length>18) m.history.shift()
  return false
}

export function stepEight(m,inputs) {
  const active=m.players.filter(p=>!p.left)
  const commands=new Map()
  for (const p of active) {
    const i=p.bot ? botInput(m,p,active) : inputs.get(p.id)||empty()
    commands.set(p,i)
    for (const key of ['immune','stun','chargeLock','pulse']) p[key]=Math.max(0,p[key]-1)
    p.shield=p.immune/60
    p.emote=!!i.emote
    walk(p,{...i,x:p.stun?0:i.x,z:p.stun?0:i.z,jump:!p.stun&&i.jump,dash:!p.stun&&i.dash,
      slide:false,hook:false,hookTap:false})
  }
  const done=m.game==='hours'?repair(m,active,commands):raid(m,active,commands)
  for (const i of commands.values()) i.tap=false
  return done
}
