import { T, pi, group, box, mesh, surface, canvasMap, textPlane, texture } from './graphics.js'

export function buildSpan(stage, level, { ice, steel, black, cyan, amber, white }) {
  if (!level.blocks.some((b) => b[6] === 'bridge')) return
  const tread = texture('paving', 6, 3),
    deck = surface(0x7894b9, 0.43, 0.4, { map: tread, bumpMap: tread, bumpScale: 0.075 })
  const panels = surface(0x7691b1, 0.46, 0.32, { map: texture('alloy', 3, 1) })
  const indigo = surface(0x1f2750, 0.55, 0.28)
  const signs = [-1, 1].map(
    (side) =>
      new T.MeshBasicMaterial({
        map: canvasMap(768, 384, (c) => {
          c.fillStyle = '#0c1c33'
          c.fillRect(0, 0, 768, 384)
          c.fillStyle = side < 0 ? '#53f8ff' : '#ff923a'
          for (let n = 0; n < 9; n++) c.fillRect(36 + n * 80, 32, 53, 7)
          c.font = 'italic 900 302px Brand,Arial'
          c.fillText(side < 0 ? 'A' : 'B', 74, 315)
          c.font = '900 68px Brand,Arial'
          c.fillText(side < 0 ? 'ALPHA' : 'BRAVO', 329, 181)
          c.fillStyle = '#e2f5ff'
          c.font = 'bold 37px Brand,Arial'
          c.fillText('S K Y B R I D G E', 333, 257)
        }),
      }),
  )
  for (const [x, z, w, d, h, lo, kind] of level.blocks) {
    if (!kind) continue
    const b = group(stage, x, h, z),
      side = Math.sign(x),
      accent = side < 0 ? cyan : amber
    const height = h - lo
    box(b, kind === 'step' || kind === 'bridge' ? steel : panels, 0, -height / 2, 0, w, height, d)
    if (kind === 'step') {
      box(b, black, 0, -0.071, 0, w + 0.012, 0.143, d + 0.008)
      box(b, accent, 0, -0.07, Math.sign(z) * 0.385, w - 0.065, 0.046, 0.02)
      for (const s of [-1, 1]) box(b, ice, s * 2.32, 0.007, 0, 0.26, 0.024, 0.75)
    } else if (kind === 'bridge') {
      box(b, deck, 0, 0, 0, w, 0.043, d)
      for (const s of [-1, 1]) {
        box(b, black, 0, -0.365, s * 2.76, w, 0.68, 0.1)
        for (const y of [-0.08, -0.657]) box(b, white, 0, y, s * 2.84, w, 0.055, 0.089)
        for (let n = -12.65; n < 13; n += 0.75) {
          if (Math.abs(n) < 2.6) continue
          box(b, n < 0 ? cyan : amber, n, -0.36, s * 2.834, 0.118, 0.57, 0.068).rotation.z =
            n < 0 ? -0.55 : 0.55
        }
        box(b, steel, 0, 0.026, s * 2.32, w, 0.038, 0.32)
        box(b, s < 0 ? cyan : amber, s * 6.5, 0.055, 0, w / 2, 0.022, 0.074)
        for (let x = -12; x <= 12; x += 2) {
          box(b, x < 0 ? cyan : amber, x, 0.055, s * 2.32, 1.62, 0.015, 0.076)
          box(b, steel, x, -0.767, 0, 0.24, 0.084, 5.3)
          box(b, white, x, -0.816, 0, 0.125, 0.024, 2.6)
        }
        for (let n = 0; n < 3; n++)
          box(b, ice, (n - 1) * 0.55, 0.05, s * 0.74, 0.087, 0.013, 1.45).rotation.y = -s * 0.49
      }
      for (const side of [-1, 1]) {
        const badge = group(b)
        badge.rotation.y = side === 1 ? 0 : pi
        textPlane(badge, 'S K Y B R I D G E', 0, -0.35, 2.921, 4.97, 0.535, '#ffffff', '#121d34')
      }
    } else if (kind === 'base' || kind === 'roof') {
      box(b, deck, 0, 0, 0, w, 0.026, d)
      box(b, black, 0, -0.4, 0, w + 0.12, 0.7, d + 0.13)
      box(b, accent, 0, -0.125, 0, w + 0.18, 0.11, d + 0.18)
      box(b, ice, 0, -0.67, 0, w + 0.16, 0.12, d + 0.16)
      for (const s of [-1, 1]) {
        box(b, accent, s * 5.66, 0.02, 0, 0.08, 0.012, 21.8)
        box(b, steel, s * 5.48, 0.02, 0, 0.25, 0.012, 21.8)
        for (let j = -4; j <= 4; j++) box(b, white, s * 5.48, 0.032, j * 2.4, 0.075, 0.017, 0.78)
        if (kind === 'roof') {
          box(b, white, 0, -0.766, s * 6.38, 10, 0.042, 0.119)
          box(b, white, s * 3.2, -0.766, 0, 0.155, 0.042, 18)
        }
      }
      if (kind === 'base') {
        const front = group(b, 0, -3, 0)
        front.rotation.y = (-side * pi) / 2
        box(front, indigo, 0, 0, 6.05, 21.96, 4.5, 0.14)
        for (let j = -10; j <= 10; j += 2) {
          box(front, steel, j, 0, 6.14, 1.86, 4.29, 0.17, 0.06)
          box(front, black, j, 0, 6.23, 1.42, 3.61, 0.13)
          for (let i = -3; i <= 3; i++)
            box(front, i === 2 ? accent : indigo, j, i * 0.448, 6.33, 1.32, 0.262, 0.1).rotation.x = -0.31
        }
        for (const s of [-1, 1]) {
          const end = group(b, 0, -3, 0)
          end.rotation.y = s === 1 ? 0 : pi
          for (const j of [-4.24, 4.24]) {
            box(end, black, j, 0, 11.083, 3.27, 4.32, 0.2)
            for (let n = -1; n <= 1; n++)
              box(end, accent, j + n * 0.62, 0, 11.21, 0.27, 3.06, 0.065).rotation.z = -0.3
          }
        }
      }
    } else if (kind === 'back') {
      const front = group(b, 0, -2.3, 0)
      front.rotation.y = (-side * pi) / 2
      box(front, black, 0, 0, 0.53, 21.88, 4.53, 0.09)
      mesh(front, new T.PlaneGeometry(8.5, 4.25), signs[side < 0 ? 0 : 1], 0, 0, 0.586)
      for (const s of [-1, 1]) {
        for (let j = 5; j <= 10; j++) {
          box(front, steel, s * j, 0, 0.59, 0.87, 4.29, 0.088)
          box(front, accent, s * j, 0, 0.644, 0.162, 2.44, 0.03)
        }
      }
    } else {
      box(b, ice, 0, -0.106, 0, w + 0.045, 0.212, d + 0.045)
      box(b, accent, 0, -0.27, 0, w + 0.074, 0.098, d + 0.072)
      for (const s of [-1, 1]) {
        box(b, black, 0, -height * 0.54, s * (d / 2 + 0.035), w * 0.74, height * 0.62, 0.104)
        box(b, accent, 0, -height * 0.54, s * (d / 2 + 0.097), w * 0.21, height * 0.53, 0.022)
      }
      if (kind === 'pillar') {
        box(b, black, -side * 0.785, -height * 0.51, 0, 0.089, 4.26, 1.56)
        box(b, accent, -side * 0.84, -height * 0.51, 0, 0.033, 3.77, 0.58)
      }
    }
  }
}
