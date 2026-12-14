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
export const arenas = {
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
    sky: 'galaxy',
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
    const [x, z] = xy((j * Math.PI) / 1024)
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
  coast: track('Sunset Coast', 'coast', 'Fast · Learn the bends and chain the blue nitro strips.', (a) => [
    170 * sin(a) + 30 * sin(3 * a),
    132 * cos(a) + 29 * cos(2 * a + 0.7),
  ]),
  neon: track(
    'Neon Run',
    'midnight',
    'Technical · Steer through the illuminated slalom gates. Clean passes earn nitro.',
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
export const maps = { pulse: arenas, apex: circuits, orbit: fields }
export const legacyMap = { pulse: 'plaza', apex: 'coast', orbit: 'belt' }
export function nextGate(track, s) {
  let next
  for (const [fraction, lane] of track.gates) {
    const distance = wrap(fraction * track.length - s, track.length)
    if (!next || distance < next.distance) next = { lane, distance }
  }
  return next
}
