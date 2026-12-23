import { trace } from './trace.mjs'
import { arenas, flightField, circuits, radius, obstacleLane } from './maps.mjs'
export { blocks, pads, strips, rocks } from './maps.mjs'
export const chargeTicks = 72
export const games = {
  pulse: {
    name: 'Pulse Arena',
    genre: 'Arena FPS',
    color: '#50edff',
    duration: 150,
    goal: 20,
    description:
      'One laser hit scores a tag. Play solo, team up for tags, steal the enemy flag in Capture the flag or fight for upload sites in Relay siege.',
    controls: [
      ['WASD', 'Move'],
      ['Mouse', 'Aim'],
      ['Click', 'Fire laser'],
      ['Space', 'Jump'],
      ['Shift', 'Air dash'],
      ['Right click', 'Grapple'],
      ['A / D + S', 'Swing and slow the reel'],
      ['Space on cable', 'Slingshot'],
      ['W along a wall', 'Run, then Space to kick'],
      ['W + Space', 'Climb a ledge'],
      ['A / D + second jump', 'Air dodge'],
      ['Q', 'Optic'],
    ],
  },
  apex: {
    name: 'Apex Rush',
    genre: 'Circuit racing',
    color: '#ff9247',
    duration: 240,
    goal: 3,
    description:
      'Choose a gadget at each pickup row. Slipstream rivals, drift for a boost and hit yellow ramps at 62 km/h or faster.',
    controls: [
      ['W / ↑', 'Accelerate'],
      ['S / ↓', 'Brake'],
      ['A D / ← →', 'Steer'],
      ['Shift', 'Nitro'],
      ['Space', 'Drift'],
      ['E / Click', 'Use item'],
    ],
  },
  orbit: {
    name: 'Void Shift',
    genre: 'Space combat',
    color: '#c499ff',
    duration: 150,
    goal: 60,
    description:
      'Point with the mouse and hold W to fly toward it. S reverses and A/D strafe. Charge with Space. Hold the moving ring, reflect shots or steal the flag.',
    controls: [
      ['W / S', 'Thrust / reverse'],
      ['A / D', 'Strafe'],
      ['Mouse', 'Aim'],
      ['Click', 'Fire'],
      ['E', 'Reflect'],
      ['Space / RMB', 'Charge · release'],
      ['Shift', 'Dash'],
    ],
  },
}
export const colors = [
  '#c2ff45',
  '#40e9ff',
  '#ff953d',
  '#c69aff',
  '#ff5a86',
  '#4c98ff',
  '#ffdd52',
  '#50efab',
  '#ff7070',
]
export const dt = 1 / 60,
  clamp = (v, a, b) => Math.min(b, Math.max(a, v)),
  tau = Math.PI * 2
export const mod = (n, d) => ((n % d) + d) % d
export const empty = () => ({
  x: 0,
  z: 0,
  yaw: 0,
  pitch: 0,
  jump: false,
  dash: false,
  fire: false,
  hook: false,
})
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const direction = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
export const reduce = (p, k) => {
  p[k] = Math.max(0, p[k] - dt)
}
export const lapTime = (t) => (t ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : '—')

// World coordinates in metres. Positive yaw turns towards +x from +z.
export function overlap(x, z, r, [a, b, w, d, , , , curve = 0]) {
  const dx = Math.abs(x - a) - w / 2, dz = Math.abs(z - b) - d / 2
  if (dx >= r || dz >= r) return false
  if (!curve) return true
  const u = Math.max(0, dx + curve), v = Math.max(0, dz + curve)
  return u*u + v*v < (curve + r)**2
}
export function floorAt(x, z, r = 0, mapId = 'plaza', feet = Infinity) {
  const map = arenas[mapId] || arenas.plaza
  let h = map.gap && Math.abs(z) + r < map.gap ? -100 : 0
  for (const block of map.blocks)
    if (block[4] <= feet + 0.002 && block[4] > h && overlap(x, z, r, block)) h = block[4]
  return h
}
function trick(p,name,rollDir=0){
  p.trick=name
  p.trickTime=.42
  p.rollDir=rollDir
}
function capSpeed(p,limit){
  const scale=Math.min(1,limit/Math.max(.001,Math.hypot(p.vx,p.vz)))
  p.vx*=scale;p.vz*=scale
}
function unhook(p) {
  p.hook = null
  p.hookCool = 1.15
  p.launch = Math.max(p.launch,.35)
}
// Tap to latch onto the first solid surface. A second tap releases early.
// Derive every anchor from aim, never accept a destination from a client.
function grapple(p, i,release) {
  p.hookCool = Math.max(0, (p.hookCool || 0) - dt)
  if(release&&!i.dash){
    unhook(p)
    p.vy=clamp(p.vy+6,9,18)
    capSpeed(p,46)
    p.launch=Math.max(.53,p.launch)
    p.hookHeld=!!i.hook
    trick(p,'SLINGSHOT')
    return
  }
  if (i.hookTap || (i.hook && !p.hookHeld)) {
    if (p.hook) unhook(p)
    else if (!p.hookCool) {
      const aim = i.hookTap || i
      p.hook = trace({ ...p, yaw: aim.yaw, pitch: aim.pitch }, [], true)
      if (p.hook) p.hookTime = 2.12
    }
  }
  p.hookHeld = !!i.hook
  if (!p.hook) return
  const [x, y, z] = p.hook
  const dx = x - p.x,
    dy = y - p.y - 1.1,
    dz = z - p.z
  const d = Math.hypot(dx, dy, dz)
  p.hookTime -= dt
  if (d < 1.35 || p.hookTime <= 0 || i.dash) {
    unhook(p)
    return
  }
  // Project momentum onto the plane normal to the cable. Side input pumps
  // the swing and braking slows the winch without discarding the tangent.
  const nx=dx/d,ny=dy/d,nz=dz/d
  const brake=clamp(-i.z,0,1)
  const speed=Math.min(45,12+d*3)*(1-.84*brake)
  const side=clamp(i.x,-1,1)*3.2
  const vx=p.vx*.945-Math.cos(i.yaw)*side,vy=p.vy*.91,vz=p.vz*.945+Math.sin(i.yaw)*side
  const radial=vx*nx+vy*ny+vz*nz
  const tx=vx-radial*nx,ty=vy-radial*ny,tz=vz-radial*nz
  const scale=Math.min(1,Math.min(24,d*1.08)/Math.max(.001,Math.hypot(tx,ty,tz)))
  p.vx=nx*speed+tx*scale
  p.vz=nz*speed+tz*scale
  p.vy=ny*speed+ty*scale+Math.min(.82,d*.055)
}
export function walk(p, i) {
  const { blocks, pads, gap } = arenas[p.mapId] || arenas.plaza
  p.yaw = i.yaw
  p.pitch = i.pitch
  reduce(p, 'cool')
  reduce(p, 'dash')
  reduce(p, 'launch')
  if(p.trickTime){
    reduce(p,'trickTime')
    if(!p.trickTime){p.rollDir=0;p.trick=''}
  }
  const c = Math.cos(i.yaw),
    s = Math.sin(i.yaw),
    l = Math.max(1, Math.hypot(i.x, i.z))
  const x = (s * i.z - c * i.x) / l,
    z = (c * i.z + s * i.x) / l
  const grounded = p.y <= floorAt(p.x, p.z, 0.38, p.mapId, p.y) + 0.002 && p.vy <= 0
  const traversal=!p.tactical&&!['floor','highrise','treasury'].includes(p.mapId)
  const release=traversal&&p.hook&&i.jump&&!p.jumpHeld
  if(grounded)p.airJump=!p.tactical
  if(!p.tactical && grounded && i.slide && !p.slide && !p.crouch && Math.hypot(p.vx,p.vz)>6){
    p.slide=.52;p.vx*=1.62;p.vz*=1.62
  }
  p.slide=Math.max(0,(p.slide||0)-dt)
  p.crouch=!!i.slide || blocks.some(b=>b[5]>p.y+1.12 && b[5]<p.y+1.93 && overlap(p.x,p.z,.38,b))
  const accel = grounded&&i.jump&&Math.hypot(p.vx,p.vz)>10?.018:p.slide?.009: grounded ? 0.29 : p.launch > 0 ? 0.0019 : 0.05
  const speed=p.tactical?(p.crouch?3.3:7.8):11
  p.vx += (x * speed - p.vx) * accel
  p.vz += (z * speed - p.vz) * accel
  if (grounded && i.jump && !release && (!p.crouch||p.slide)) p.vy = p.tactical?7:p.slide?12.8:11.8
  else if(!grounded && i.jump && !p.jumpHeld && p.airJump && !p.hook && !p.crouch){
    p.airJump=false;p.vy=11.4
    if(p.wall){
      p.vx+=p.wallX*12;p.vz+=p.wallZ*12
      p.launch=Math.max(p.launch,.18)
      trick(p,'WALL KICK')
    }else if(traversal&&Math.abs(i.x)>.5&&!i.dash){
      const dir=Math.sign(i.x)
      p.vx-=c*dir*10;p.vz+=s*dir*10
      capSpeed(p,32)
      p.launch=Math.max(p.launch,.2)
      trick(p,'AIR DODGE',dir)
    }
  }
  p.jumpHeld=!!i.jump
  p.wall=false;p.wallRun=false
  if (!p.tactical && i.dash && !p.dash) {
    p.dash = 2.2
    p.launch = 0.33
    p.vx = (x || z ? x : s) * 29
    p.vz = (x || z ? z : c) * 29
    p.vy = Math.max(4, p.vy)
  }
  if(!p.tactical)grapple(p, i,release)
  if (!p.tactical && grounded && !p.hook)
    for (const [a, b] of pads) {
      if (Math.hypot(a - p.x, b - p.z) < 2.15) {
        const d = Math.hypot(a, b)
        p.vx = (-a / d) * 31
        p.vz = (-b / d) * 31
        p.vy = a && b ? 24 : 28
        if (p.mapId === 'bridge') {
          const roof = Math.abs(a) > 10
          p.vx = ((roof ? Math.sign(a) * 18 : 0) - p.x) / 1.4
          p.vz = -p.z / 1.4
          p.vy = roof ? 28 : 25
        }
        if (gap) {
          // Allow for air drag while dropping the player beyond the return pad.
          p.vx = (a - p.x) / 1.55
          p.vz = (-Math.sign(b) * 24.5 - p.z) / 1.55
          p.vy = 23
        }
        p.launch = 1.82
      }
    }
  for (const k of ['x', 'z']) {
    const prev = p[k]
    p[k] = clamp(prev + p['v' + k] * dt, -radius + 0.4, radius - 0.4)
    let step = p.y
    for (const block of blocks) {
      const [, , , , top, bottom = 0, kind] = block
      if (top <= p.y + 0.001 || p.y + (p.crouch?1.12:1.93) <= bottom + 0.001 || !overlap(p.x, p.z, 0.38, block)) continue
      if (grounded && (kind === 'step' || kind === 'base') && top <= p.y + 0.505) step = Math.max(step, top)
      else if(i.jump && !p.crouch && !p.hook &&
        ((top-p.y<=1.08&&p.vy>-6)||(traversal&&!grounded&&i.z>0&&top-p.y<=1.58&&p.vy>-12)) &&
        !blocks.some(b=>b[4]>top+.001 && (b[5]||0)<top+1.93 && overlap(p.x,p.z,.38,b))){
        if(traversal&&!grounded&&i.z>0&&top-p.y>.16){
          // Climb against the face; enter the platform only when feet clear
          // the edge. This avoids tunnelling through overhangs in one tick.
          p[k]=prev;p['v'+k]=0;p.vy=Math.min(7.5,.45+10*(top-p.y))
          trick(p,'LEDGE GRAB')
          break
        }
        step=Math.max(step,top);p.vy=Math.max(1,p.vy)
      }else {
        if(!grounded && i.z>0 && !p.crouch && !p.hook && p.vy<1 && (p.wallTime||0)<.85){
          p.wall=true;p.wallX=k==='x'?-Math.sign(p.vx):0;p.wallZ=k==='z'?-Math.sign(p.vz):0
          const tangent=k==='x'?'vz':'vx',along=k==='x'?z:x
          p.wallRun=traversal&&Math.abs(along)>.42&&Math.abs(p[tangent])>3
          if(p.wallRun)p[tangent]+=(Math.sign(along)*14-p[tangent])*.24
          p.vy=Math.max(p.vy,p.wallRun?-.32:-1.6)
        }
        p[k] = prev
        p['v' + k] = 0
        step = p.y
        break
      }
    }
    p.y = step
  }
  if (gap) {
    if (p.y < 0 && Math.abs(p.z) + 0.38 >= gap) p.z = Math.sign(p.z) * (gap - 0.39)
    if (grounded && Math.abs(p.z) >= gap) {
      p.bank = Math.sign(p.z)
      p.bankX = p.x
    }
    if (p.y < -10) {
      // The strip at 26 m is clear of pads and cover up to the outer offices.
      Object.assign(p, { x: clamp(p.bankX ?? p.x, -32, 32), y: 0, z: (p.bank || 1) * 26, vx: 0, vy: 0, vz: 0, hook: null, launch: 0 })
      return
    }
  }
  const f = floorAt(p.x, p.z, 0.38, p.mapId, p.y)
  p.wallTime=grounded?0:(p.wallTime||0)+(p.wall?dt:0)
  p.vy -= (p.lunar?12:27) * dt
  const old = p.y
  p.y += p.vy * dt
  if (p.vy > 0) {
    for (const block of blocks) {
      const ceiling = block[5] - (p.crouch?1.12:1.93)
      if (old <= ceiling && p.y > ceiling && overlap(p.x, p.z, 0.38, block)) {
        p.y = ceiling
        p.vy = 0
      }
    }
  }
  if (p.y <= f) {
    p.y = f
    p.vy = 0
  }
}

export const { length: trackLength, road, bend } = circuits.coast
export function cornerSpeed(curve) {
  return clamp(Math.sqrt(51 / Math.max(0.0001, Math.abs(curve))), 31, 76)
}
export function drive(p, i, tick = 0) {
  const { length, bend, strips, gates, slicks, hazards } = circuits[p.mapId] || circuits.coast
  if (p.finish) return
  reduce(p, 'boost')
  reduce(p, 'bump')
  const s = mod(p.s, length),
    curve = bend(p.s)
  for (const k of ['ice', 'clean', 'miss', 'crash', 'cleared']) p[k] = Math.max(0, (p[k] || 0) - dt)
  for (const [q, x] of slicks) if (!p.guard && !p.flight && Math.abs(s - q * length) < 6 && Math.abs(p.lane - x) < 2.55) p.ice = 0.78
  for (const [q, x] of strips)
    if (Math.abs(s - q * length) < 3.5 && Math.abs(p.lane - x) < 2.45) p.boost = Math.max(p.boost, 0.88)
  const gas = i.z > 0,
    brake = i.z < 0,
    drift = i.jump && p.speed > 14
  p.brake = brake
  p.drift = drift
  const nitro = gas && i.dash && p.fuel > 0.01
  p.fuel = clamp(p.fuel + (nitro ? -0.33 : drift ? 0.21 : 0.055) * dt, 0, 1)
  p.turbo = +!!(nitro || p.boost)
  p.speed = clamp(
    p.speed +
      (gas ? 18 - p.speed * 0.19 : brake ? -35 : -6) * dt +
      (p.turbo ? 27 : 0) * dt -
      (drift ? 4 : 0) * dt,
    0,
    76,
  )
  if (!p.turbo && p.speed > 54) p.speed = Math.max(54, p.speed - 24 * dt)
  // Assisted heading with centrifugal slip and room for overtaking on both sides.
  const turn = Math.min(1, p.speed / 12) * i.x * (drift ? 21 : 15)
  // Extra outward force above the corner speed. Drifting trades speed for grip.
  const fast = Math.max(0, p.speed - cornerSpeed(curve))
  const slip = clamp(curve * p.speed * p.speed * (drift ? 0.109 : 0.194 + fast * 0.004), -24, 24)
  p.side += (turn + slip - p.side) * (p.ice ? 0.016 : drift ? 0.06 : 0.13)
  p.lane += p.side * dt
  if (Math.abs(p.lane) > 7.6) {
    p.lane = clamp(p.lane, -7.6, 7.6)
    if (!p.bump && Math.abs(p.side) > 1) {
      p.speed *= 0.72
      p.boost = 0
      p.bump = 0.37
      if (Math.abs(p.side) > 7 && !p.guard) p.damage = Math.min(100, (p.damage || 0) + Math.round(Math.abs(p.side) * 0.6))
    }
    p.speed = Math.max(0, p.speed - 11 * dt)
    p.side *= -0.25
  }
  const travel = (p.speed * dt) / (1 + clamp(curve * p.lane, -0.18, 0.18))
  for (const [fraction, center] of gates) {
    const line = fraction * length
    if (s < line && s + travel >= line) {
      if (Math.abs(p.lane - center) <= 3.55) {
        p.fuel = Math.min(1, p.fuel + 0.3)
        p.clean = 0.85
        p.miss = 0
      } else {
        p.boost = 0
        p.speed *= 0.47
        p.bump = 0.37
        p.miss = 1
        p.clean = 0
      }
    }
  }
  // Ramp flight is distance-based, so the obstacle stays clear at all speeds.
  if (p.flight > 0) p.flight = Math.max(0, p.flight - travel)
  for (const item of hazards) {
    const [f, lane, type] = item,
      line = f * length
    if (
      type === 'jump' &&
      s < line - 17 &&
      s + travel >= line - 17 &&
      Math.abs(p.lane - lane) <= 2.42 &&
      p.speed >= 17
    ) {
      p.flight = 35
      p.boost = Math.max(p.boost, 0.35)
    }
    if (s < line - 2 && s + travel >= line - 2 && Math.abs(p.lane - obstacleLane(item, tick)) < 3.22) {
      if (p.flight > 0) {
        p.cleared = 0.85
        p.fuel = Math.min(1, p.fuel + 0.22)
      } else if (p.guard) {
        p.guard = 0
        p.cleared = 0.85
      } else {
        p.speed *= 0.43
        p.boost = 0
        p.bump = 0.42
        p.crash = 0.82
        p.damage = Math.min(100, (p.damage || 0) + 22)
        p.side += (p.lane >= obstacleLane(item, tick) ? 1 : -1) * 9
      }
    }
  }
  p.y = p.flight > 0 ? Math.sin((Math.PI * p.flight) / 35) * 3.45 : 0
  p.s += travel
  p.score = clamp(Math.floor(p.s / length), 0, 3)
}

export function fly(p, i) {
  const { rocks, halfX, halfZ } = flightField(p.mapId, p.seats)
  p.yaw = i.yaw
  reduce(p, 'dash')
  reduce(p, 'cool')
  reduce(p, 'launch')
  const l = Math.max(1, Math.hypot(i.x, i.z))
  if (i.dash && !p.dash) {
    p.dash = 2.6
    p.launch = 0.22
    p.vx = (i.x || i.z ? i.x / l : Math.sin(p.yaw)) * 54
    p.vz = (i.x || i.z ? i.z / l : Math.cos(p.yaw)) * 54
  }
  const amount = p.launch ? 0.045 : 0.115
  p.vx += ((i.x / l) * 13 - p.vx) * amount
  p.vz += ((i.z / l) * 13 - p.vz) * amount
  p.x += p.vx * dt
  p.z += p.vz * dt
  for (const [x, z, r] of rocks) {
    const dx = p.x - x,
      dz = p.z - z,
      d = Math.hypot(dx, dz) || 0.001
    if (d < r + 1) {
      p.x = x + (dx / d) * (r + 1)
      p.z = z + (dz / d) * (r + 1)
      const v = Math.min(0, (dx * p.vx + dz * p.vz) / d) * 1.7
      p.vx -= (dx / d) * v
      p.vz -= (dz / d) * v
    }
  }
  p.x = clamp(p.x, 1 - halfX, halfX - 1)
  p.z = clamp(p.z, 1 - halfZ, halfZ - 1)
}
export const motion = { pulse: walk, apex: drive, orbit: fly }
export function compare(game, a, b) {
  if (game === 'apex') return (a.finish || Infinity) - (b.finish || Infinity) || b.s - a.s
  return b.score - a.score || a.deaths - b.deaths || b.hits - a.hits
}
