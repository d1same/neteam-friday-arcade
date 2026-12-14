export const games = {
  pulse: {
    name: 'Pulse Arena',
    genre: 'Arena FPS',
    color: '#50edff',
    duration: 150,
    goal: 20,
    description:
      'One laser hit scores a tag. Chain jumps and ride the launch pads across the arena. First to 20 tags or most tags when time runs out wins.',
    controls: [
      ['WASD', 'Move'],
      ['Mouse', 'Aim'],
      ['Click', 'Fire laser'],
      ['Space', 'Jump'],
      ['Shift', 'Air dash'],
    ],
  },
  apex: {
    name: 'Apex Rush',
    genre: 'Circuit racing',
    color: '#ff9247',
    duration: 240,
    goal: 3,
    description:
      'Race three laps of the coastal circuit. Steer into bends, hit the blue speed strips and save your nitro for the straights.',
    controls: [
      ['W / ↑', 'Accelerate'],
      ['S / ↓', 'Brake'],
      ['A D / ← →', 'Steer'],
      ['Shift', 'Nitro'],
      ['Space', 'Drift'],
    ],
  },
  orbit: {
    name: 'Void Shift',
    genre: 'Space combat',
    color: '#c499ff',
    duration: 150,
    goal: 60,
    description:
      'Collect golden energy cores for one point and knock out rival ships for three. Dodge the asteroids and be first to 60 points.',
    controls: [
      ['WASD', 'Fly'],
      ['Mouse', 'Aim'],
      ['Click', 'Fire'],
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
export const empty = () => ({ x: 0, z: 0, yaw: 0, pitch: 0, jump: false, dash: false, fire: false })
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const direction = (a, b) => Math.atan2(b.x - a.x, b.z - a.z)
export const reduce = (p, k) => {
  p[k] = Math.max(0, p[k] - dt)
}
export const lapTime = (t) => (t ? Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0') : '—')

// World coordinates in metres. Positive yaw turns towards +x from +z.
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
export const floorAt = (x, z, r = 0) =>
  blocks.reduce(
    (h, [a, b, w, d, y]) => (Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r ? Math.max(h, y) : h),
    0,
  )
export function walk(p, i) {
  p.yaw = i.yaw
  p.pitch = i.pitch
  reduce(p, 'cool')
  reduce(p, 'dash')
  reduce(p, 'launch')
  const c = Math.cos(i.yaw),
    s = Math.sin(i.yaw),
    l = Math.max(1, Math.hypot(i.x, i.z))
  const x = (s * i.z - c * i.x) / l,
    z = (c * i.z + s * i.x) / l
  const grounded = p.y <= floorAt(p.x, p.z, 0.38) + 0.002 && p.vy <= 0
  const accel = grounded ? 0.29 : p.launch > 0 ? 0.0019 : 0.05
  p.vx += (x * 11 - p.vx) * accel
  p.vz += (z * 11 - p.vz) * accel
  if (grounded && i.jump) p.vy = 11.8
  if (i.dash && !p.dash) {
    p.dash = 2.2
    p.launch = 0.33
    p.vx = (x || z ? x : s) * 29
    p.vz = (x || z ? z : c) * 29
    p.vy = Math.max(4, p.vy)
  }
  if (grounded)
    for (const [a, b] of pads) {
      if (Math.hypot(a - p.x, b - p.z) < 2.15) {
        const d = Math.hypot(a, b)
        p.vx = (-a / d) * 31
        p.vz = (-b / d) * 31
        p.vy = a && b ? 24 : 28
        p.launch = 1.72
      }
    }
  for (const k of ['x', 'z']) {
    const prev = p[k]
    p[k] = clamp(prev + p['v' + k] * dt, -27.6, 27.6)
    if (floorAt(p.x, p.z, 0.38) > p.y + 0.01) {
      p[k] = prev
      p['v' + k] = 0
    }
  }
  p.vy -= 27 * dt
  p.y += p.vy * dt
  const f = floorAt(p.x, p.z, 0.38)
  if (p.y <= f) {
    p.y = f
    p.vy = 0
  }
}

// Periodic centre line, sampled at near-uniform distances for physics, rendering and minimap.
const path = []
let length = 0
for (let j = 0; j <= 2048; j++) {
  const a = (j / 2048) * tau
  const x = 170 * Math.sin(a) + 30 * Math.sin(3 * a),
    z = 132 * Math.cos(a) + 29 * Math.cos(2 * a + 0.7)
  if (j) length += Math.hypot(x - path[j - 1].x, z - path[j - 1].z)
  path.push({ x, z, s: length })
}
export const trackLength = length
export function road(s, lane = 0) {
  const at = mod(s, length)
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
export function bend(s) {
  const a = road(s + 9).angle - road(s - 9).angle
  return Math.atan2(Math.sin(a), Math.cos(a)) / 18
}
export const strips = [
  [0.07, 3.7],
  [0.25, -3.7],
  [0.44, 0],
  [0.57, -3.7],
  [0.77, 3.7],
  [0.9, 0],
]
export function drive(p, i) {
  if (p.finish) return
  reduce(p, 'boost')
  reduce(p, 'bump')
  const s = mod(p.s, length),
    curve = bend(p.s)
  for (const [q, x] of strips)
    if (Math.abs(s - q * length) < 3.5 && Math.abs(p.lane - x) < 2.45) p.boost = 0.88
  const gas = i.z > 0,
    brake = i.z < 0,
    drift = i.jump && p.speed > 14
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
  const slip = clamp(curve * p.speed * p.speed * (drift ? 0.095 : 0.175), -20, 20)
  p.side += (turn + slip - p.side) * (drift ? 0.06 : 0.13)
  p.lane += p.side * dt
  if (Math.abs(p.lane) > 7.6) {
    p.lane = clamp(p.lane, -7.6, 7.6)
    if (!p.bump && Math.abs(p.side) > 1) {
      p.speed *= 0.77
      p.bump = 0.37
    }
    p.side = 0
  }
  p.s += (p.speed * dt) / (1 + clamp(curve * p.lane, -0.18, 0.18))
  p.score = clamp(Math.floor(p.s / length), 0, 3)
}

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
export function fly(p, i) {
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
  p.x = clamp(p.x, -31, 31)
  p.z = clamp(p.z, -19, 19)
}
export const motion = { pulse: walk, apex: drive, orbit: fly }
export function compare(game, a, b) {
  if (game === 'apex') return (a.finish || Infinity) - (b.finish || Infinity) || b.s - a.s
  return b.score - a.score || a.deaths - b.deaths || b.hits - a.hits
}
