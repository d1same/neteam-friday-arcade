import { clamp, dt, mod, empty } from '../shared/world.mjs'

// Five avenues and five cross streets. World coordinates match district.gd.
const spacing = 84, bound = 178, halfStreet = 10.35
const streets = [-168, -84, 0, 84, 168]
const gap = (x) => Math.abs(x - Math.round(x / spacing) * spacing)
const open = (x, z) => Math.abs(x) <= bound && Math.abs(z) <= bound && Math.min(gap(x), gap(z)) <= halfStreet

export function citySpawn(p, n) {
  Object.assign(p, { x: (n%3 - 1)*4, y: 0, z: -28 - Math.floor(n/3)*7, yaw: 0,
    s: 0, speed: 0, gear: 0, lane: 0, side: 0, ice: 0, miss: 0, finish: 0, fuel: 1, boost: 0 })
}
function traffic(m) {
  const t = m.tick / 60
  return Array.from({length: 15}, (_, j) => {
    const cross = j%2, dir = j%4 < 2 ? 1 : -1
    const axis = dir * (mod(t*(9+j%6) + j*57, 356) - 178)
    const lane = streets[j%5] + (cross ? 1 : -1)*dir*4
    return { x: cross ? axis : lane, z: cross ? lane : axis, yaw: cross ? dir*Math.PI/2 : dir>0 ? 0 : Math.PI }
  })
}

// Bots follow a closed route through the junctions. Steering locks onto
// the next street early enough to round each corner inside the road.
function cruise(p,n){
  const east=n%2?84:-84, north=n%3?84:168
  const route=[[0,north],[east,north],[east,-84],[0,-84]]
  p.turnIndex??=0
  let target=route[p.turnIndex]
  if(Math.hypot(target[0]-p.x,target[1]-p.z)<13){
    p.turnIndex=(p.turnIndex+1)%route.length
    target=route[p.turnIndex]
  }
  const turn=Math.atan2(target[0]-p.x,target[1]-p.z)-p.yaw
  const diff=Math.atan2(Math.sin(turn),Math.cos(turn))
  return {x:clamp(-diff*2.3,-1,1),z:clamp((14+n*.36-p.gear)*.22,0,1)}
}
export function cityStep(m, inputs) {
  m.traffic = traffic(m)
  for (const [n,p] of m.players.entries()) {
    if (p.left) continue
    const i=p.bot ? cruise(p,n) : inputs.get(p.id)||empty()
    const drift=i.jump && p.speed>10
    p.bump=Math.max(0,p.bump-dt)
    p.drift=!!drift
    p.brake=i.z<0
    p.turbo=+(!!i.dash && i.z>0 && p.fuel>.01)
    p.fuel=clamp(p.fuel+dt*(p.turbo?-.31:drift?.36:.12),0,1)
    p.gear=clamp(p.gear+dt*(i.z*(p.gear*i.z<0?39:18)+p.turbo*24-p.gear*(i.z?.35:1.34)), -14, p.turbo?72:52)
    p.side += (i.x*12-p.side)*.19
    p.yaw-=p.side/12*dt*(drift?2.31:1.37)*clamp(p.gear/6,-1,1)
    const x=p.x+Math.sin(p.yaw)*p.gear*dt, z=p.z+Math.cos(p.yaw)*p.gear*dt
    if (!open(x,z) || (!p.bump && m.traffic.some(c=>Math.hypot(c.x-x,c.z-z)<3.1))) {
      if (!p.bump) {
        if (Math.abs(p.gear) > 10) m.events.push({ type: 'crash', id: p.id, x, y: 0.6, z })
        p.gear*=-.24
        p.bump=.65
      } else p.gear=0
    } else {
      p.x=x; p.z=z
    }
    p.speed=Math.abs(p.gear)
    p.s+=p.speed*dt
    p.score=Math.floor(p.s/100)
  }
  return m.tick>=m.end
}
