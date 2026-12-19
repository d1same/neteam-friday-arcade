import {headquarters,extraParty,specialModes} from './seven.mjs'
import {party,addLevels} from './expansion.mjs'
import {eightModes} from './eight-games.mjs'
import {expand} from './season.mjs'
export const pads = [
  [-21, -21],
  [21, 21],
  [-21, 21],
  [21, -21],
  [0, -25.5],
  [0, 25.5],
  [-25.5, 0],
  [25.5, 0],
]
export const blocks = [
  [0, 0, 8, 8, 2.8],
  [-14, 0, 3, 10, 5.4],
  [14, 0, 3, 10, 5.4],
  [0, 14, 10, 3, 5.4],
  [0, -14, 10, 3, 5.4],
  ...[-1, 1].flatMap((i) =>
    [-1, 1].flatMap((j) => [
      [10 * i, 10 * j, 4, 4, 2],
      [22 * i, 11 * j, 6, 3, 3.8],
      [11 * i, 22 * j, 3, 6, 3.8],
    ]),
  ),
]
export const rocks = [
  [-18, -11, 3],
  [18, 11, 3],
  [0, -13, 2.4],
  [0, 13, 2.4],
  [-22, 4, 2.6],
  [22, -4, 2.6],
  [-8, -2, 2.3],
  [8, 2, 2.3],
  [0, 0, 2],
]
export const strips = [
  [0.07, 3.7],
  [0.25, -3.7],
  [0.44, 0],
  [0.57, -3.7],
  [0.77, 3.7],
  [0.9, 0],
]

// Span geometry uses [x,z,width,depth,top,underside,kind] in metres.
// Both the renderer and the hit and movement tests use these volumes.
const towerBlocks = [[0, 0, 26, 5.5, 6, 5.25, 'bridge']]
for (const side of [-1, 1]) {
  const x = 19 * side
  towerBlocks.push(
    [x, 0, 12, 22, 6, 0, 'base'],
    [x, 0, 12, 22, 11.6, 10.85, 'roof'],
    [side * 24.5, 0, 1, 22, 10.85, 6, 'back'],
    [side * 21, 0, 1.3, 4.7, 7.3, 6, 'shield'],
  )
  for (const end of [-1, 1]) {
    towerBlocks.push(
      [14 * side, end * 9.9, 1.55, 2, 10.85, 6, 'pillar'],
      [14 * side, end * 5.6, 1.55, 4.2, 7.12, 6, 'shield'],
      [5 * side, end * 9, 4, 3, 2.15],
      [10 * side, end * 19, 3, 4, 3.1],
    )
    for (let n = 0; n < 12; n++)
      towerBlocks.push([x, end * (11.375 + n * 0.75), 5, 0.75, 6 - n * 0.5, 0, 'step'])
  }
}
const arenaPads = [
  [-24, 23],
  [24, 23],
  [-24, -23],
  [24, -23],
  [-5, -22],
  [5, 22],
  [-5, 22],
  [5, -22],
]
const plazaSpawn = [
  [-18, -18],
  [18, 18],
  [-18, 18],
  [18, -18],
  [8, 0],
  [-8, 0],
  [0, 8],
  [0, -8],
  [0, 0],
]
// Two rooftop offices separated by open air. Every launch lane has a clear
// approach, landing area and a solid opposite wall for the grapple.
const gapBlocks = []
for (const s of [-1, 1]) {
  gapBlocks.push([0, 42 * s, 88, 4, 10, 0, 'office'])
  for (const end of [-1, 1]) {
    gapBlocks.push(
      [14 * end, 32 * s, 6, 7, 5.6, 0, 'suite'],
      [37 * end, 28 * s, 5, 10, 4.4, 0, 'suite'],
      [9 * end, 22 * s, 3, 3, 1.75, 0, 'case'],
      [19 * end, 22 * s, 3, 3, 1.75, 0, 'case'],
    )
  }
}
export const arenas = {
  gap: {
    name: 'Airgap',
    sky: 'city',
    gap: 14,
    hint: 'Three launch lanes per roof. Right-click a surface to grapple across the gap.',
    pads: [-1, 1].flatMap((s) => [-28, 0, 28].map((x) => [x, s * 18])),
    blocks: gapBlocks,
    spawns: [
      [0, -32],
      [0, 32],
      [28, -32],
      [-28, 32],
      [-28, -32],
      [28, 32],
      [21, -36],
      [-21, 36],
      [-21, -36],
    ],
    sites: [
      { x: -27, z: 26, name: 'A' },
      { x: 27, z: 26, name: 'B' },
    ],
  },
  bridge: {
    name: 'Skybridge',
    sky: 'midnight',
    hint: 'Take the stairs to the bridge or cut underneath. Corner pads launch you onto the roofs.',
    pads: arenaPads,
    blocks: towerBlocks,
    spawns: [
      [0, -20],
      [0, 20],
      [-18, 0, 6],
      [18, 0, 6],
      [18, -7, 6],
      [-18, 7, 6],
      [9, 4],
      [-9, -4],
      [0, 0, 6],
    ],
  },
  plaza: {
    name: 'Pulse Plaza',
    sky: 'city',
    hint: 'Eight jump pads and an open central platform. Chain a launch with an air dash.',
    blocks,
    pads,
    spawns: plazaSpawn,
  },
  reactor: {
    name: 'Ice Station',
    sky: 'ridge',
    hint: 'Leap from the four high towers to contest the central platform.',
    pads,
    spawns: [
      [-12, -12],
      [12, 12],
      [-12, 12],
      [12, -12],
      [12, 0],
      [-12, 0],
      [0, 12],
      [0, -12],
      [0, 0],
    ],
    blocks: [
      [0, 0, 7, 7, 4.5],
      ...[-1, 1].flatMap((i) => [
        [0, 6 * i, 5, 3, 2.2],
        [6 * i, 0, 3, 5, 2.2],
        ...[-1, 1].flatMap((j) => [
          [12 * i, 12 * j, 4, 4, 6.1],
          [6 * i, 18 * j, 7, 2.5, 3.3],
          [18 * i, 6 * j, 2.5, 7, 3.3],
          [22 * i, 14 * j, 3, 3, 2],
        ]),
      ]),
    ],
  },
}
export const fields = {
  belt: {
    name: 'Outer Belt',
    sky: 'orbital',
    hint: 'Use the sparse asteroid belt as cover while collecting cores.',
    rocks,
  },
  channel: {
    name: 'Twin Rift',
    sky: 'galaxy',
    hint: 'Slip between two rows of asteroids to switch lanes.',
    rocks: [-1, 1].flatMap((i) => [-22, -11, 0, 11, 22].map((x, n) => [x, 7 * i, 2 + (n % 2)])),
  },
  eye: {
    name: 'The Eye',
    sky: 'galaxy',
    hint: 'A giant central asteroid splits the field. Dash through the narrow outer gaps.',
    rocks: [
      [0, 0, 6],
      ...Array.from({ length: 10 }, (_, n) => [
        18 * Math.sin((n * Math.PI) / 5),
        12 * Math.cos((n * Math.PI) / 5),
        1.95,
      ]),
    ],
  },
}
const wrap = (n, d) => ((n % d) + d) % d
function track(name, sky, hint, xy, gates = [], slicks = []) {
  const path = []
  let length = 0
  for (let j = 0; j <= 2048; j++) {
    const [x, z] = xy((j * Math.PI) / 1024).map((v) => v * 1.45)
    if (j) length += Math.hypot(x - path[j - 1].x, z - path[j - 1].z)
    path.push({ x, z, s: length })
  }
  function road(s, lane = 0) {
    const at = wrap(s, length)
    let lo = 0,
      hi = 2048
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (path[mid].s < at) lo = mid
      else hi = mid
    }
    const a = path[lo],
      b = path[hi],
      t = (at - a.s) / (b.s - a.s)
    const angle = Math.atan2(b.x - a.x, b.z - a.z)
    return {
      x: a.x + (b.x - a.x) * t - lane * Math.cos(angle),
      z: a.z + (b.z - a.z) * t + lane * Math.sin(angle),
      angle,
    }
  }
  function bend(s) {
    const a = road(s + 9).angle - road(s - 9).angle
    return Math.atan2(Math.sin(a), Math.cos(a)) / 18
  }
  return { name, sky, hint, length, road, bend, gates, slicks, strips }
}
const { sin, cos } = Math
export const circuits = {
  coast: track(
    'Sunset Coast',
    'coast',
    'Dodge work zones, time the moving barriers and take yellow ramps.',
    (a) => [170 * sin(a) + 30 * sin(3 * a), 132 * cos(a) + 29 * cos(2 * a + 0.7)],
  ),
  neon: track(
    'Midnight District',
    'midnight',
    'Weave between gates and moving barriers. Clean passes earn nitro.',
    (a) => [162 * sin(a) + 29 * sin(3 * a + 0.5), 125 * cos(a) + 38 * cos(3 * a - 0.25)],
    [
      [0.12, -4],
      [0.18, 4],
      [0.34, 3.9],
      [0.41, -4],
      [0.62, -4],
      [0.69, 4],
      [0.81, -4],
      [0.87, 4],
    ],
  ),
  pass: track(
    'Glacier Pass',
    'ridge',
    'Expert · Brake for hairpins, avoid ice patches and thread the gates.',
    (a) => [166 * sin(a) + 30 * sin(2 * a - 0.75), 129 * cos(a) + 20 * sin(4 * a + 0.2)],
    [
      [0.155, 4],
      [0.375, -4],
      [0.535, 4],
      [0.74, -4],
      [0.935, 4],
    ],
    [
      [0.103, -3.6],
      [0.28, 3],
      [0.47, -1],
      [0.63, 3.4],
      [0.805, 0],
    ],
  ),
}
// Retain names for existing standings and layouts for historical replays.
export const archived = { pass: circuits.pass.name, channel: fields.channel.name }
const active = (levels) => Object.fromEntries(Object.entries(levels).filter(([id]) => !Object.hasOwn(archived, id)))
export const maps = { pulse: arenas, apex: active(circuits), orbit: active(fields) }
export const legacyMap = { pulse: 'plaza', apex: 'coast', orbit: 'belt' }
export function nextGate(track, s) {
  let next
  for (const [fraction, lane] of track.gates) {
    const distance = wrap(fraction * track.length - s, track.length)
    if (!next || distance < next.distance) next = { lane, distance }
  }
  return next
}
// Flight arenas grow with the starting roster. Preserve that size across
// disconnects and keep the playable ship radius constant at every scale.
const layouts = new Map()
export function flightField(mapId, seats = 1) {
  const base = fields[mapId] || fields.belt
  const scale = seats >= 6 ? 2 : seats >= 3 ? 1.5 : seats >= 2 ? 1.25 : 1
  const key = base.name + scale
  if (layouts.has(key)) return layouts.get(key)
  const halfX = 32 * scale,
    halfZ = 20 * scale
  const rocks = base.rocks.map(([x, z, r]) => [x * scale, z * scale, r * Math.sqrt(scale)])
  if (scale >= 1.5) {
    for (const side of [-1, 1])
      for (const end of [-1, 1]) {
        rocks.push([side * halfX * 0.82, end * halfZ * 0.76, 2.4])
        if (scale === 2) rocks.push([side * halfX * 0.21, end * halfZ * 0.69, 2.05])
      }
  }
  const pickups = []
  // Start with a triangle around midfield. Search adjacent angles to keep
  // pickup rings reachable, especially around The Eye's central asteroid.
  const mid = mapId === 'eye' ? rocks[0][2] + 3.5 : 7.5 * Math.sqrt(scale)
  for (const kind of ['repair', 'guard', 'overdrive']) {
    for (let n = 0; n < 48; n++) {
      const a = (pickups.length * Math.PI * 2) / 3 + Math.PI / 2 + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 0.17
      const x = Math.round(mid * Math.cos(a) * 10) / 10,
        z = Math.round(mid * Math.sin(a) * 10) / 10
      if (
        rocks.some(([j, k, r]) => Math.hypot(x - j, z - k) < r + 2.45) ||
        pickups.some((pt) => Math.hypot(pt.x - x, pt.z - z) < 5)
      )
        continue
      pickups.push({ x, z, kind })
      break
    }
  }
  const layout = { ...base, halfX, halfZ, rocks, pickups, coreCount: Math.round(8 * scale) - 1 }
  layouts.set(key, layout)
  return layout
}
export const modes = {
  solo: { name: 'Free for all', hint: 'First to 20 tags. Everyone is a rival.' },
  teams: { name: 'Team tag', hint: 'Cyan vs Amber. Respawn after each tag. First team to 35 wins.' },
  ctf: {
    name: 'Capture the flag',
    hint: 'Take their flag to your base while yours is home. Touch your dropped flag to return it. First to 3 captures or most in 4 minutes wins.',
  },
  relay: {
    name: 'Relay siege',
    hint: 'One life per round. Hold E at A or B for 3 seconds to upload. Defend by contesting the site. Switch sides each round. First to 3 wins.',
  },
}
const orbitModes = {
  wings: { name: 'Sky Duel', hint: 'Fly in 3D. Mouse aims, W/S thrust, Shift boost, hold Space to charge, right click fires a locked missile. First to 10 knockouts.' },
  flux: { name: 'Flux Run', hint: 'Hold the moving ring alone for a point each second. Collect cores and score knockouts. Tap E to reflect shots. First to 60 wins.' },
  solo: { name: 'Core rush', hint: 'Collect gold cores and score knockouts. First to 60 points wins.' },
  ctf: modes.ctf,
}
const raceModes = {
  roam: { name: 'Free drive', hint: 'Explore Midnight District. Turn freely at junctions, drift, dodge traffic and change camera with C. Unranked.' },
  clash: { name: 'Circuit Clash', hint: 'Drive through a glowing capsule. E or click uses your item. Draft rivals and release a charged drift for a boost. Three laps to win.' },
  solo: { name: 'Classic', hint: 'Race three laps. Dodge roadblocks, jump the ramps and pass through cyan gates to refill nitro.' },
}
export const gameModes = {breach:{relay:{name:'Breach Ops',hint:'First to 3 rounds. Hold E at A or B for 3 seconds or eliminate the other side. One life per round. Switch weapons with 1–4.'}},...eightModes,...specialModes, office:{...party,...extraParty},pulse: modes, orbit: orbitModes, apex: raceModes }
export const defaultMode = {breach:'relay',hours:'restoration',packet:'packets',heist:'vault',desk:'collapse',office:'printer',pulse: 'solo', orbit: 'wings', apex: 'clash' }
export const teamColors = ['#46edff', '#ff994f']
export const teamNames = ['Cyan', 'Amber']
export const sites = [
  { x: -32, z: 0, name: 'A' },
  { x: 32, z: 0, name: 'B' },
]
export const radius = 44
// Side routes expand the old central courts into the new perimeter.
for (const map of Object.values(arenas)) {
  if (map.gap) continue
  map.blocks = [...map.blocks]
  for (const side of [-1, 1])
    for (const end of [-1, 1]) {
      map.blocks.push(
        [35 * side, 15 * end, 4, 8, 3.6],
        [24 * side, 34 * end, 10, 3, 3.2],
        [12 * side, 30 * end, 3, 6, 2],
        [38 * side, 33 * end, 4, 4, 5.4],
        [28 * side, 24 * end, 3, 5, 2.1],
      )
    }
}

const portBlocks = [
  [0, 0, 16, 9, 7, 0, 'warehouse'],
  [0, 0, 10, 16, 4.1, 0, 'freight'],
]
for (const i of [-1, 1]) {
  portBlocks.push([i * 21, 0, 4, 13, 4.7, 0, 'warehouse'], [i * 40, 0, 4, 18, 6, 0, 'warehouse'])
  for (const j of [-1, 1]) {
    portBlocks.push(
      [i * 8, j * 27, 11, 3, 3, 0, 'freight'],
      [i * 18, j * 23, 4, 12, 5.8, 0, 'warehouse'],
      [i * 27, j * 28, 10, 3, 3, 0, 'freight'],
      [i * 37, j * 21, 3, 11, 3, 0, 'freight'],
      [i * 30, j * 11, 8, 3, 3, 0, 'freight'],
      [i * 11, j * 13, 7, 3, 3, 0, 'freight'],
      [i * 5, j * 18, 2, 2, 1.3, 0, 'crate'],
      [i * 25, j * 5, 2, 2, 1.65, 0, 'crate'],
      [i * 40, j * 33, 4, 6, 2.1, 0, 'crate'],
      [i * 13, j * 4, 2, 2, 1.7, 0, 'crate'],
    )
  }
}
arenas.port = {
  name: 'Breakwater',
  sky: 'harbor',
  blocks: portBlocks,
  pads: [],
  hint: 'A waterfront cargo terminal with twin loading yards, warehouse lanes and stacked freight.',
  spawns: [
    [0, -38],
    [0, 38],
    [-32, 0],
    [32, 0],
    [-24, -35],
    [24, 35],
    [24, -35],
    [-24, 35],
    [0, 0, 7],
  ],
}

// Operations floor. Racks protect the two short lanes, with stairs to
// the server gallery and six glass partitions across the approaches.
const campus = [[0,0,38,5,5.2,4.58,'bridge'],[0,0,6.4,6.4,2.24,0,'case']]
const glass = []
for(const s of [-1,1]) {
  campus.push([s*22,0,8,22,5.2,0,'base'],[s*38,0,5,15,4,0,'rack'])
  for(const z of [-1,1]) {
    for(let j=0;j<11;j++) campus.push([s*22,z*(11.42+j*.84),5,.84,5.2-j*.475,0,'step'])
    campus.push([s*13,z*15,4.7,3.3,2.8,0,'rack'],[s*32,z*25,4,8,3.12,0,'rack'],
      [s*9,z*28,6,2.3,1.16,0,'desk'],[s*29,z*6,3.6,3.6,3.1,0,'pillar'])
    glass.push([s*9,z*28,5.72,.08,2.98,1.16])
  }
  glass.push([0,s*11,10,.08,3.25,0])
}
arenas.hq={
 name:'Neteam HQ', sky:'city',
 hint:'Shatter lit glass to open a firing lane. Take the mezzanine or flank through the server racks.',
 blocks:campus, glass, pads:[[-31,15],[31,15],[-31,-15],[31,-15]],
 spawns:[[0,-35],[0,35],[18,-30],[-18,30],[-18,-30],[18,30],[22,0,5.2],[-22,0,5.2],[0,0,5.2]]
}

expand(arenas,gameModes)
maps.breach={port:arenas.port,data:arenas.data,warehouse:arenas.warehouse}
addLevels(arenas)
headquarters(arenas)
// Optional eighth entry is the corner radius in metres. The renderer, player
// movement, bot routes and ray tests all use this same horizontal footprint.
for (const [id, map] of Object.entries(arenas)) {
  map.blocks = map.blocks.map((b) => {
    const [x, z, w, d, top, bottom = 0, type = ''] = b
    if (['office', 'step', 'bridge', 'base', 'roof', 'back', 'rack', 'desk'].includes(type)) return b
    const limit = Math.min(w, d) / 2
    let curve = limit
    if (type === 'warehouse') curve = Math.min(1.3, limit * 0.58)
    else if (type === 'freight') curve = Math.min(1.1, limit)
    else if (type === 'suite') curve *= 0.84
    else if (id === 'plaza' && w === d && w >= 8) curve *= 0.67
    return [x, z, w, d, top, bottom, type, curve]
  })
}

// Roadwork, moving blockers and jump lanes. Fractions locate obstacles on each track.
circuits.coast.hazards = [
  [0.113, 0, 'work'],
  [0.206, -4, 'jump'],
  [0.327, 4, 'work'],
  [0.49, 0, 'sweep'],
  [0.635, -4, 'work'],
  [0.721, 4, 'jump'],
  [0.845, 0, 'sweep'],
  [0.956, 0, 'work'],
]
circuits.neon.hazards = [
  [0.065, 0, 'work'],
  [0.274, 0, 'sweep'],
  [0.48, 4, 'jump'],
  [0.556, -4, 'work'],
  [0.754, 0, 'sweep'],
  [0.94, -4, 'jump'],
]
circuits.pass.hazards = [
  [0.055, 4, 'jump'],
  [0.22, 0, 'sweep'],
  [0.334, -4, 'work'],
  [0.438, 4, 'work'],
  [0.59, -4, 'jump'],
  [0.69, 0, 'work'],
  [0.859, 0, 'sweep'],
]
// Find a clear stretch near every eighth of the lap. The three lanes
// offer different tools, and each driver gets a personal choice per row.
const gadgets = ['seeker', 'surge', 'shield', 'trap', 'leap']
for (const track of Object.values(circuits)) {
  const busy = [...track.gates, ...track.slicks, ...track.strips, ...track.hazards]
  track.drops = Array.from({ length: 8 }, (_, i) => {
    const candidates = Array.from({ length: 17 }, (_, n) => (i + 0.21 + n * 0.032) / 8)
    const clearance = (f) => Math.min(...busy.map(([s]) => Math.abs(f - s)))
    const fraction = candidates.sort((a, b) => clearance(b) - clearance(a))[0]
    return { s: fraction * track.length, items: [0, 1, 2].map((n) => gadgets[(i * 2 + n) % 5]) }
  })
}
export const obstacleLane = ([f, lane, type], tick) =>
  type === 'sweep' ? 4.85 * Math.sin((Math.max(0, tick) / 60) * 1.02 + f * 19) : lane
export function nextObstacle(track, s, tick, speed) {
  let nearest
  for (const obstacle of track.hazards) {
    const distance = wrap(obstacle[0] * track.length - s, track.length)
    if (!nearest || nearest.distance > distance) {
      const lane = obstacleLane(obstacle, tick + (60 * distance) / Math.max(speed, 20))
      nearest = { distance, lane, type: obstacle[2] }
    }
  }
  return nearest
}
