import { T, cyl, mesh, light, canvasMap, texture, surface, seeded, pi, textPlane } from './graphics.js'
import { box } from './trackside.js'

// A lane is positive to the driver's right. The local +X of a forward-facing
// road segment points left when viewed from the chase camera.
export function challenges(track, at, { black, white, silver }) {
  const go = light(0x36ff9f, 2.35),
    stop = light(0xff2138, 2.1),
    snow = light(0x65dfff, 1.84)
  for (const [fraction, lane] of track.gates) {
    const s = fraction * track.length,
      arch = at(s, 0)
    const dir = Math.sign(lane)
    box(arch, black, 0, 4.91, 0, 18.7, 0.7, 0.46)
    box(arch, go, -lane, 4.51, 0, 7.1, 0.14, 0.5)
    box(arch, stop, 4.4 * dir, 4.51, 0, 9.65, 0.14, 0.5)
    for (const side of [-1, 1]) {
      box(arch, black, 9.16 * side, 2.45, 0, 0.42, 4.9, 0.51)
      box(arch, side === dir ? stop : go, 9.16 * side, 2.36, -0.28, 0.22, 4.67, 0.061)
      box(arch, go, -lane + side * 3.55, 2.24, 0, 0.12, 4.48, 0.12)
      box(arch, go, -lane + 0.87 * side, 4.88, -0.25, 1.99, 0.115, 0.084).rotation.z = side * 0.2
      for (let n = 0; n < 4; n++) {
        box(at(s - 2 - n * 3, lane), go, side * 0.86, 0.047, 0, 1.91, 0.026, 0.31).rotation.y = side * 0.42
      }
    }
    for (let j = 0; j < 3; j++) {
      const offset = dir * (1.7 + 2.83 * j)
      for (const sign of [-1, 1]) {
        box(arch, stop, offset, 1.47, 0, 0.155, 1.78, 0.13).rotation.z = sign * 0.78
        box(arch, stop, offset, 4.91, -0.259, 0.111, 0.695, 0.049).rotation.z = sign * 0.78
      }
    }
    for (const y of [0.1, 0.39, 3.8]) box(arch, stop, 4.79 * dir, y, 0, 8.54, 0.046, 0.044)
    for (let j = 0; j < 12; j++)
      box(arch, j % 2 ? black : stop, dir * (0.83 + j * 0.691), 0.049, 0, 0.65, 0.03, 1.01).rotation.y = 0.3
  }
  if (!track.slicks.length) return
  const iceMap = texture('basalt', 1, 2)
  const frost = surface(0xa8edff, 0.33, 0.12, {
    map: iceMap,
    bumpMap: iceMap,
    bumpScale: 0.045,
    emissive: 0x24609c,
  })
  for (const [fraction, lane] of track.slicks) {
    const s = fraction * track.length
    for (let k = -6; k <= 6; k++) {
      const patch = at(s + k * 0.93, lane)
      const half = 2.57 - Math.pow(Math.abs(k) / 6, 5) * 0.89
      box(patch, frost, 0, 0.03, 0, 2 * half, 0.016, 1.06)
      for (const side of [-1, 1]) box(patch, snow, half * side, 0.051, 0, 0.079, 0.017, 0.75)
      box(patch, white, Math.sin(k) * 1.18, 0.049, 0.067, 0.92, 0.016, 0.036).rotation.y = Math.cos(k)
    }
    for (const side of [-1, 1]) {
      const sign = at(s - 20, side * 9.29)
      box(sign, silver, 0, 1.5, 0, 0.16, 2.25, 0.16)
      box(sign, black, 0, 2.15, 0, 2.06, 1.09, 0.29)
      textPlane(sign, 'ICE', 0, 2.18, -0.156, 1.91, 0.55, '#9befff', '#0b3855').rotation.y = pi
      box(sign, snow, 0, 1.6, 0, 2.04, 0.086, 0.29)
    }
  }
}

export function scenery(stage, track, band, at, black, silver) {
  const night = track.sky === 'midnight',
    rng = seeded(923)
  const white = light(0xdaefff, 3.4),
    pink = light(0xf637bb, 2.6),
    blue = light(0x17ceff, 2.37)
  const grass = surface(track.sky === 'ridge' ? 0xe8f2ff : 0x8a714e, 0.03, 0.81)
  for (const i of [-1, 1]) {
    band(i * 9.27, i * 16, -0.076, -0.28, night ? black : grass)
    band(i * 9.05, i * 9.05, 0.83, 0.925, night ? (i === 1 ? pink : blue) : silver)
    for (let n = 0; n < 39; n++) {
      const s = (track.length * n) / 39
      const lamp = at(s, i * 9.63)
      box(lamp, silver, 0, 3.38, 0, 0.143, 7.22, 0.21)
      box(lamp, black, i * 1.33, 7.13, 0, 2.92, 0.17, 0.38).rotation.z = 0.186 * i
      box(lamp, white, i * 2.16, 7.13, 0, 1.78, 0.096, 0.28).rotation.z = 0.186 * i
      box(lamp, night ? (i === 1 ? pink : blue) : white, 0, 3.62, -0.12, 0.092, 3.7, 0.04)
    }
  }
  if (night) {
    const windows = canvasMap(512, 1024, (c) => {
      c.fillStyle = '#121732'
      c.fillRect(0, 0, 512, 1024)
      for (let y = 0; y < 1024; y += 25) {
        const color = rng() > 0.15 ? '#90ccff' : '#ff78cd'
        for (let x = 0; x < 512; x += 18) {
          c.fillStyle = rng() < 0.62 ? '#182550' : color
          c.globalAlpha = rng()
          c.fillRect(x, y, 14, 14)
        }
      }
    })
    const tower = new T.MeshBasicMaterial({ map: windows, color: 0xbbc8ff })
    for (let i = 0; i < 79; i++) {
      const s = (i * track.length) / 79,
        side = i % 3 ? 1 : -1
      if (Math.abs(track.bend(s)) > 0.019) continue
      const w = 8 + rng() * 9,
        h = 16 + rng() * 58
      const block = at(s, (21 + rng() * 10) * side)
      box(block, tower, 0, h * 0.5 - 9, 0, w, h, 10)
      box(block, i % 2 ? pink : blue, 0, h - 9, 0, w + 0.28, 0.25, 10.25)
      for (const j of [-1, 1]) {
        box(block, black, j * w * 0.48, h * 0.5 - 9, 0, 0.49, h + 0.8, 10.3)
        box(block, i % 2 ? blue : pink, j * w * 0.48, h * 0.5 - 9, -5.17, 0.15, h - 0.5, 0.1)
      }
    }
  }
  if (track.sky !== 'ridge') return
  // Small banks break the hard strip at the roadside and anchor the trees.
  const bank = new T.IcosahedronGeometry(1)
  const drift = surface(0xdeeefe, 0.03, 0.81, { flatShading: true })
  for (let i = 0; i < 260; i++) {
    const mound = at((track.length * i) / 260, (i % 2 ? -1 : 1) * (12.3 + rng() * 2))
    const m = mesh(mound, bank, drift, 0, -0.43, 0)
    m.scale.set(2.5, 0.76 + rng() * 1.12, 5 + rng() * 4)
  }
  // Crossed layers of procedurally painted spruce boughs. The cutouts
  // use depth testing so the snow can overlap freely as the camera turns.
  const bark = surface(0x352930)
  const sprites = Array.from({ length: 3 }, (_, variant) => {
    const map = canvasMap(384, 768, (c) => {
      const stroke = (x1, y1, x2, y2, color, w) => {
        c.strokeStyle = color
        c.lineWidth = w
        c.beginPath()
        c.moveTo(x1, y1)
        c.lineTo(x2, y2)
        c.stroke()
      }
      c.lineCap = 'round'
      stroke(192, 42, 192, 724, '#283039', 9)
      for (let n = 0; n < 132; n++) {
        const t = 1 - n / 134
        const size = 8 + Math.pow(t, 0.77) * 158
        const start = 27 + t * 585,
          side = n % 2 ? 1 : -1
        const reach = size * (0.52 + rng() * 0.46)
        const fall = reach * (0.44 + rng() * 0.38)
        const dense = rng() > 0.41 ? 1 : 0
        const lift = side > 0 ? 1 : 0.7
        stroke(192, start, 192 + reach * side, start + fall, '#182934', 5)
        for (let k = 0; k < 30; k++) {
          const u = k / 30,
            x = 192 + u * side * reach,
            y = start + fall * (1.2 * u - 0.24 * u * u)
          const l = (0.43 + rng() * 0.82) * (1.32 - u * 0.75) * (9 + size * 0.16)
          const color = ['#102329', '#1a3433', '#28514d', '#2c4446'][Math.floor(rng() * 4)]
          stroke(x, y, x + side * l * 0.44, y + l, color, 4 + rng() * 5)
          stroke(x, y, x + side * l * 0.64, y - l * 0.43, color, 3 + rng() * 4)
          if (rng() < 0.12 + variant * 0.065 + dense * 0.33) {
            const snow = rng() * lift > 0.45 ? '#e9f5ff' : '#95b0c2'
            stroke(x, y - 4, x + side * l * 0.66, y - l * 0.5, snow, 2 + rng() * 5)
          }
        }
      }
    })
    return surface(0xb6c5dc, 0.01, 0.87, { map, alphaTest: 0.43, side: T.DoubleSide })
  })
  for (let i = 0; i < 165; i++) {
    const s = (i * track.length) / 165,
      side = i % 2 ? -1 : 1
    if (Math.abs(track.bend(s)) > 0.031) continue
    const tree = at(s, side * (12.4 + rng() * 2.95)),
      h = 4 + rng() * 7
    cyl(tree, bark, 0, 1, 0, 0.083, 0.164, 3.1, 6)
    for (let j = 0; j < 3; j++) {
      const layer = mesh(
        tree,
        new T.PlaneGeometry(h * 0.55, h),
        sprites[(i + j) % sprites.length],
        0,
        h * 0.49,
        0,
      )
      layer.rotation.y = i * 1.748 + (j * pi) / 3
    }
  }
}
