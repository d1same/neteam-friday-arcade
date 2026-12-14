import {
  T,
  group,
  mesh,
  pi,
  light,
  surface,
  box,
  cyl,
  texture,
  textPlane,
  canvasMap,
  seeded,
  shadow,
} from './graphics.js'
import { radius } from '../shared/maps.mjs'

export function shipyard(scene, stage, level) {
  const rng = seeded(4781)
  const paint = (color, map, rough = 0.74) =>
    surface(color, 0.13, rough, { map, bumpMap: map, bumpScale: 0.12 })
  const concrete = paint(0xe5e8ec, texture('cement', 2, 1))
  const floor = paint(0x929496, texture('cement', 13, 13))
  const asphalt = paint(0x71727a, texture('tarmac', 8, 2))
  const teal = paint(0xf5faff, texture('freight', 2, 1), 0.46)
  const red = paint(0xd74723, texture('alloy', 2, 1), 0.47)
  const black = surface(0x202632, 0.46, 0.57),
    metal = surface(0x85898b, 0.74, 0.39)
  const navy = surface(0x2a454e, 0.45, 0.56),
    glass = surface(0x193044, 0.76, 0.135)
  const orange = surface(0xf4601b, 0.34, 0.62),
    yellow = surface(0xf3af30, 0.17, 0.65),
    white = light(0xfff5e3, 1.35)
  const stripes = new T.MeshBasicMaterial({
    map: canvasMap(512, 64, (c) => {
      c.fillStyle = '#272520'
      c.fillRect(0, 0, 512, 64)
      c.fillStyle = '#f8af25'
      c.transform(1, 0, -0.58, 1, 0, 0)
      for (let n = 0; n < 10; n++) c.fillRect(n * 64, 0, 32, 64)
    }),
  })
  box(stage, floor, 0, -0.15, 0, radius * 2, 0.3, radius * 2)
  for (const s of [-1, 1]) {
    box(stage, asphalt, 0, 0.001, s * 35, 88, 0.006, 8)
    box(stage, asphalt, s * 24, 0.002, 0, 6, 0.008, 62)
    for (let j = -41; j <= 41; j += 5) {
      box(stage, yellow, j, 0.018, 35 * s, 2.42, 0.012, 0.117)
      if (Math.abs(j) < 30) box(stage, yellow, 24 * s, 0.019, j, 0.11, 0.012, 2.41)
    }
  }
  // Warehouses, freight boxes and shipping labels follow the collision volumes.
  for (const [n, [x, z, w, d, h, , kind]] of level.blocks.entries()) {
    const b = group(stage, x, 0, z),
      wide = w >= d,
      L = Math.max(w, d),
      D = Math.min(w, d)
    if (!wide) b.rotation.y = pi / 2
    shadow(scene, x, 0.023, z, w * 1.67 + 2, d * 1.67 + 2, 0.61)
    if (kind === 'warehouse') {
      box(b, concrete, 0, h / 2, 0, L, h, D)
      box(b, black, 0, h - 0.14, 0, L + 0.29, 0.21, D + 0.34)
      box(b, orange, 0, h - 0.37, 0, L + 0.06, 0.19, D + 0.06)
      box(b, navy, 0, 0.49, 0, L + 0.048, 0.99, D + 0.048)
      for (const sign of [-1, 1]) {
        const side = group(b, 0, 0, (sign * D) / 2)
        if (sign === -1) side.rotation.y = pi
        box(side, black, 0, h - 0.99, 0.04, L - 0.82, 0.83, 0.12)
        for (let j = 0; j < L - 1; j++) {
          const wx = -L * 0.5 + 1 + j
          box(side, glass, wx, h - 0.99, 0.124, 0.895, 0.74, 0.055)
          box(side, metal, wx, h - 1, 0.157, 0.87, 0.024, 0.034)
        }
        box(side, black, 0, 1.75, 0.065, 4.95, 3.5, 0.15)
        box(side, navy, 0, 1.69, 0.15, 4.57, 3.37, 0.14)
        for (let j = 0; j < 21; j++) box(side, metal, 0, 0.153 + j * 0.155, 0.23, 4.59, 0.035, 0.034)
        for (const s of [-1, 1]) {
          box(side, yellow, s * 2.35, 1.67, 0.166, 0.13, 3.34, 0.19)
          box(side, metal, s * (L / 2 - 0.28), h / 2, 0.095, 0.16, h - 0.43, 0.15)
        }
        box(side, black, 0, 3.66, 0.21, 3, 0.14, 0.52)
        box(side, white, 0, 3.59, 0.46, 2.58, 0.08, 0.06)
        if (h >= 5.5) textPlane(side, 'NETEAM   /   PIER  09', 0, 4.19, 0.12, 5.7, 0.83, '#fff7e7', '#17343e')
        textPlane(side, '0' + ((n % 9) + 1), L * 0.34, 2.24, 0.04, 1.5, 1.45, '#162a35', '#f1ad24')
      }
    } else {
      const mat = kind === 'crate' ? concrete : n % 3 ? teal : red
      box(b, mat, 0, h / 2, 0, L, h, D)
      for (const s of [-1, 1]) {
        for (const y of [0.11, h - 0.11]) box(b, navy, 0, y, (s * D) / 2, L + 0.07, 0.163, 0.116)
        for (const t of [-1, 1]) {
          box(b, black, s * (L / 2 - 0.06), h / 2, t * (D / 2 - 0.06), 0.18, h, 0.18)
          box(b, metal, s * (L / 2 + 0.058), h / 2, t * D * 0.28, 0.058, h - 0.21, 0.068)
          box(b, black, s * (L / 2 + 0.07), h * 0.46, t * D * 0.28, 0.052, 0.091, 0.48)
          for (const y of [0.16, h - 0.16])
            box(b, metal, s * (L / 2 - 0.08), y, t * (D / 2 - 0.05), 0.22, 0.24, 0.19)
        }
        if (kind === 'crate') box(b, stripes, 0, h * 0.81, (s * D) / 2, L, 0.16, 0.04)
        else {
          const tag = group(b)
          tag.rotation.y = s < 0 ? pi : 0
          textPlane(
            tag,
            'N  /  LOGISTICS',
            0,
            1.69,
            D * 0.5 + 0.028,
            4.05,
            0.81,
            '#f4ede3',
            n % 3 ? '#163747' : '#922d16',
          )
          box(tag, stripes, L * 0.39, 0.51, D * 0.5 + 0.031, 1.35, 0.144, 0.04)
          textPlane(tag, 'NT  49' + n, -L * 0.38, 2.3, D * 0.5 + 0.07, 1.53, 0.43, '#1c2029', '#ffbf35')
        }
      }
    }
  }
  for (let n = 0; n < 4; n++) {
    const side = group(stage)
    side.rotation.y = (n * pi) / 2
    box(side, concrete, 0, 0.64, -45, 90, 1.28, 2)
    box(side, metal, 0, 1.28, -44.2, 88, 0.076, 0.58)
    for (let j = -42; j <= 42; j += 4) {
      box(side, metal, j, 2.16, -44.22, 0.081, 2.22, 0.094)
      box(side, stripes, j, 0.85, -43.99, 2.41, 0.21, 0.023)
    }
    for (let j = 0; j < 5; j++) box(side, black, 0, 1.56 + j * 0.394, -44.17, 88, 0.028, 0.036)
    for (const s of [-1, 1]) {
      const lamp = group(side, 25 * s, 0, -45)
      cyl(lamp, black, 0, 7, 0, 0.086, 0.24, 14)
      box(lamp, metal, 0, 13.7, 0, 4.2, 1.34, 0.31)
      for (let i = -2; i <= 2; i++) box(lamp, white, i * 0.79, 13.7, 0.176, 0.68, 1.05, 0.13)
    }
    if (n % 2) {
      for (let j = -4; j <= 4; j++) {
        const roof = rng() * 8 + 6
        box(side, concrete, j * 12, roof / 2, -57, 11.85, roof, 12)
        box(side, navy, j * 12, roof - 0.46, -57, 12, 0.88, 12.45)
        for (let k = 0; k < 5; k++) box(side, glass, j * 12 - 4 + 2 * k, roof - 2, -50.96, 1.78, 1.42, 0.077)
      }
    }
    if (n % 2 === 0) {
      const crane = group(side, 19, 0, -57)
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          box(crane, orange, 6 * s, 10, 4 * t, 1.12, 20, 1.13).rotation.z = s * 0.135
          box(crane, black, 6 * s, 2, 4 * t, 1.47, 3, 1.45)
        }
      box(crane, orange, 0, 20, 0, 13, 1.76, 10)
      box(crane, black, 0, 22, 0, 7, 3, 5)
      box(crane, glass, 0, 22, 2.53, 6.7, 2, 0.17)
      box(crane, orange, 0, 26, 0, 3, 10, 3)
      box(crane, orange, -8, 28, 0, 44, 1.2, 2.64)
      box(crane, black, -8, 29.6, 0, 44, 0.19, 1.22)
      for (let j = -29; j < 14; j++)
        box(crane, orange, j, 28.86, 0, 0.12, 1.83, 0.15).rotation.z = j % 2 ? 0.57 : -0.57
      for (const j of [-20, -19]) box(crane, black, j, 21.4, 0, 0.068, 12.4, 0.072)
      box(crane, orange, -19.5, 15.3, 0, 4, 0.42, 0.55)
    }
  }
}
