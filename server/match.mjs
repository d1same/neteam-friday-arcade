import {setupEight,seatEight,stepEight} from './eight-games.mjs'
import {eightMaps} from '../shared/eight-games.mjs'
import {setupSeven,sevenStep,seat} from './seven.mjs'
import {extraParty,mapDefaults} from '../shared/seven.mjs'
import {equip,controlBreach,fireBreach} from './breach.mjs'
import {officeMatch,officeStep,joinOffice} from './office.mjs'
import {prepareFlight,flightSpawn,flyStep} from './wings.mjs'
import {citySpawn,cityStep} from './city.mjs'
import { prepareTeams, teamSpawn, resetRound, teamStep, relayGoal } from './teams.mjs'
import { clashInput, clashTick, collect, damageCar } from './clash.mjs'
import { deflect, returnBolt, fluxRoute, fluxTick } from './flux.mjs'
import { flagGoal } from './flags.mjs'
import { airMode,roadMode,catalog } from '../shared/season.mjs'
import { grid,driver,motorStep } from './motor.mjs'
import { setupArena,setRole,arenaBot,arenaControl,fireArena,arenaRules } from './arena.mjs'
import { trace } from '../shared/trace.mjs'
import {
  chargeTicks,
  floorAt,
  cornerSpeed,
  dt,
  games,
  tau,
  clamp,
  distance,
  direction,
  empty,
  motion,
  compare,
  reduce,
  mod,
} from '../shared/world.mjs'

import { flightField, arenas, circuits, legacyMap, nextGate, nextObstacle } from '../shared/maps.mjs'
function spawn(p, game, index) {
  if (p.axes) p.axes = [0, 0]
  const [x, z, y] = (arenas[p.mapId] || arenas.plaza).spawns[index % 9]
  Object.assign(p, {
    x,
    z,
    y: game === 'pulse' ? (y ?? floorAt(x, z, 0.38, p.mapId)) : 0,
    vx: 0,
    vy: 0,
    vz: 0,
    yaw: Math.atan2(-x, -z),
    pitch: 0,
    dead: 0,
    shield: 1.35,
    hp: 3,
    cool: 0,
    launch: 0,
    ...(game === 'pulse'
      ? { energy:0, slide:0,crouch:false,wallTime:0,wall:false,wallRun:false,trick:'',trickTime:0,rollDir:0,
        jumpHeld:false,airJump:true,hook:null,pullId:null,hookHeld:false,hookCool:0,hookTime:0,bank:z<0?-1:1,bankX:x }
      : {}),
    dash: 0,
  })
  if (game === 'orbit') {
    p.charge = p.reflect = p.rearm = 0
    p.guard = p.overdrive = 0
    const { halfX, halfZ } = flightField(p.mapId, p.seats)
    const a = (tau * index) / Math.max(2, p.seats)
    p.x = Math.cos(a) * (halfX - 2.6)
    p.z = Math.sin(a) * (halfZ - 2.6)
    p.yaw = Math.atan2(-p.x, -p.z)
  }
  if (game === 'apex')
    Object.assign(p, {
      s: -4 - Math.floor(index / 3) * 6,
      lane: ((index % 3) - 1) * 4,
      side: 0,
      speed: 0,
      fuel: 1,
      turbo: 0,
      boost: 0,
      bump: 0,
      ice: 0,
      miss: 0,
      clean: 0,
      finish: 0,
      lapStart: 0,
      best: 0,
    })
}

function core(cores, { rocks, pickups, halfX, halfZ }) {
  for (let i = 0; i < 100; i++) {
    const c = { x: (Math.random() * 2 - 1) * (halfX - 3), z: (Math.random() * 2 - 1) * (halfZ - 3) }
    if (
      !pickups.some((item) => distance(item, c) < 3.5) &&
      !rocks.some(([x, z, r]) => distance(c, { x, z }) < r + 1.8) &&
      !cores.some((k) => distance(c, k) < 4)
    )
      return c
  }
  return { x: halfX - 3, z: 0 }
}

// Interleave confident and novice players so neighboring teams get a mix.
// Pace changes the simulated controls. Physics and hit volumes stay identical.
const styles = [0.26, 0.62, 0.43, 0.19, 0.54, 0.68, 0.34, 0.5, 0.37]
function botLevel(slot, difficulty) {
  const baseline = styles[slot % styles.length]
  return difficulty === 'casual' ? baseline * 0.48 : difficulty === 'sharp' ? baseline + 0.28 : baseline
}
export function createMatch(game, roster, mapId = legacyMap[game], mode = 'solo', difficulty = 'mixed') {
  if(game==='breach'){
    // Use the shared ground collision, team navigation and round objective.
    const m=createMatch('pulse',roster,['port','warehouse','data'].includes(mapId)?mapId:'port','relay',difficulty)
    m.breach=true
    m.players.forEach((p,n)=>equip(p,n))
    return m
  }
  if(Object.hasOwn(eightMaps,game))return setupEight(createMatch('pulse',roster,eightMaps[game],'solo',difficulty),game,mode)
  if(game==='heist'||game==='desk'||game==='office'&&Object.hasOwn(extraParty,mode)){
    const arena=mode==='cart'?'highrise':mapDefaults[game]
    return setupSeven(createMatch('pulse',roster,arena,'solo',difficulty),game,mode)
  }
  if(game==='office')return officeMatch(createMatch('pulse',roster,'floor','solo',difficulty),mode)
  const m = {
    game,
    mode,
    mapId,
    seats: roster.length,
    field: game === 'orbit' ? flightField(mapId, roster.length) : undefined,
    tick: -180,
    players: [],
    events: [],
    history: [],
    shattered: game === 'pulse' ? arenas[mapId]?.glass?.map(()=>false) : undefined,
    cores: [],
    respawns: game === 'orbit' ? [0, 0, 0] : undefined,
    bolts: [],
    end: games[game].duration * 60,
  }
  const reserved = new Set(roster.filter((q) => !q.bot).map((q) => q.avatar))
  let slot = 0
  m.skill = new Map()
  m.sight = new Map()
  for (const [n, user] of roster.entries()) {
    const p = {
      ...user,
      mapId,
      seats: game === 'orbit' ? roster.length : undefined,
      score: 0,
      deaths: 0,
      shots: 0,
      hits: 0,
      streak: 0,
      top: 0,
    }
    if (p.bot) {
      m.skill.set(p.id, botLevel(slot++, difficulty))
      p.avatar = Array.from({ length: 9 }, (_, i) => (i + n) % 9).find((a) => !reserved.has(a)) ?? n
      reserved.add(p.avatar)
    }
    spawn(p, game, n)
    m.players.push(p)
  }
  if (game === 'pulse' || (game === 'orbit' && mode === 'ctf')) {
    if(!Object.hasOwn(catalog.pulse,mode))prepareTeams(m, mode)
    for (const p of m.players) teamSpawn(m, p)
  }
  if (game === 'orbit' && mode !== 'ctf')
    for (let n = 0; n < m.field.coreCount; n++) m.cores.push(core(m.cores, m.field))
  if (game === 'orbit' && mode === 'flux') {
    m.route = fluxRoute(m.field)
    fluxTick(m, [])
  }
  if(game==='pulse')setupArena(m)
  if(roadMode(mode))grid(m)
  if(airMode(mode))prepareFlight(m)
  if (mode === 'roam') {
    m.players.forEach(citySpawn)
    m.end=60*600
  }
  return m
}

// Preserve roster indices and world geometry for browsers already in the match.
export function joinLive(m, user) {
  const { game, mode, mapId, players } = m
  const replaceable = players.filter((p) => p.left || p.bot)
  const live = players.filter((p) => !p.left)
  const prior = replaceable.find((p) => p.id === user.id)
  if (prior) {
    prior.left = false
    return prior
  }
  const side =
    m.team &&
    [0, 1].sort(
      (a, b) =>
        live.filter((q) => q.team === a && !q.bot).length - live.filter((q) => q.team === b && !q.bot).length,
    )[0]
  const priority = (p) => {
    if (mode === 'ctf') {
      // Fill vacated seats before replacing bots. Prefer the side with fewer
      // humans even when that side's bots are waiting to respawn.
      const delivering = m.team.flags.some((f) => f.carrier === p.id)
      return (p.left ? 8 : 0) + (p.team === side ? 4 : 0) - (delivering ? 2 : 0) + (p.dead ? 1 : 0)
    }
    return (p.left ? 1 : 0) + (p.team === side ? 2 : 0) + (p.dead || p.finish ? -4 : 0)
  }
  const old = replaceable.sort((a, b) => priority(b) - priority(a) || (a.s || 0) - (b.s || 0))[0]
  if (!old && players.length === 9) return null
  const n = old ? players.indexOf(old) : players.length
  const p = {
    ...user,
    mapId,
    score: 0,
    deaths: 0,
    shots: 0,
    hits: 0,
    streak: 0,
    top: 0,
    seats: game === 'orbit' ? m.seats : undefined,
  }
  spawn(p, game, n)
  if (m.team) {
    p.team = old?.team ?? n % 2
    p.slot = old?.slot ?? Math.floor(n / 2)
    teamSpawn(m, p)
    if (mode === 'relay' && m.tick > 0) {
      if (!old || old.dead || old.left || m.team.restart) p.dead = 1
      else {
        for (const prop of [
          'x',
          'y',
          'z',
          'vx',
          'vy',
          'vz',
          'pitch',
          'yaw',
          'shield',
          'cool',
          'launch',
          'dash',
          'bank',
        ])
          p[prop] = old[prop]
      }
    }
  }
  if (game === 'orbit' && mode !== 'ctf') {
    // Keep the original field and select the clearest spot around its edge.
    let best = -Infinity
    const f = m.field
    for (let i = 0; i < 18; i++) {
      const a = (tau * i) / 18
      const pt = { x: Math.cos(a) * (f.halfX - 2.6), z: Math.sin(a) * (f.halfZ - 2.6) }
      if (f.rocks.some(([x, z, r]) => distance(pt, { x, z }) < r + 1.1)) continue
      const clearance = Math.min(...live.filter((q) => q !== old).map((q) => distance(q, pt)))
      if (clearance > best) {
        best = clearance
        Object.assign(p, pt, { yaw: Math.atan2(-pt.x, -pt.z) })
      }
    }
  }
  if (game === 'apex' && !roadMode(mode) && m.tick > 0) {
    const tail = live.filter((q) => !q.finish && q !== old).sort((a, b) => a.s - b.s)[0]
    if (old && !old.left && !old.finish) {
      for (const key of ['s', 'speed', 'lane', 'side', 'fuel', 'flight', 'y', 'ice', 'boost'])
        p[key] = old[key]
    } else if (tail) {
      p.s = tail.s - 7
      p.lane = tail.lane
      p.speed = tail.speed
    }
    p.score = Math.max(0, Math.floor(p.s / circuits[mapId].length))
    p.inherited = p.score
    p.partial = p.s > 0
    p.lapStart = m.tick * dt
  }
  if (old) {
    m.skill.delete(old.id)
    m.sight.delete(old.id)
    m.bolts = m.bolts.filter((b) => b.id !== old.id && b.target !== old.id)
  }
  if(m.special8){spawn(p,'pulse',n);seatEight(m,p,n,old)}else if(m.special){spawn(p,'pulse',n);seat(m,p,n,old)}else if(game==='office'){
    spawn(p,'pulse',n)
    joinOffice(m,p,n,old)
  }
  if(game==='pulse'&&m.event)setRole(m,p,n,old)
  if(roadMode(mode))driver(m,p,n,old)
  if(airMode(mode))flightSpawn(m,p,n)
  if (mode === 'roam') citySpawn(p,n)
  if(m.breach)equip(p,n,m.tick>0?old:null)
  players[n] = p
  return p
}

function damage(m, p, q, power = 1, countHit = true, impact) {
  if (!q || q.shield || q.guard || q.dead || q.left || (m.team && p.team === q.team)) return
  if (m.mode === 'teams') m.team.points[p.team]++
  if (countHit) p.hits++
  if (m.game === 'orbit') q.hp = Math.max(0, q.hp - power)
  if (m.game === 'orbit' && q.hp > 0) {
    m.events.push({ type: 'hit', id: p.id, target: q.id })
    return
  }
  q.deaths++
  if (m.game === 'orbit') q.charge = 0
  q.dead = 1.65
  q.streak = 0
  if(p.lastAttacker===q.id){p.revenge=(p.revenge||0)+1;p.lastAttacker=null;m.events.push({type:'revenge',id:p.id,target:q.id})}
  q.lastAttacker=p.id
  p.score += m.game === 'orbit' ? 3 : 1
  p.top = Math.max(p.top, ++p.streak)
  m.events.push({ type: 'tag', id: p.id, target: q.id, x: q.x, y: q.y, z: q.z, streak: p.streak, ...impact })
}
// In Flux Run a full charge breaks up a crowded ring. The direct hit
// already dealt its damage, and a pilot reflecting the wave stays safe.
function shock(m, b, shooter, direct, active) {
  if (!m.flux || b.power !== 3) return
  m.events.push({ type: 'shock', id: shooter.id, x: b.x, z: b.z })
  let counted = direct && !direct.guard && !direct.shield
  for (const p of active) {
    if (p === shooter || p === direct || p.dead || p.shield || p.guard || p.reflect) continue
    const d = distance(p, b)
    if (d >= 6) continue
    const force = (6 - d) * 4 / Math.max(0.1, d)
    p.vx += (p.x - b.x) * force
    p.vz += (p.z - b.z) * force
    damage(m, shooter, p, 1, !counted)
    counted = true
  }
}
function shatter(m,p,pane,at) {
  m.shattered[pane]=true
  m.events.push({type:'shatter',id:p.id,pane,at})
}
function shot(m, p, i, power = 1) {
  p.shots++
  p.shield = 0
  if (m.game === 'pulse') {
    if(m.breach)fireBreach(m,p,i,damage,shatter)
    else fireArena(m,p,i,damage,shatter)
  } else {
    p.cool = p.bot
      ? 0.91 - 0.47 * m.skill.get(p.id)
      : (power === 3 ? 0.83 : power === 2 ? 0.54 : 0.225) * (p.overdrive ? 0.62 : 1)
    const speed = 41 + (power - 1) * 10
    m.bolts.push({
      id: p.id,
      x: p.x,
      z: p.z,
      vx: Math.sin(p.yaw) * speed,
      vz: Math.cos(p.yaw) * speed,
      life: 1.7,
      power,
    })
    if (power > 1) m.events.push({ type: 'pulse', id: p.id, x: p.x, z: p.z, power })
  }
}
function flightFire(m, p, i) {
  // Charge is counted by the simulation. Dropped connections and menu pauses cancel it.
  if (i.cancelCharge) {
    p.charge = 0
    return
  }
  if (i.charge) {
    if (!p.cool) p.charge = Math.min(chargeTicks, p.charge + (p.overdrive ? 2 : 1))
  } else if (p.charge) {
    const power = p.charge === chargeTicks ? 3 : p.charge >= chargeTicks / 2 ? 2 : 1
    p.charge = 0
    if (!p.cool) shot(m, p, i, power)
  } else if ((i.fire || i.tap) && !p.cool) shot(m, p, i)
}
function gapGoal(m, p, k) {
  if (p.y > 0 || Math.abs(p.z) < 14) return p
  if (m.mode === 'relay' && p.z > 0) {
    const n = (p.slot + m.team.round) % 2
    const site = arenas.gap.sites[m.team.charge[1 - n] && p.team !== m.team.attack ? 1 - n : n]
    if (distance(site, p) < 3) return p
    if (Math.abs(p.x) < 10 && p.z > 26.8) return { x: 0, z: 26 }
    return site
  }
  const side = Math.sign(p.z)
  // Approach the nearest lane, then use the open corridor to change lanes.
  const x = Math.abs(p.x) < 13 ? 0 : Math.sign(p.x) * 28
  const target = (((Math.floor(m.tick / 300) + k) % 3) - 1) * 28
  if (Math.abs(p.z) > 27.5) return { x, z: side * 26 }
  if (Math.abs(p.z) > 24 && Math.abs(p.x - target) > 1) return { x: target, z: side * 26 }
  return { x, z: side * 18 }
}
function botInput(m, p, k) {
  const i = empty(),
    skill = m.skill.get(p.id),
    t = m.tick / 60 + k * 5
  if (m.game === 'apex') {
    const track = circuits[m.mapId],
      { length: trackLength, strips, bend, slicks } = track
    const gate = nextGate(track, p.s),
      ice = slicks.find(([f]) => mod(f * trackLength - p.s, trackLength) < 43)
    const lane = clamp((-bend(p.s + 6) * p.speed ** 2 * 0.17) / 15, -1, 1)
    const pad = strips.find(([s]) => mod(s * trackLength - p.s, trackLength) < 40)
    let target =
      gate?.distance < 49 ? gate.lane : ice ? (ice[1] < 0 ? 4 : -4) : pad ? pad[1] : Math.sin(t * 0.72) * 3
    const hazard = nextObstacle(track, p.s, m.tick, p.speed)
    if (hazard.distance < 27 + skill * 29 && !(gate?.distance < hazard.distance)) {
      if (hazard.type === 'jump') target = hazard.lane
      else if (Math.abs(target - hazard.lane) < 4.2) target = hazard.lane > 0 ? -4.9 : 4.9
    }
    target += Math.sin(1.58 * t) * (1 - skill) * 1.98
    i.x = clamp(lane + (target - p.lane) * (0.174 + skill * 0.113), -1, 1)
    i.z = p.speed > 31 + skill * 21 ? 0 : 1
    if (p.speed > cornerSpeed(bend(p.s + 21)) + (k % 4)) i.z = -1
    i.dash = i.z > 0 && Math.sin(t * 0.9) > 1.02 - skill * 0.26
    if (p.item && m.tick - p.collected > 42 + (k % 4) * 17) i.use = true
    if (m.mode === 'clash' && !p.item && skill > 0.25 && m.players.some((q) => q !== p && !q.left && !q.finish && q.s > p.s + 4 && q.s - p.s < 46 && Math.abs(q.lane - p.lane) < 2.2))
      i.hook = Math.sin(t * 2.1) > 0.35
    return i
  }
  if (m.tick < (1.14 - skill * 0.92) * 60) return { ...i, yaw: p.yaw }
  const rivals = m.players
    .filter((q) => q !== p && !q.dead && !q.left && (!m.team || p.team !== q.team) && (p.faction==null||q.faction!==p.faction) && (!q.prop||distance(p,q)<9||Math.hypot(q.vx,q.vz)>2))
    .sort((a, b) => distance(p, a) - distance(p, b))
  const visible =
    m.game === 'pulse' &&
    rivals.find(
      (q) =>
        trace({ ...p, yaw: direction(p, q), pitch: Math.atan2(q.y - p.y - 0.4, distance(p, q)) }, [q]).hit,
    )
  const q = visible || rivals[0] || p,
    a = direction(p, q),
    d = distance(p, q)
  if (m.game === 'orbit') {
    const ctf = m.mode === 'ctf'
    const pursue = m.flux && (k + Math.floor(m.tick / 780)) % 3 !== 2
    const goal = ctf ? flagGoal(m, p) : pursue ? m.flux : [...m.cores].sort((a, b) => distance(p, a) - distance(p, b))[0]
    const angle = direction(p, goal) + (ctf ? 0 : Math.sin(t * 1.8) * 0.95)
    const pace = ctf ? (goal === p ? 0 : 0.58 + skill * 0.29) : 0.45 + skill * 0.29
    i.x = pace * Math.sin(angle)
    i.z = pace * Math.cos(angle)
    i.yaw =
      direction(p, { x: q.x + q.vx * d * 0.019 * skill, z: q.z + q.vz * d * 0.019 * skill }) +
      Math.sin(t * 4.7) * (0.31 - skill * 0.16)
    i.fire = q !== p && d < 15 + skill * 11 && Math.sin(t * 1.2) > -0.57
    if (pursue && d < 17 && Math.sin(t * 0.61) > 0.78 && skill > 0.28) {
      i.charge = true
      i.fire = false
    }
    i.use = skill > 0.35 && Math.sin(t * 1.19) > 0.97
    i.dash = !ctf && Math.sin(t) > 0.989
  } else {
    const { pads } = arenas[m.mapId]
    const goal =
      m.mode === 'ctf'
        ? flagGoal(m, p)
        : m.mapId === 'gap'
          ? gapGoal(m, p, k)
          : m.mode === 'relay' || m.mapId === 'port'
            ? relayGoal(m, p, k)
            : null
    const pad = goal
      ? [goal.x, goal.z]
      : !pads.length
        ? [q.x, q.z]
        : m.mapId === 'bridge' && p.y >= 5.99 && k % 3
          ? [p.x > 0 ? -18 : 18, 0]
          : pads[(Math.floor(t / 6) + k) % pads.length]
    i.yaw = a + Math.sin(t * 2.64) * (0.157 - skill * 0.088)
    i.pitch = Math.atan2(q.y - p.y - 0.4, d || 1) + Math.cos(t * 2.1) * (0.109 - skill * 0.058)
    const go = direction(p, { x: pad[0], z: pad[1] })
    i.z = Math.cos(go - i.yaw)
    i.x = -Math.sin(go - i.yaw)
    i.jump = Math.sin(t * 3) > 0.6
    i.dash = Math.sin(t * 1.31) > 0.95
    if (goal) {
      i.jump = i.dash = false
      if (goal === p) i.x = i.z = 0
    }
    // Leave time to react after a respawn or when someone comes into view.
    const seen = m.sight.get(p.id)
    if (!visible || p.shield > 0) m.sight.delete(p.id)
    else if (seen?.id !== q.id) m.sight.set(p.id, { id: q.id, tick: m.tick })
    else i.fire = m.tick - seen.tick > Math.round(27 - 20 * skill) && Math.cos(t * 1.93) > -0.24
  }
  return i
}

function raceTick(m, p, prev) {
  if (p.finish) return
  const trackLength = circuits[m.mapId].length
  const elapsed = m.tick * dt
  if (prev < 0 && p.s >= 0) p.lapStart = elapsed
  if (p.score > 0 && Math.floor(prev / trackLength) < p.score) {
    const lap = elapsed - p.lapStart
    p.lapStart = elapsed
    if (!p.partial) p.best = Math.min(p.best || Infinity, lap)
    p.partial = false
    m.events.push({ type: 'lap', id: p.id, time: lap })
    if (p.score === 3) {
      p.finish = elapsed
      m.end = Math.min(m.end, m.tick + 60 * 25)
    }
  }
}
function supplies(m, p) {
  reduce(p, 'guard')
  reduce(p, 'overdrive')
  for (const [index, item] of m.field.pickups.entries()) {
    if (m.respawns[index] > m.tick || distance(item, p) > 1.92) continue
    if (item.kind === 'repair') {
      if (p.hp >= 3) continue
      p.hp = Math.min(3, p.hp + 2)
    } else p[item.kind] = item.kind === 'guard' ? 5 : 8
    m.respawns[index] = m.tick + 14 * 60
    m.events.push({ type: 'pickup', id: p.id, ...item })
  }
}

export function step(m, inputs) {
  const ended = simulate(m, inputs)
  // Edges last one simulation tick, even during countdown, death, or a
  // round reset. Mode-specific controls may have used a copy of the input.
  for (const i of inputs.values()) {
    i.tap = i.hookTap = i.jumpTap = i.dashTap = i.useTap = false
  }
  return ended
}

function simulate(m, inputs) {
  m.tick++
  if (m.tick <= 0) return false
  if (!m.humans) m.humans = new Map()
  for (const p of m.players) {
    if (!p.bot && !p.left) {
      m.humans.set(p.id, {
        id: p.id,
        name: p.name,
        avatar: p.avatar ?? 0,
        score: p.score - (p.inherited || 0),
        hits: p.hits || 0,
        shots: p.shots || 0,
        deaths: p.deaths || 0,
        top: p.top || 0,
      })
    }
  }
  if(m.special8)return stepEight(m,inputs)
  if(m.special)return sevenStep(m,inputs)
  if(m.game==='office')return officeStep(m,inputs)
  if(roadMode(m.mode))return motorStep(m,inputs)
  if(airMode(m.mode))return flyStep(m,inputs,damage)
  if (m.mode === 'roam') return cityStep(m,inputs)
  if (m.team?.restart) {
    if (m.hardEnd && m.tick >= m.hardEnd) return true
    if (m.tick >= m.team.restart) {
      resetRound(m, spawn)
      if(m.breach)m.players.forEach((p,n)=>equip(p,n))
    }
    return false
  }
  const active = m.players.filter((p) => !p.left)
  for (const [n, p] of active.entries()) {
    if(p.out)continue
    if (p.dead) {
      if (m.mode === 'relay') continue
      reduce(p, 'dead')
      if (!p.dead) {
        spawn(p, m.game, (n + 4 * p.deaths) % 9)
        teamSpawn(m, p)
        m.events.push({ type: 'spawn', id: p.id, yaw: p.yaw })
      }
      continue
    }
    let i = p.bot ? botInput(m, p, n) : inputs.get(p.id) || { ...empty(), yaw: p.yaw, pitch: p.pitch }
    if(m.game==='pulse'){
      if(m.mode==='range'&&p.bot)continue
      if(p.bot)i=arenaBot(m,p,i,n)
      i=m.breach?controlBreach(m,p,i):arenaControl(m,p,i)
    }
    reduce(p, 'shield')
    const prev = p.s
    if(m.event?.hide&&p.faction&&m.tick<m.event.hide)continue
    if (m.mode === 'clash') clashInput(m, p, i, active)
    if(!m.breach&&m.game==='pulse'&&!p.bot&&i.hookTap&&!p.hook&&!p.hookCool&&!p.prop){
      const ray=trace({...p,...i.hookTap},active,false,m.shattered)
      const q=active.find(u=>u.id===ray.hit)
      if(q&&!q.shield&&!q.dead&&(!m.team||p.team!==q.team)&&distance(p,q)<45&&(p.faction==null||q.faction!==p.faction)){
        p.pullId=q.id;p.grabs=(p.grabs||0)+1;p.hookCool=2.5
        i.hookTap=false;p.hookHeld=true
        m.events.push({type:'tow',id:p.id,target:q.id})
      }
    }
    if(p.pullId){
      const q=active.find(u=>u.id===p.pullId&&!u.dead)
      if(!q||q.dash>2||distance(p,q)<2||p.hookCool<1.88||trace({...p,yaw:direction(p,q),pitch:Math.atan2(q.y-p.y,distance(p,q))},[q],false,m.shattered).hit!==q.id)p.pullId=null
      else{
        const d=Math.max(1,distance(p,q))
        q.vx=(p.x-q.x)*25/d;q.vz=(p.z-q.z)*25/d;q.vy=5+(p.y-q.y)*.44;q.launch=.21
      }
    }
    const falling = m.game === 'pulse' && p.mapId === 'gap' && p.y < -10
    const wasCrash = p.crash || 0
    if (m.game === 'pulse' && !p.bot) {
      // A press and release can be delivered during a single simulation tick.
      const controls = inputs.get(p.id)
      const dashTap = !m.breach && controls?.dashTap
      const move = controls?.jumpTap || dashTap
        ? { ...i, jump: i.jump || controls.jumpTap, dash: i.dash || dashTap }
        : i
      p.axes = [move.x, move.z]
      motion.pulse(p, move, m.tick)
    } else motion[m.game](p, i, m.tick)
    if (m.game === 'apex' && p.crash > 0.8 && wasCrash <= 0.7) {
      if (p.damage >= 100) damageCar(m, p, 0, null)
      else m.events.push({ type: 'crash', id: p.id, s: p.s, lane: p.lane })
    }
    if (falling && p.y === 0) m.events.push({type:'recover',id:p.id})
    if(m.shattered) for(const [j,[x,z,width,,top,base]] of arenas[m.mapId].glass.entries()) {
      if(!m.shattered[j] && Math.abs(p.x-x)<width/2+.25 && Math.abs(p.z-z)<.52 && p.y<top && p.y+1.8>base)
        shatter(m,p,j,[p.x,Math.min(top,p.y+1.48),z])
    }
    if (m.game === 'apex') {
      raceTick(m, p, prev)
      if (m.mode === 'clash') collect(m, p, prev)
    } else {
      if (m.game === 'orbit') {
        supplies(m, p)
        deflect(m, p, i)
        if (!p.bot && !inputs.has(p.id)) p.charge = 0
        else flightFire(m, p, i)
      } else if ((i.fire || i.tap) && !p.cool && (!m.breach || m.tick>=p.nextShot)) shot(m, p, i.tap || i)
      i.hookTap = false
      i.tap = false
      if (m.game === 'orbit')
        for (const [k, c] of m.cores.entries())
          if (distance(p, c) < 1.65) {
            m.cores[k] = core(m.cores, m.field)
            p.score++
            m.events.push({ type: 'core', id: p.id, x: c.x, z: c.z })
          }
    }
  }
  if (m.game === 'pulse') {
    m.history.push({
      tick: m.tick,
      positions: active.map((p) => ({ ...p })),
    })
    if (m.history.length > 18) m.history.shift()
  } else if (m.game === 'orbit') {
    m.bolts = m.bolts.filter((b) => {
      b.x += b.vx * dt
      b.z += b.vz * dt
      b.life -= dt
      if (
        b.life <= 0 ||
        Math.abs(b.x) > m.field.halfX ||
        Math.abs(b.z) > m.field.halfZ
      )
        return false
      const shooter = m.players.find((p) => p.id === b.id)
      if (!shooter || shooter.left) return false
      if (m.field.rocks.some(([x, z, r]) => distance(b, { x, z }) < r)) {
        shock(m, b, shooter, null, active)
        return false
      }
      const q = active.find(
        (p) =>
          p.id !== b.id &&
          !p.dead &&
          (!m.team || p.team !== shooter.team) &&
          distance(p, b) < 1.1 + ((b.power || 1) - 1) * 0.13,
      )
      if (!q) return true
      if (q.reflect) {
        returnBolt(m, b, q)
        return true
      }
      damage(m, shooter, q, b.power)
      shock(m, b, shooter, q, active)
      return false
    })
    if (m.route) fluxTick(m, active)
  } else {
    if (m.mode === 'clash') clashTick(m, active)
    for (const p of active)
      for (const q of active) {
        if (p.finish || q.finish || p.s >= q.s || q.s - p.s > 4.15 || Math.abs(q.lane - p.lane) > 2.05 || Math.abs(p.y - q.y) > 1.5)
          continue
        const closing = Math.max(0, p.speed - q.speed)
        const sideSlam = Math.abs((p.side || 0) - (q.side || 0))
        if (p.speed > q.speed) {
          q.speed = Math.min(76, q.speed + 1 + closing * 0.35)
          p.speed *= closing > 8 ? 0.84 : 0.95
        }
        const dir = p.lane >= q.lane ? 1 : -1
        const shove = 0.22 + Math.min(0.65, (closing + sideSlam) * 0.03)
        p.lane = clamp(p.lane + dir * shove, -7.6, 7.6)
        q.lane = clamp(q.lane - dir * shove, -7.6, 7.6)
        p.side = clamp((p.side || 0) + dir * (2.5 + sideSlam * 0.3), -24, 24)
        q.side = clamp((q.side || 0) - dir * (2.5 + sideSlam * 0.35), -24, 24)
        if (closing + sideSlam > 7 && !p.bump && !q.bump) {
          const dmg = Math.min(28, Math.round((closing + sideSlam) * 0.95))
          p.bump = 0.38; q.bump = 0.38
          m.events.push({ type: 'crash', id: p.id, target: q.id, s: (p.s + q.s) * 0.5, lane: (p.lane + q.lane) * 0.5 })
          if (m.mode === 'clash') {
            damageCar(m, q, dmg, p, closing > 18)
            damageCar(m, p, Math.round(dmg * 0.6), q, false)
          } else {
            q.damage = Math.min(100, (q.damage || 0) + dmg)
            p.damage = Math.min(100, (p.damage || 0) + Math.round(dmg * 0.6))
          }
        }
      }
  }
  if(m.game==='pulse'&&m.event)return arenaRules(m,active)
  if (m.team) return teamStep(m, inputs)
  return (
    m.tick >= m.end ||
    (m.game === 'apex' ? active.every((p) => p.finish) : active.some((p) => p.score >= games[m.game].goal))
  )
}

export function standings(m) {
  const wonSide=p=>m.winningSide!=null&&m.winningSide===p.faction&&!p.out&&!p.converted
  const order=(a,b)=>{
    if(!m.event)return compare(m.game,a,b)
    return (m.winners?Number(m.winners.includes(b.id))-Number(m.winners.includes(a.id)):0)||Number(wonSide(b))-Number(wonSide(a)) ||
      Number(!!a.out)-Number(!!b.out) || (b.eliminated||0)-(a.eliminated||0) ||
      (a.finish||a.raceTime||1e6)-(b.finish||b.raceTime||1e6) ||
      (b.rank||0)-(a.rank||0)||b.score-a.score||a.deaths-b.deaths
  }
  const points = m.team?.points
  const winner = !points || points[0] === points[1] ? null : points[0] > points[1] ? 0 : 1
  const contested = (list) => list.length > 1 || (m.humans?.size >= 2)
  return m.players
    .filter((p) => !p.left)
    .sort((a, b) => (points ? points[b.team] - points[a.team] : 0) || order(a,b))
    .map((p, index, list) => {
      const place = points ? index + 1 : list.findIndex((q) => !order(p,q)) + 1
      const win = m.winners?m.winners.includes(p.id):m.winningSide!=null ? wonSide(p) : m.survivors ? !p.out : m.event ? place===1&&contested(list)&&p.score>0 : points
        ? winner === p.team
        : place === 1 && (m.game === 'apex' ? !!p.finish : p.score > 0) && contested(list)
      const score = p.score - (p.inherited || 0)
      const xp = m.mode === 'roam' ? 0 : Math.min(15,(p.revenge||0)*3)+10 + (win ? 25 : 0) + (m.event?Math.min(60,score*2):m.game === 'apex' ? score * 10 : score * 2)
      return {
        id: p.id,
        name: p.name,
        faction:p.faction,control:m.mode==='departments'?m.event.points[p.faction]:undefined,
        team: p.team,
        teamPoints: points?.[p.team],
        avatar: p.avatar,
        bot: p.bot,
        place,
        win,
        xp,
        score,
        hits: p.hits,
        shots: p.shots,
        deaths: p.deaths,
        revenge:p.revenge||0,grabs:p.grabs||0, damage:p.damage||0, heads:p.heads||0,
        ...(m.game==='pulse'?{torso:p.torso||0,legs:p.legs||0,longest:p.longest||0}:{}),
        top: p.top,
        best: p.best,
        finish: p.finish,
      }
    })
}

export function departedHumans(m, rows) {
  if (!m.humans?.size) return []
  const present = new Set(rows.map((r) => r.id))
  const out = []
  for (const [id, p] of m.humans) {
    if (present.has(id)) continue
    out.push({ ...p, bot: false, win: false, xp: 0, best: null, heads: 0, torso: 0, legs: 0, longest: 0 })
  }
  return out
}
